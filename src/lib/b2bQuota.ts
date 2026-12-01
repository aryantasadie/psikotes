import { prisma } from '@/lib/prisma';

/**
 * Normalisasi nama alat tes agar seragam dalam audit trail dan pelacakan modul aktif.
 */
export function normalizeToolName(tool: string): string {
  const clean = (tool || '').trim().toUpperCase().replace(/[\s\-_]+/g, '');
  if (clean.startsWith('IST')) {
    const match = clean.match(/^IST([0-9]+)$/);
    return match ? `IST ${match[1]}` : 'IST';
  }
  if (clean.startsWith('CFIT')) {
    const match = clean.match(/^CFIT([0-9]+)$/);
    return match ? `CFIT ${match[1]}` : 'CFIT';
  }
  if (clean.startsWith('TIKI')) {
    const match = clean.match(/^TIKI([0-9]+)$/);
    return match ? `TIKI ${match[1]}` : 'TIKI';
  }
  if (clean.includes('PAPI')) return 'PAPI KOSTICK';
  if (clean.includes('KRAEPELIN') || clean.includes('KREAPELIN')) return 'Kraepelin';
  if (clean.includes('MSDT')) return 'MSDT';
  if (clean.includes('DISC')) return 'DISC';
  if (clean.includes('WPT')) return 'WPT';
  if (clean.includes('POWER')) return 'POWER';
  if (clean.includes('WARTEGG')) return 'Wartegg';
  if (clean.includes('GRAFIS')) return 'Tes Grafis';
  return (tool || '').trim();
}

/**
 * Memulai status pengerjaan peserta dan memotong kuota B2B (anti-ghosting) secara atomik
 * tepat saat peserta selesai mengisi nama & tanggal lahir (pending -> in_progress).
 *
 * Aturan Dual-Wallet B2B:
 * - Mode Asesmen Jabatan ('PACKAGE'):
 *     Memotong 1 Kuota Paket Asesmen per kandidat.
 * - Mode Tes Mandiri / Bebas ('SINGLE'):
 *     Langsung memotong Kuota Single Test sebanyak jumlah baterai/modul alat tes yang
 *     dijadwalkan pada sesi tersebut (sequence.length) sekaligus saat peserta selesai isi nama.
 *
 * Proteksi Race Condition & Refresh:
 * - Menggunakan atomic conditional update (`status: 'pending' -> 'in_progress'`) di dalam
 *   Prisma transaction sehingga kuota DIJAMIN hanya terpotong tepat 1 kali per kandidat.
 */
export async function markParticipantStarted(participantId: number) {
  if (!participantId || isNaN(participantId)) return null;

  try {
    const participant = await prisma.testParticipant.findUnique({
      where: { id: participantId },
      include: {
        user: {
          select: { id: true, name: true, username: true }
        },
        test: {
          select: {
            id: true,
            title: true,
            clientId: true,
            sequence: true,
            specification: true,
            jobPositionId: true,
            psychographPresetId: true,
            jobPosition: { select: { id: true, name: true } }
          }
        }
      }
    });

    if (!participant) return null;

    // Jika peserta sudah bukan pending, langsung kembalikan tanpa potong kuota lagi
    if (participant.status !== 'pending') {
      return participant;
    }

    const clientId = participant.test?.clientId;

    // Jika bukan tes milik klien B2B (misal tes internal superadmin), cukup ubah status
    if (!clientId) {
      return await prisma.testParticipant.update({
        where: { id: participantId },
        data: {
          status: 'in_progress',
          startTime: participant.startTime || new Date(),
        }
      });
    }

    // Tentukan apakah sesi ini adalah mode Single Test (Tes Bebas/Mandiri tanpa psikogram)
    const isSingleTest =
      participant.test?.specification === 'Tes Bebas (Tanpa Psikogram)' ||
      (!participant.test?.jobPositionId && !participant.test?.psychographPresetId);

    const quotaType: 'PACKAGE' | 'SINGLE' = isSingleTest ? 'SINGLE' : 'PACKAGE';

    // Parse daftar baterai tes yang dijadwalkan pada sesi ini
    let sequenceTools: string[] = [];
    if (participant.test?.sequence) {
      try {
        const parsed = JSON.parse(participant.test.sequence);
        if (Array.isArray(parsed)) {
          sequenceTools = parsed.map((t: any) => String(t || '').trim()).filter(Boolean);
        }
      } catch {
        sequenceTools = [];
      }
    }

    // Jumlah kuota yang dipotong:
    // - SINGLE: sejumlah baterai/modul alat tes yang ditambahkan pada sesi (minimal 1)
    // - PACKAGE: selalu 1 kuota paket asesmen per peserta
    const deductAmount = isSingleTest ? Math.max(1, sequenceTools.length) : 1;

    const participantLabel = participant.user?.name || participant.user?.username || `Kandidat #${participant.userId}`;
    const testTitle = participant.test?.title || `Sesi #${participant.testId}`;

    // Jalankan transaksi atomik dengan row-level lock via updateMany(status: 'pending')
    const result = await prisma.$transaction(async (tx) => {
      // 1. Klaim transisi status secara atomik agar request bersamaan tidak pernah potong ganda
      const claimed = await tx.testParticipant.updateMany({
        where: {
          id: participantId,
          status: 'pending',
        },
        data: {
          status: 'in_progress',
          startTime: participant.startTime || new Date(),
        }
      });

      if (claimed.count === 0) {
        // Sudah diklaim oleh request lain secara bersamaan
        return await tx.testParticipant.findUnique({ where: { id: participantId } });
      }

      // 2. Ambil saldo klien terkini
      const client = await tx.user.findUnique({
        where: { id: clientId },
        select: {
          id: true,
          name: true,
          quotaPackage: true,
          quotaSingle: true,
          testQuotas: true,
          usedQuotas: true,
        }
      });

      let currentPackage = client?.quotaPackage ?? 0;
      let currentSingle = client?.quotaSingle ?? 0;

      // Migrasi on-the-fly untuk klien lama jika kolom baru masih 0
      if (currentPackage === 0 && currentSingle === 0 && client?.testQuotas) {
        try {
          const q: any = JSON.parse(client.testQuotas);
          const totalQ = q.total !== undefined ? Number(q.total) : (Object.values(q).reduce((a: any, b: any) => Number(a) + Number(b), 0) as number);
          let totalU = 0;
          if (client.usedQuotas) {
            const u: any = JSON.parse(client.usedQuotas);
            totalU = u.total !== undefined ? Number(u.total) : 0;
          }
          currentPackage = Math.max(0, totalQ - totalU);
        } catch {
          currentPackage = 0;
        }
      }

      // 3. Hitung saldo setelah pemotongan
      let balanceAfter = 0;
      const updateClientData: any = {};

      if (quotaType === 'SINGLE') {
        balanceAfter = Math.max(0, currentSingle - deductAmount);
        updateClientData.quotaSingle = balanceAfter;
      } else {
        balanceAfter = Math.max(0, currentPackage - deductAmount);
        updateClientData.quotaPackage = balanceAfter;
      }

      // Selaraskan usedQuotas (backward compatibility)
      let used: Record<string, number> = {};
      if (client?.usedQuotas) {
        try {
          used = JSON.parse(client.usedQuotas);
        } catch {
          used = {};
        }
      }
      used.total = (used.total !== undefined ? Number(used.total) : 0) + deductAmount;
      if (isSingleTest && sequenceTools.length > 0) {
        for (const tool of sequenceTools) {
          const normalized = normalizeToolName(tool);
          if (normalized) {
            used[normalized] = (used[normalized] || 0) + 1;
          }
        }
      } else {
        const spec = participant.test?.specification || participant.test?.jobPosition?.name || 'Asesmen Jabatan';
        used[spec] = (used[spec] || 0) + deductAmount;
      }
      updateClientData.usedQuotas = JSON.stringify(used);

      // 4. Update saldo klien
      await tx.user.update({
        where: { id: clientId },
        data: updateClientData,
      });

      // 5. Catat 1 entri bersih di Buku Besar QuotaLedger
      const toolsSummary = sequenceTools.length > 0 ? ` (${sequenceTools.join(', ')})` : '';
      const ledgerNotes = isSingleTest
        ? `Penggunaan ${deductAmount} Kuota Single Test${toolsSummary} oleh ${participantLabel} (Sesi: ${testTitle})`
        : `Penggunaan 1 Kuota Paket Asesmen oleh ${participantLabel} (Sesi: ${testTitle})`;

      await tx.quotaLedger.create({
        data: {
          clientId,
          quotaType,
          transactionType: 'USAGE',
          amount: -deductAmount,
          balanceAfter,
          testId: participant.testId,
          notes: ledgerNotes,
        }
      });

      return await tx.testParticipant.findUnique({ where: { id: participantId } });
    });

    return result;
  } catch (error) {
    console.error('Error in markParticipantStarted:', error);
    try {
      return await prisma.testParticipant.update({
        where: { id: participantId },
        data: {
          status: 'in_progress',
          startTime: new Date(),
        }
      });
    } catch {
      return null;
    }
  }
}

/**
 * Memperbarui penanda alat tes yang sedang dikerjakan peserta (untuk live monitoring).
 * TIDAK memotong kuota apa pun karena pemotongan kuota (baik Paket maupun Single Test)
 * dilakukan sekaligus di awal saat peserta selesai mengisi nama via `markParticipantStarted`.
 */
export async function trackParticipantCurrentTool(participantId: number, rawToolName: string) {
  if (!participantId || isNaN(participantId) || !rawToolName) return null;

  const normalizedTool = normalizeToolName(rawToolName);
  if (!normalizedTool) return null;

  try {
    await prisma.testParticipant.update({
      where: { id: participantId },
      data: {
        currentTest: normalizedTool,
      }
    });
    return { tracked: true, tool: normalizedTool };
  } catch (error) {
    console.error(`Error tracking current tool ${rawToolName}:`, error);
    return null;
  }
}
