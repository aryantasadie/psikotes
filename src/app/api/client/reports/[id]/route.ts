import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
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
    const params = await context.params;
    const participantId = parseInt(params.id, 10);

    if (isNaN(participantId) || isNaN(clientId)) {
      return NextResponse.json({ error: 'ID peserta tidak valid' }, { status: 400 });
    }

    const participant = await prisma.testParticipant.findUnique({
      where: { id: participantId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            role: true,
            createdAt: true
          }
        },
        jobPosition: {
          include: { grayAreas: true, psychographPreset: true }
        },
        test: {
          include: {
            jobPosition: {
              include: { grayAreas: true, psychographPreset: true }
            },
            psychographPreset: true,
            client: { select: { id: true, name: true, username: true } }
          }
        },
        rawResults: true,
        normResults: true,
        psychoResults: true,
        answers: {
          include: {
            question: {
              select: {
                id: true,
                testType: true,
                correct: true,
              }
            }
          }
        },
        logs: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!participant) {
      return NextResponse.json({ error: 'Peserta tidak ditemukan' }, { status: 404 });
    }

    if (participant.test?.clientId !== clientId) {
      return NextResponse.json({ error: 'Forbidden: Laporan ini bukan milik akun perusahaan Anda' }, { status: 403 });
    }

    const { plainPassword, ...safeParticipant } = participant;

    // Ambil daftar ID soal (tanpa teks/opsi) untuk akurasi jumlah total soal pada skor akhir
    const allQuestionShells = await prisma.question.findMany({
      select: { id: true, testType: true, correct: true },
      orderBy: { id: 'asc' },
    });

    return NextResponse.json({
      ...safeParticipant,
      questionShells: allQuestionShells,
    });
  } catch (error: any) {
    console.error('Error fetching client participant report:', error);
    return NextResponse.json({ error: error.message || 'Gagal mengambil laporan peserta' }, { status: 500 });
  }
}
