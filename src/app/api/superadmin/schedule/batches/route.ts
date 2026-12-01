import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { isParticipantCompleted, parseSequence } from '@/lib/testCompletion';

// GET: Fetch all created Test Batches with participants & accounts
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as any)?.role;
    if (!session || !['superadmin', 'tester', 'psikolog', 'client'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized: Akses ditolak' }, { status: 401 });
    }

    const userId = parseInt(String((session.user as any).id), 10);
    let whereClause: any = {};

    if (userRole === 'client') {
      whereClause.clientId = userId;
    } else if (userRole === 'tester' || userRole === 'psikolog') {
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { assignedTestIds: true }
      });
      const assignedTestIdsStr = dbUser?.assignedTestIds;

      if (assignedTestIdsStr) {
        try {
          const testIds: number[] = JSON.parse(assignedTestIdsStr);
          if (Array.isArray(testIds) && testIds.length > 0) {
            whereClause.id = { in: testIds };
          } else {
            whereClause.id = -1;
          }
        } catch (e) {
          whereClause.id = -1;
        }
      } else {
        whereClause.id = -1;
      }
    }

    const [batches, testers] = await Promise.all([
      prisma.test.findMany({
        where: {
          ...whereClause,
          participants: {
            some: {}
          }
        },
        select: {
          id: true,
          title: true,
          startDate: true,
          jobPositionId: true,
          clientId: true,
          sequence: true,
          pausedTests: true,
          isPaused: true,
          disableMedia: true,
          isClientCreated: true,
          pauseMessage: true,
          jobPosition: {
            select: { id: true, name: true }
          },
          client: {
            select: { id: true, name: true, username: true }
          },
          participants: {
            select: {
              id: true,
              userId: true,
              status: true,
              isPaused: true,
              currentTest: true,
              liveTimerRemaining: true,
              liveTimerUpdatedAt: true,
              unpausedTests: true,
              plainPassword: true,
              user: {
                select: { id: true, name: true, username: true, status: true, failedAttempts: true, lockedUntil: true, isPermanentLocked: true }
              },
              psychoResults: {
                select: { id: true, status: true }
              },
              rawResults: {
                select: { testType: true }
              },
              answers: {
                select: { question: { select: { testType: true } } }
              }
            },
            orderBy: { id: 'asc' }
          }
        },
        orderBy: { id: 'desc' }
      }),
      prisma.user.findMany({
        where: {
          role: { in: ['tester', 'psikolog'] },
          assignedTestIds: { not: null }
        },
        select: { id: true, name: true, role: true, assignedTestIds: true }
      })
    ]);

    const testerMap: Record<number, { id: number; name: string }[]> = {};
    const psikologMap: Record<number, { id: number; name: string }[]> = {};
    testers.forEach((t) => {
      if (t.assignedTestIds) {
        try {
          const ids: number[] = JSON.parse(t.assignedTestIds);
          ids.forEach((testId) => {
            if (t.role === 'tester') {
              if (!testerMap[testId]) testerMap[testId] = [];
              testerMap[testId].push({ id: t.id, name: t.name });
            } else if (t.role === 'psikolog') {
              if (!psikologMap[testId]) psikologMap[testId] = [];
              psikologMap[testId].push({ id: t.id, name: t.name });
            }
          });
        } catch (e) {}
      }
    });

    const formattedBatches = batches.map((b) => {
      const totalCount = b.participants.length;
      const parsedSequence = parseSequence(b.sequence);
      const completedCount = b.participants.filter((p: any) => isParticipantCompleted(p, parsedSequence)).length;
      const completedReportsCount = b.participants.filter((p) => p.psychoResults && ['REVIEWED', 'RELEASED'].includes(p.psychoResults.status)).length;
      const assignedTesterObjs = testerMap[b.id] || [];
      const assignedTesters = assignedTesterObjs.map(t => t.name);
      const assignedPsikologObjs = psikologMap[b.id] || [];
      const assignedPsikologs = assignedPsikologObjs.map(p => p.name);

      let parsedPausedTests: string[] = [];
      try {
        if (b.pausedTests) {
          const parsed = JSON.parse(b.pausedTests);
          parsedPausedTests = Array.isArray(parsed) ? parsed : [b.pausedTests];
        }
      } catch (e) {}

      return {
        id: b.id,
        title: b.title,
        startDate: b.startDate,
        jobPositionId: b.jobPositionId,
        jobPositionName: b.jobPosition?.name || '-',
        clientId: b.clientId,
        clientName: b.client?.name || 'Umum / Internal',
        clientUsername: b.client?.username || null,
        isClientCreated: Boolean(b.isClientCreated),
        assignedTesters,
        assignedTesterId: assignedTesterObjs.length > 0 ? assignedTesterObjs[0].id : null,
        assignedPsikologs,
        assignedPsikologId: assignedPsikologObjs.length > 0 ? assignedPsikologObjs[0].id : null,
        totalParticipants: totalCount,
        completedParticipants: completedCount,
        completedReports: completedReportsCount,
        sequence: parsedSequence,
        pausedTests: parsedPausedTests,
        isPaused: Boolean(b.isPaused),
        disableMedia: Boolean(b.disableMedia),
        pauseMessage: b.pauseMessage || null,
        participants: b.participants.map((p) => {
          let unpausedArr: string[] = [];
          try { unpausedArr = p.unpausedTests ? JSON.parse(p.unpausedTests) : []; } catch (e) {}

          const updatedMs = p.liveTimerUpdatedAt ? p.liveTimerUpdatedAt.getTime() : 0;
          const isRecentlyActive = updatedMs > 0 && (Date.now() - updatedMs <= 25000);
          const isEffectivelyPaused = Boolean(p.isPaused || b.isPaused);
          const elapsedSec = isEffectivelyPaused || !isRecentlyActive ? 0 : Math.max(0, Math.floor((Date.now() - updatedMs) / 1000));
          const syncedTimerRemaining =
            isRecentlyActive && typeof p.liveTimerRemaining === 'number' && p.currentTest && p.status === 'in_progress'
              ? Math.max(0, p.liveTimerRemaining - elapsedSec)
              : null;

          return {
            id: p.id,
            userId: p.userId,
            username: p.user.username,
            name: p.user.name,
            status: p.status,
            accountStatus: (p.user as any)?.status || 'active',
            isPaused: Boolean(p.isPaused),
            failedAttempts: (p.user as any).failedAttempts || 0,
            lockedUntil: (p.user as any).lockedUntil || null,
            isPermanentLocked: Boolean((p.user as any).isPermanentLocked),
            currentTest: p.currentTest || null,
            timerRemaining: syncedTimerRemaining,
            lastActive: isRecentlyActive ? updatedMs : undefined,
            unpausedTests: unpausedArr,
            password: p.plainPassword || '123456'
          };
        })
      };
    });

    return NextResponse.json(formattedBatches);
  } catch (error: any) {
    console.error('Error fetching batches:', error);
    return NextResponse.json({ error: 'Gagal mengambil data daftar batch' }, { status: 500 });
  }
}

// PUT: Edit batch session details (title, startDate, clientId, testerId, psikologId)
export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as any)?.role;
    if (!session || userRole !== 'superadmin') {
      return NextResponse.json({ error: 'Unauthorized: Hanya Superadmin yang boleh mengedit batch' }, { status: 401 });
    }

    const { id, title, startDate, clientId, testerId, psikologId } = await req.json();

    if (!id) {
      return NextResponse.json({ error: 'ID batch wajib diisi' }, { status: 400 });
    }

    const testId = Number(id);

    // Update Test metadata
    await prisma.test.update({
      where: { id: testId },
      data: {
        title: title || undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        clientId: clientId ? Number(clientId) : null
      }
    });

    // Update Tester assignment if provided
    if (testerId !== undefined) {
      const allTesters = await prisma.user.findMany({
        where: { role: 'tester', assignedTestIds: { not: null } }
      });

      for (const u of allTesters) {
        if (u.assignedTestIds) {
          try {
            const ids: number[] = JSON.parse(u.assignedTestIds);
            if (ids.includes(testId) && u.id !== Number(testerId)) {
              const newIds = ids.filter(i => i !== testId);
              await prisma.user.update({
                where: { id: u.id },
                data: { assignedTestIds: JSON.stringify(newIds) }
              });
            }
          } catch (e) {}
        }
      }

      if (testerId) {
        const tester = await prisma.user.findUnique({ where: { id: Number(testerId) } });
        if (tester) {
          let currentAssigned: number[] = [];
          if (tester.assignedTestIds) {
            try { currentAssigned = JSON.parse(tester.assignedTestIds); } catch (e) {}
          }
          if (!currentAssigned.includes(testId)) {
            currentAssigned.push(testId);
            await prisma.user.update({
              where: { id: tester.id },
              data: { assignedTestIds: JSON.stringify(currentAssigned) }
            });
          }
        }
      }
    }

    // Update Psikolog assignment if provided
    if (psikologId !== undefined) {
      const allPsikologs = await prisma.user.findMany({
        where: { role: 'psikolog', assignedTestIds: { not: null } }
      });

      for (const u of allPsikologs) {
        if (u.assignedTestIds) {
          try {
            const ids: number[] = JSON.parse(u.assignedTestIds);
            if (ids.includes(testId) && u.id !== Number(psikologId)) {
              const newIds = ids.filter(i => i !== testId);
              await prisma.user.update({
                where: { id: u.id },
                data: { assignedTestIds: JSON.stringify(newIds) }
              });
            }
          } catch (e) {}
        }
      }

      if (psikologId) {
        const psikolog = await prisma.user.findUnique({ where: { id: Number(psikologId) } });
        if (psikolog) {
          let currentAssigned: number[] = [];
          if (psikolog.assignedTestIds) {
            try { currentAssigned = JSON.parse(psikolog.assignedTestIds); } catch (e) {}
          }
          if (!currentAssigned.includes(testId)) {
            currentAssigned.push(testId);
            await prisma.user.update({
              where: { id: psikolog.id },
              data: { assignedTestIds: JSON.stringify(currentAssigned) }
            });
          }
        }
      }
    }

    return NextResponse.json({ message: 'Batch berhasil diperbarui' });
  } catch (error: any) {
    console.error('Error updating batch:', error);
    return NextResponse.json({ error: error.message || 'Gagal mengedit batch' }, { status: 500 });
  }
}

// DELETE: Delete a batch session & all related participant data cleanly (Cascade)
export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as any)?.role;
    if (!session || !['superadmin', 'psikolog'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized: Hanya Superadmin/Psikolog yang boleh menghapus batch' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID batch wajib diisi' }, { status: 400 });
    }

    const testId = Number(id);

    // 1. Find all participants for this test
    const participants = await prisma.testParticipant.findMany({
      where: { testId },
      select: { id: true, userId: true }
    });
    const participantIds = participants.map((p) => p.id);
    const userIds = participants.map((p) => p.userId);

    // 2. Delete associated Users if they have no other active test participants
    let safeToDeleteUserIds: number[] = [];
    if (userIds.length > 0) {
      const otherParticipants = await prisma.testParticipant.findMany({
        where: { 
          userId: { in: userIds },
          testId: { not: testId }
        },
        select: { userId: true }
      });
      const otherUserIds = new Set(otherParticipants.map((op) => op.userId));
      safeToDeleteUserIds = userIds.filter((uid) => !otherUserIds.has(uid));
    }

    // 3. Execute cascading deletion in an atomic transaction (NEVER delete bank questions)
    await prisma.$transaction([
      ...(participantIds.length > 0 ? [
        prisma.answer.deleteMany({ where: { participantId: { in: participantIds } } }),
        prisma.securityLog.deleteMany({ where: { participantId: { in: participantIds } } }),
        prisma.testResultRaw.deleteMany({ where: { participantId: { in: participantIds } } }),
        prisma.testResultNormalized.deleteMany({ where: { participantId: { in: participantIds } } }),
        prisma.testResultPsychograph.deleteMany({ where: { participantId: { in: participantIds } } }),
      ] : []),
      prisma.testParticipant.deleteMany({ where: { testId } }),
      ...(safeToDeleteUserIds.length > 0 ? [prisma.user.deleteMany({ where: { id: { in: safeToDeleteUserIds } } })] : []),
      prisma.test.delete({ where: { id: testId } })
    ]);

    // 6. Clean up assignedTestIds from Testers/Admins
    const testers = await prisma.user.findMany({
      where: { assignedTestIds: { not: null } },
      select: { id: true, assignedTestIds: true }
    });
    for (const t of testers) {
      if (t.assignedTestIds) {
        try {
          const ids: number[] = JSON.parse(t.assignedTestIds);
          if (ids.includes(testId)) {
            const newIds = ids.filter((i) => i !== testId);
            await prisma.user.update({
              where: { id: t.id },
              data: { assignedTestIds: JSON.stringify(newIds) }
            });
          }
        } catch (e) {}
      }
    }

    return NextResponse.json({ message: 'Batch dan seluruh akun peserta berhasil dihapus' });
  } catch (error: any) {
    console.error('Error deleting batch:', error);
    return NextResponse.json({ error: error.message || 'Gagal menghapus batch' }, { status: 500 });
  }
}
