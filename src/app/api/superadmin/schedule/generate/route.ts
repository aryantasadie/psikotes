import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { authOptions } from '@/lib/authOptions';
import { generateSecurePassword } from '@/lib/passwordGenerator';
import {
  getCertificateById,
  getMatchingCertificatesForSequence,
  parseCertificates,
} from '@/lib/certificates';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'superadmin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const jobPositionId = body.jobPositionId || body.testId || null;
    const positionName = body.positionName;
    const batchTitle = body.batchTitle;
    const sessionDate = body.sessionDate || body.startDate;
    const clientId = body.clientId;
    const testerId = body.testerId;
    const psikologId = body.psikologId;
    const prefix = body.prefix;
    const count = body.count;
    const customSequence = Array.isArray(body.customSequence) && body.customSequence.length > 0
      ? body.customSequence
      : (Array.isArray(body.customTools) && body.customTools.length > 0 ? body.customTools : []);
    const disableMedia = body.disableMedia;

    if (!prefix || !count || count <= 0 || count > 200) {
      return NextResponse.json({ error: 'Input tidak valid. Jumlah akun harus 1-200.' }, { status: 400 });
    }

    if (!positionName || !positionName.trim()) {
      return NextResponse.json({ error: 'Nama Sesi / Jabatan wajib diisi.' }, { status: 400 });
    }

    // Jika Psikogram Jabatan tidak dipilih, wajib menentukan minimal 1 alat tes mandiri
    if (!jobPositionId && (!Array.isArray(customSequence) || customSequence.length === 0)) {
      return NextResponse.json({ error: 'Harap pilih Psikogram Jabatan atau tentukan minimal 1 alat tes.' }, { status: 400 });
    }

    // Get Client Name if clientId is provided
    let clientNameStr = 'Umum / Internal';
    if (clientId) {
      const clientObj = await prisma.user.findUnique({
        where: { id: parseInt(clientId) },
        select: { name: true }
      });
      if (clientObj?.name) {
        clientNameStr = clientObj.name;
      }
    }

    let jobPosition: any = null;
    let baseSequence: string[] = [];

    // Jika ada jobPositionId yang dipilih
    if (jobPositionId) {
      jobPosition = await prisma.jobPosition.findUnique({
        where: { id: parseInt(jobPositionId) },
        include: {
          psychographPreset: true
        }
      });

      if (!jobPosition) {
        return NextResponse.json({ error: 'Psikogram Jabatan tidak ditemukan' }, { status: 400 });
      }

      // 1. Get base sequence from template test or psychograph preset mapping
      if (jobPosition.psychographPresetId) {
        const templateTest = await prisma.test.findFirst({
          where: {
            psychographPresetId: jobPosition.psychographPresetId,
            jobPositionId: null
          },
          orderBy: { id: 'asc' }
        });
        if (templateTest?.sequence && templateTest.sequence.trim() !== '') {
          try { baseSequence = JSON.parse(templateTest.sequence); } catch (e) {}
        }
      }

      if (baseSequence.length === 0 && jobPosition.psychographPreset?.mapping) {
        try {
          const mapping = JSON.parse(jobPosition.psychographPreset.mapping);
          const instrumentsSet = new Set<string>();
          mapping.forEach((cat: any) => {
            cat.aspects?.forEach((asp: any) => {
              if (asp.checked && Array.isArray(asp.instruments)) {
                asp.instruments.forEach((inst: string) => {
                  if (!inst) return;
                  const instLower = inst.toLowerCase().trim();
                  if (inst === "WPT") instrumentsSet.add("WPT");
                  else if (instLower.startsWith("tiki")) instrumentsSet.add(inst);
                  else if (instLower.startsWith("ist subtes")) instrumentsSet.add(inst.replace(/subtes\s+/i, ""));
                  else if (instLower.startsWith("ist")) instrumentsSet.add(inst);
                  else if (instLower.startsWith("papi")) instrumentsSet.add("PAPI KOSTICK");
                  else if (instLower.startsWith("disc")) instrumentsSet.add("DISC");
                  else if (instLower.startsWith("cfit")) instrumentsSet.add(inst);
                  else if (instLower.startsWith("kraepelin") || instLower.startsWith("kreapelin")) instrumentsSet.add("Kraepelin");
                  else if (instLower.startsWith("wartegg")) instrumentsSet.add("Wartegg");
                  else instrumentsSet.add(inst);
                });
              }
            });
          });
          if (instrumentsSet.size > 0) {
            baseSequence = Array.from(instrumentsSet);
          }
        } catch (e) {}
      }

      if (baseSequence.length === 0) {
        baseSequence = ["WPT", "DISC", "PAPI KOSTICK"];
      }
    }

    // 2. Normalize and combine base sequence with customSequence (if provided) without duplicates
    const combinedRaw = jobPosition
      ? [...baseSequence, ...(Array.isArray(customSequence) ? customSequence : [])]
      : (Array.isArray(customSequence) && customSequence.length > 0 ? customSequence : ["WPT"]);

    const finalSet = new Set<string>();
    combinedRaw.forEach((tool: string) => {
      if (!tool) return;
      const tLower = tool.toLowerCase().trim();
      if (tLower.startsWith("kraepelin") || tLower.startsWith("kreapelin")) {
        finalSet.add("Kraepelin");
      } else if (tLower.startsWith("papi")) {
        finalSet.add("PAPI KOSTICK");
      } else if (tLower.startsWith("ist subtes")) {
        finalSet.add(tool.replace(/subtes\s+/i, ""));
      } else if (tLower.startsWith("wartegg")) {
        finalSet.add("Wartegg");
      } else {
        finalSet.add(tool);
      }
    });

    const finalSequenceArr = Array.from(finalSet);

    // Kumpulkan sertifikat dari JobPosition, body.certificates, dan auto-link berdasarkan alat tes terpilih
    const linkedCertIds = new Set<string>([
      ...parseCertificates(jobPosition?.certificates),
      ...parseCertificates(body.certificates),
    ]);

    // Pastikan jika sertifikat sudah dipilih pada jabatan/sesi, modul syaratnya ikut dimasukkan ke sequence
    linkedCertIds.forEach((certId) => {
      const certDef = getCertificateById(certId);
      if (certDef) {
        certDef.requiredModules.forEach((mod) => {
          if (!finalSequenceArr.includes(mod)) {
            finalSequenceArr.push(mod);
          }
        });
      }
    });

    // Auto-link sertifikat yang syarat modulnya terpenuhi oleh finalSequenceArr
    getMatchingCertificatesForSequence(finalSequenceArr).forEach((cert) => {
      linkedCertIds.add(cert.id);
    });

    const testSequence = JSON.stringify(finalSequenceArr);
    const certificatesJson = linkedCertIds.size > 0 ? JSON.stringify(Array.from(linkedCertIds)) : null;

    const startDate = sessionDate ? new Date(sessionDate) : new Date();
    const posTitle = positionName && positionName.trim() !== '' 
      ? positionName.trim() 
      : (jobPosition ? (jobPosition.name || 'Sesi Ujian') : (finalSequenceArr.length > 0 ? `Tes Mandiri (${finalSequenceArr.join(', ')})` : 'Tes Mandiri'));

    const finalBatchTitle = batchTitle && batchTitle.trim() !== ''
      ? batchTitle.trim()
      : `${posTitle} - ${clientNameStr}`;

    // Create a new Batch Test Session (jobPositionId & psychographPresetId can be null for standalone test batches)
    const newTest = await prisma.test.create({
      data: {
        title: finalBatchTitle,
        jobPositionId: jobPosition ? jobPosition.id : null,
        clientId: clientId ? parseInt(clientId) : null,
        startDate: startDate,
        sequence: testSequence,
        psychographPresetId: jobPosition?.psychographPresetId || null,
        certificates: certificatesJson,
        disableMedia: Boolean(disableMedia),
      }
    });

    // If Tester is assigned, add this newTest.id to the tester's assignedTestIds
    if (testerId) {
      const tester = await prisma.user.findUnique({ where: { id: parseInt(testerId) } });
      if (tester) {
        let currentAssigned: number[] = [];
        if (tester.assignedTestIds) {
          try {
            currentAssigned = JSON.parse(tester.assignedTestIds);
          } catch (e) {}
        }
        if (!currentAssigned.includes(newTest.id)) {
          currentAssigned.push(newTest.id);
          await prisma.user.update({
            where: { id: tester.id },
            data: { assignedTestIds: JSON.stringify(currentAssigned) }
          });
        }
      }
    }

    // If Psikolog is assigned, add this newTest.id to the psikolog's assignedTestIds
    if (psikologId) {
      const psikolog = await prisma.user.findUnique({ where: { id: parseInt(psikologId) } });
      if (psikolog) {
        let currentAssigned: number[] = [];
        if (psikolog.assignedTestIds) {
          try {
            currentAssigned = JSON.parse(psikolog.assignedTestIds);
          } catch (e) {}
        }
        if (!currentAssigned.includes(newTest.id)) {
          currentAssigned.push(newTest.id);
          await prisma.user.update({
            where: { id: psikolog.id },
            data: { assignedTestIds: JSON.stringify(currentAssigned) }
          });
        }
      }
    }

    const cleanPrefix = prefix.toLowerCase().trim().replace(/_+$/, '');

    // Check if prefix was previously used to continue the sequential numbering seamlessly
    const existingUsers = await prisma.user.findMany({
      where: {
        username: {
          startsWith: `${cleanPrefix}_`,
          mode: 'insensitive',
        },
        role: 'testee',
      },
      select: { username: true },
    });

    let maxIndex = 0;
    existingUsers.forEach((u) => {
      if (u.username.toLowerCase().startsWith(`${cleanPrefix}_`)) {
        const numPart = u.username.slice(cleanPrefix.length + 1);
        if (/^\d+$/.test(numPart)) {
          const num = parseInt(numPart, 10);
          if (!isNaN(num) && num > maxIndex) {
            maxIndex = num;
          }
        }
      }
    });

    const startIndex = maxIndex + 1;
    const endIndex = maxIndex + count;
    const createdUsers = [];
    const usedPasswords = new Set<string>();

    for (let i = startIndex; i <= endIndex; i++) {
      const numStr = i.toString().padStart(3, '0');
      const username = `${cleanPrefix}_${numStr}`;
      
      // Ensure unique random password per participant
      let passwordPlain = generateSecurePassword(8);
      while (usedPasswords.has(passwordPlain)) {
        passwordPlain = generateSecurePassword(8);
      }
      usedPasswords.add(passwordPlain);

      const passwordHash = await bcrypt.hash(passwordPlain, 10);

      // Create User
      const user = await prisma.user.create({
        data: {
          name: `Peserta ${numStr} (${cleanPrefix})`,
          username,
          password: passwordHash,
          role: 'testee',
        }
      });

      // Assign to Test Participant (jobPositionId optional)
      await prisma.testParticipant.create({
        data: {
          userId: user.id,
          testId: newTest.id,
          jobPositionId: jobPosition ? jobPosition.id : null,
          status: 'pending',
          plainPassword: passwordPlain
        }
      });

      createdUsers.push({
        username,
        password: passwordPlain
      });
    }

    return NextResponse.json({
      message: `Berhasil membuat Batch "${finalBatchTitle}" dan ${count} akun peserta`,
      accounts: createdUsers
    });

  } catch (error: any) {
    console.error('Error generating accounts:', error);
    return NextResponse.json({ error: error.message || 'Gagal membuat akun peserta.' }, { status: 500 });
  }
}
