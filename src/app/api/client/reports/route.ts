import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== 'client') {
      return NextResponse.json({ error: 'Unauthorized: Akses khusus akun Mitra/Klien' }, { status: 401 });
    }

    const clientId = parseInt(String((session.user as any).id), 10);
    if (isNaN(clientId)) {
      return NextResponse.json({ error: 'ID akun klien tidak valid' }, { status: 400 });
    }

    const [clientInfo, clientTests] = await Promise.all([
      prisma.user.findUnique({
        where: { id: clientId },
        select: { id: true, name: true, username: true, email: true }
      }),
      prisma.test.findMany({
        where: { clientId },
        select: {
          id: true,
          title: true,
          sequence: true,
          specification: true,
          startDate: true,
          jobPositionId: true,
          psychographPresetId: true,
          jobPosition: { select: { id: true, name: true } },
          client: { select: { id: true, name: true, username: true } },
        },
        orderBy: { id: 'desc' }
      })
    ]);

    const testIds = clientTests.map(t => t.id);

    const rawParticipants = testIds.length > 0
      ? await prisma.testParticipant.findMany({
          where: { testId: { in: testIds } },
          select: {
            id: true,
            userId: true,
            testId: true,
            status: true,
            startTime: true,
            endTime: true,
            jobPosition: { select: { id: true, name: true } },
            user: {
              select: {
                id: true,
                name: true,
                username: true,
                email: true,
                role: true,
                status: true,
                createdAt: true
              }
            },
            rawResults: {
              select: { testType: true }
            },
            answers: {
              select: { question: { select: { testType: true } } }
            }
          },
          orderBy: { id: 'desc' }
        })
      : [];

    const testMap = new Map<number, any>();
    clientTests.forEach(t => testMap.set(t.id, t));

    const participants = rawParticipants.map(p => ({
      ...p,
      test: testMap.get(p.testId) || null,
    }));

    return NextResponse.json({
      client: clientInfo,
      assignedTests: clientTests,
      participants,
    });
  } catch (error: any) {
    console.error('Error fetching client reports:', error);
    return NextResponse.json({ error: 'Gagal mengambil data hasil & laporan mitra' }, { status: 500 });
  }
}
