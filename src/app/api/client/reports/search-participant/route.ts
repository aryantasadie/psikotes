import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== 'client') {
      return NextResponse.json({ error: 'Unauthorized: Akses khusus akun Mitra/Klien' }, { status: 401 });
    }

    const clientId = parseInt(String((session.user as any).id), 10);
    if (isNaN(clientId)) {
      return NextResponse.json({ error: 'ID akun klien tidak valid' }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q')?.trim() || '';

    if (query.length < 2) {
      return NextResponse.json({ participants: [] });
    }

    const participants = await prisma.testParticipant.findMany({
      where: {
        test: { clientId },
        OR: [
          { user: { name: { contains: query, mode: 'insensitive' } } },
          { user: { username: { contains: query, mode: 'insensitive' } } }
        ]
      },
      take: 25,
      select: {
        id: true,
        status: true,
        startTime: true,
        endTime: true,
        testId: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
          }
        },
        jobPosition: {
          select: {
            id: true,
            name: true,
          }
        },
        test: {
          select: {
            id: true,
            title: true,
            startDate: true,
            sequence: true,
            specification: true,
            jobPositionId: true,
            psychographPresetId: true,
            client: {
              select: {
                id: true,
                name: true,
              }
            },
            jobPosition: {
              select: {
                id: true,
                name: true,
              }
            }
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
    });

    return NextResponse.json({ participants });
  } catch (error: any) {
    console.error('Error searching client participants:', error);
    return NextResponse.json({ error: error.message || 'Gagal mencari peserta' }, { status: 500 });
  }
}
