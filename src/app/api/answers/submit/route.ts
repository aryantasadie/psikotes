import { markParticipantStarted } from '@/lib/b2bQuota';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { calculateKraepelinFullAnalysis } from '@/lib/kraepelinScoring';
import { OFFICIAL_KRAEPELIN_MATRIX } from '@/lib/kraepelinMatrix';
import { isSequenceFinished, parseSequence } from '@/lib/testCompletion';
import { calculateTikiIQ, calculateCfitIQ } from '@/lib/psychographScoring';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || !(session.user as any).id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = parseInt((session.user as any).id, 10);
    const body = await req.json();
    const { testType, answers } = body;

    if (!testType || !answers) {
      return NextResponse.json({ success: false, error: 'Missing payload' }, { status: 400 });
    }

    // Find the current active participant for this user
    const participant = await prisma.testParticipant.findFirst({
      where: { userId },
      include: { test: true },
      orderBy: { id: 'desc' }
    });

    if (!participant) {
      return NextResponse.json({ success: false, error: 'Participant not found' }, { status: 404 });
    }

    if (participant.status === 'completed') {
      return NextResponse.json({ success: false, error: 'Ujian sudah diselesaikan dan tidak dapat diubah lagi' }, { status: 400 });
    }

    if (!participant.startTime || participant.status === 'pending') {
      await markParticipantStarted(participant.id);
    }

    if (testType === 'KRAEPELIN' || testType === 'KREAPELIN') {
      let resultPayload: any;

      if (Array.isArray(answers)) {
        const analysis = calculateKraepelinFullAnalysis(OFFICIAL_KRAEPELIN_MATRIX, answers);
        resultPayload = {
          ...analysis,
          pankerRaw: analysis.panker.raw,
          tinkerRaw: analysis.tinker.raw,
          jankerRaw: analysis.janker.raw,
          pankerNorm: analysis.panker.scale1to5,
          tinkerNorm: analysis.tinker.scale1to5,
          jankerNorm: analysis.janker.scale1to5,
          hankerNorm: analysis.hanker.scale1to5,
        };
      } else if (typeof answers === 'object' && answers !== null) {
        resultPayload = answers;
      } else {
        return NextResponse.json({ success: false, error: 'Format jawaban Kraepelin tidak valid' }, { status: 400 });
      }

      const rawDataStr = JSON.stringify(resultPayload);

      await prisma.$transaction([
        prisma.testResultRaw.deleteMany({
          where: {
            participantId: participant.id,
            testType: 'KRAEPELIN'
          }
        }),
        prisma.testResultRaw.create({
          data: {
            participantId: participant.id,
            testType: 'KRAEPELIN',
            rawData: rawDataStr
          }
        })
      ]);

      await checkAndCompleteTest(participant);
      return NextResponse.json({ success: true });
    }

    let ops: any[] = [];

    if (testType === 'DISC') {
      const discAns: Record<number, any> = {};
      for (const [key, val] of Object.entries(answers)) {
        const qId = parseInt(key, 10);
        const type = key.includes('most') ? 'most' : 'least';
        if (!discAns[qId]) discAns[qId] = {};
        discAns[qId][type] = val;
      }

      ops = Object.entries(discAns).map(([qId, obj]) => {
        return prisma.answer.create({
          data: {
            participantId: participant.id,
            questionId: parseInt(qId, 10),
            selectedOption: JSON.stringify(obj)
          }
        });
      });

      // Save DISC marker into TestResultRaw so it's guaranteed to be recognized as completed
      ops.push(
        prisma.testResultRaw.deleteMany({
          where: {
            participantId: participant.id,
            testType: 'DISC'
          }
        }),
        prisma.testResultRaw.create({
          data: {
            participantId: participant.id,
            testType: 'DISC',
            rawData: JSON.stringify(discAns)
          }
        })
      );
    } else {
      ops = Object.entries(answers).map(([qId, selectedOption]) => {
        const questionId = parseInt(qId, 10);
        const optionStr = Array.isArray(selectedOption) ? JSON.stringify(selectedOption) : String(selectedOption);
        return prisma.answer.create({
          data: {
            participantId: participant.id,
            questionId,
            selectedOption: optionStr
          }
        });
      });
      
      if (testType === 'WPT' && body.age !== undefined && body.age !== null) {
        ops.push(
          prisma.testResultRaw.deleteMany({
            where: {
              participantId: participant.id,
              testType: 'WPT_AGE'
            }
          }),
          prisma.testResultRaw.create({
            data: {
              participantId: participant.id,
              testType: 'WPT_AGE',
              rawData: String(body.age)
            }
          })
        );
      }

      ops.push(
        prisma.testResultRaw.deleteMany({
          where: {
            participantId: participant.id,
            testType: String(testType)
          }
        }),
        prisma.testResultRaw.create({
          data: {
            participantId: participant.id,
            testType: String(testType),
            rawData: JSON.stringify(answers || {})
          }
        })
      );
    }

    await prisma.$transaction([
      prisma.answer.deleteMany({
        where: {
          participantId: participant.id,
          question: { testType }
        }
      }),
      ...ops
    ]);

    // Jika peserta mengerjakan TIKI 1-4 dan keempatnya sudah lengkap, simpan hasil IQ + Klasifikasi ke DB
    if (['TIKI 1', 'TIKI 2', 'TIKI 3', 'TIKI 4'].includes(String(testType))) {
      try {
        const tikiAnswers = await prisma.answer.findMany({
          where: {
            participantId: participant.id,
            question: { testType: { in: ['TIKI 1', 'TIKI 2', 'TIKI 3', 'TIKI 4'] } }
          },
          include: { question: true }
        });
        const tikiIq = calculateTikiIQ(tikiAnswers);
        if (tikiIq) {
          const tikiIqPayload = {
            tiki1Std: tikiIq.tiki1Std,
            tiki2Std: tikiIq.tiki2Std,
            tiki3Std: tikiIq.tiki3Std,
            tiki4Std: tikiIq.tiki4Std,
            totalStdScore: tikiIq.totalStdScore,
            iq: tikiIq.iq,
            classification: tikiIq.classification.label,
            classificationFull: tikiIq.classification.full,
            scale: tikiIq.scale
          };
          await prisma.$transaction([
            prisma.testResultRaw.deleteMany({
              where: { participantId: participant.id, testType: 'TIKI_IQ' }
            }),
            prisma.testResultRaw.create({
              data: {
                participantId: participant.id,
                testType: 'TIKI_IQ',
                rawData: JSON.stringify(tikiIqPayload)
              }
            }),
            prisma.testResultNormalized.deleteMany({
              where: {
                participantId: participant.id,
                parameter: { in: ['TIKI_IQ_VALUE', 'TIKI_IQ_SCALE'] }
              }
            }),
            prisma.testResultNormalized.createMany({
              data: [
                { participantId: participant.id, parameter: 'TIKI_IQ_VALUE', score: tikiIq.iq },
                { participantId: participant.id, parameter: 'TIKI_IQ_SCALE', score: tikiIq.scale }
              ]
            })
          ]);
        }
      } catch (tikiErr) {
        console.error('Error persisting TIKI IQ result:', tikiErr);
      }
    }

    // Jika peserta mengerjakan CFIT 1-4 dan keempatnya sudah lengkap, simpan hasil IQ + Klasifikasi ke DB
    if (['CFIT 1', 'CFIT 2', 'CFIT 3', 'CFIT 4'].includes(String(testType))) {
      try {
        const cfitAnswers = await prisma.answer.findMany({
          where: {
            participantId: participant.id,
            question: { testType: { in: ['CFIT 1', 'CFIT 2', 'CFIT 3', 'CFIT 4'] } }
          },
          include: { question: true }
        });
        const cfitIq = calculateCfitIQ(cfitAnswers);
        if (cfitIq) {
          const cfitIqPayload = {
            cfit1Raw: cfitIq.cfit1Raw,
            cfit2Raw: cfitIq.cfit2Raw,
            cfit3Raw: cfitIq.cfit3Raw,
            cfit4Raw: cfitIq.cfit4Raw,
            totalRawScore: cfitIq.totalRawScore,
            iq: cfitIq.iq,
            classification: cfitIq.classification.label,
            classificationFull: cfitIq.classification.full,
            scale: cfitIq.scale
          };
          await prisma.$transaction([
            prisma.testResultRaw.deleteMany({
              where: { participantId: participant.id, testType: 'CFIT_IQ' }
            }),
            prisma.testResultRaw.create({
              data: {
                participantId: participant.id,
                testType: 'CFIT_IQ',
                rawData: JSON.stringify(cfitIqPayload)
              }
            }),
            prisma.testResultNormalized.deleteMany({
              where: {
                participantId: participant.id,
                parameter: { in: ['CFIT_IQ_VALUE', 'CFIT_IQ_SCALE'] }
              }
            }),
            prisma.testResultNormalized.createMany({
              data: [
                { participantId: participant.id, parameter: 'CFIT_IQ_VALUE', score: cfitIq.iq },
                { participantId: participant.id, parameter: 'CFIT_IQ_SCALE', score: cfitIq.scale }
              ]
            })
          ]);
        }
      } catch (cfitErr) {
        console.error('Error persisting CFIT IQ result:', cfitErr);
      }
    }

    await checkAndCompleteTest(participant);
    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error("Submit Answer Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Helper to check if all tests in sequence are finished and mark participant as completed
async function checkAndCompleteTest(participant: any) {
  try {
    let sequence: string[] = [];
    if (participant.test?.sequence) {
      sequence = parseSequence(participant.test.sequence);
    } else {
      const testObj = await prisma.test.findUnique({
        where: { id: participant.testId },
        select: { sequence: true }
      });
      if (testObj?.sequence) sequence = parseSequence(testObj.sequence);
    }

    if (Array.isArray(sequence) && sequence.length > 0) {
      const [rawResults, answers] = await Promise.all([
        prisma.testResultRaw.findMany({
          where: { participantId: participant.id },
          select: { testType: true }
        }),
        prisma.answer.findMany({
          where: { participantId: participant.id },
          select: { question: { select: { testType: true } } }
        })
      ]);

      const doneTypes: string[] = [];
      rawResults.forEach(r => doneTypes.push(r.testType));
      answers.forEach(a => {
        if (a.question?.testType) doneTypes.push(a.question.testType);
      });

      if (isSequenceFinished(sequence, doneTypes)) {
        await prisma.testParticipant.update({
          where: { id: participant.id },
          data: {
            status: 'completed',
            endTime: new Date()
          }
        });
      }
    }
  } catch (e) {
    console.error('Error auto-completing participant:', e);
  }
}
