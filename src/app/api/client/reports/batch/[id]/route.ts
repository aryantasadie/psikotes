import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized: Harap login terlebih dahulu' }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== 'client') {
      return NextResponse.json({ error: 'Forbidden: Akses khusus akun Mitra/Klien' }, { status: 403 });
    }

    const clientId = parseInt(String((session.user as any).id), 10);
    const { id } = await params;
    const testId = parseInt(id, 10);

    if (isNaN(testId) || isNaN(clientId)) {
      return NextResponse.json({ error: 'ID Batch tidak valid' }, { status: 400 });
    }

    const test = await prisma.test.findUnique({
      where: { id: testId },
      include: {
        jobPosition: true,
        client: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true
          }
        }
      }
    });

    if (!test) {
      return NextResponse.json({ error: 'Batch tidak ditemukan' }, { status: 404 });
    }

    if (test.clientId !== clientId) {
      return NextResponse.json({ error: 'Forbidden: Batch ini bukan milik perusahaan Anda' }, { status: 403 });
    }

    const participants = await prisma.testParticipant.findMany({
      where: { testId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            role: true
          }
        },
        jobPosition: true,
        rawResults: {
          select: { testType: true }
        },
        answers: {
          select: { question: { select: { testType: true } } }
        }
      },
      orderBy: { id: 'asc' }
    });

    const safeParticipants = participants.map(({ plainPassword, ...rest }) => rest);

    return NextResponse.json({ test, participants: safeParticipants });
  } catch (error: any) {
    console.error('Error fetching client batch report:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data batch' }, { status: 500 });
  }
}
