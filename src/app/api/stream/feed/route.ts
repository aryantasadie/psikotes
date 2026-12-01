import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { prisma } from '@/lib/prisma';
import { getAllActiveStreams, StreamSession } from '@/lib/streamStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as any)?.role;
    if (!session || !['superadmin', 'tester', 'psikolog', 'client'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized: Akses khusus pengawas ujian' }, { status: 401 });
    }

    const now = Date.now();
    const activeCutoff = new Date(now - 25000);
    const memoryStreams = getAllActiveStreams(25000);
    const memMap = new Map<number, StreamSession>();
    memoryStreams.forEach(s => memMap.set(s.participantId, s));

    // Filter PostgreSQL query strictly by clientId if client role
    const whereParticipant: any = {
      liveTimerUpdatedAt: { gte: activeCutoff },
      status: { notIn: ['completed', 'stopped'] },
    };

    let allowedTitles: Set<string> | null = null;
    if (userRole === 'client') {
      const clientId = parseInt(String((session.user as any).id), 10);
      whereParticipant.test = { clientId };
      const clientBatches = await prisma.test.findMany({
        where: { clientId },
        select: { title: true }
      });
      allowedTitles = new Set(clientBatches.map(b => b.title));
    }

    // Single source of truth across all Vercel serverless instances & Chrome browsers
    const dbActiveParticipants = await prisma.testParticipant.findMany({
      where: whereParticipant,
      select: {
        id: true,
        status: true,
        isPaused: true,
        currentTest: true,
        liveTimerRemaining: true,
        liveTimerUpdatedAt: true,
        user: { select: { name: true, username: true } },
        test: { select: { title: true, isPaused: true } },
      }
    });

    const unifiedMap = new Map<number, StreamSession>();

    // 1. Seed from authoritative PostgreSQL records
    dbActiveParticipants.forEach(p => {
      const mem = memMap.get(p.id);
      const isPaused = Boolean(p.isPaused || p.test?.isPaused || mem?.isPaused);
      const updatedMs = p.liveTimerUpdatedAt ? p.liveTimerUpdatedAt.getTime() : now;
      const elapsedSec = isPaused ? 0 : Math.max(0, Math.floor((now - updatedMs) / 1000));
      const syncedTimer =
        typeof p.liveTimerRemaining === 'number' && p.currentTest && p.status === 'in_progress'
          ? Math.max(0, p.liveTimerRemaining - elapsedSec)
          : null;

      unifiedMap.set(p.id, {
        participantId: p.id,
        name: p.user?.name || mem?.name || `Participant ${p.id}`,
        username: p.user?.username || mem?.username || `user_${p.id}`,
        testTitle: p.test?.title || mem?.testTitle || 'Psikotes Ujian',
        cameraFrameUrl: mem?.cameraFrameUrl || null,
        screenFrameUrl: mem?.screenFrameUrl || null,
        lastActive: Math.max(updatedMs, mem?.lastActive || 0),
        violationCount: mem?.violationCount || 0,
        latestViolationReason: mem?.latestViolationReason,
        currentTestName: p.currentTest || mem?.currentTestName || null,
        timerRemaining: syncedTimer,
        completedTests: mem?.completedTests,
        status: p.status,
        isPaused,
      });
    });

    // 2. Include any in-memory streams not yet flushed to DB (filtered by client if applicable)
    memoryStreams.forEach(s => {
      if (unifiedMap.has(s.participantId)) return;
      if (allowedTitles && (!s.testTitle || !allowedTitles.has(s.testTitle))) return;
      unifiedMap.set(s.participantId, s);
    });

    return NextResponse.json({
      streams: Array.from(unifiedMap.values()),
      timestamp: now
    });
  } catch (error) {
    console.error('Error in /api/stream/feed:', error);
    return NextResponse.json({ error: 'Failed to fetch streams' }, { status: 500 });
  }
}
