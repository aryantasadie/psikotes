'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import TestTimer from './TestTimer';

interface Question {
  id: number;
  testType: string;
  content: string;
  options: string[];
}

export default function TIKI1() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showInstruction, setShowInstruction] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Restore draft answers if available
    if (typeof window !== 'undefined') {
      try {
        const draft = localStorage.getItem('test_draft_answers_tiki1');
        if (draft) {
          const parsed = JSON.parse(draft);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            setAnswers(parsed);
            setShowInstruction(false);
          }
        }
      } catch (e) {}
    }

    fetch('/api/questions?testType=TIKI 1')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setQuestions(data.questions);
        }
        setLoading(false);
      });
  }, []);

  const handleFinish = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await fetch('/api/answers/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testType: 'TIKI 1', answers })
      });
    } catch(e) { console.error(e); }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('test_draft_answers_tiki1');
      localStorage.removeItem('test_timer_left_tiki1');
      localStorage.setItem('test_completed_tiki1', 'true');
    }
    router.push('/testee/session');
  };

  if (loading) return <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'sans-serif' }}>Memuat soal TIKI1...</div>;
  if (questions.length === 0) return <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'sans-serif' }}>Tidak ada soal TIKI1 yang tersedia.</div>;

  const handleNext = () => setCurrentIndex(prev => Math.min(prev + 1, questions.length - 1));
  const handlePrev = () => setCurrentIndex(prev => Math.max(prev - 1, 0));
  const goToQuestion = (idx: number) => setCurrentIndex(idx);

  const handleAnswer = (val: string) => {
    const q = questions[currentIndex];
    if (q) {
      const updated = { ...answers, [q.id]: val };
      setAnswers(updated);
      if (typeof window !== 'undefined') {
        localStorage.setItem('test_draft_answers_tiki1', JSON.stringify(updated));
      }
    }
  };

  if (showInstruction) {
    return (
      <div className="test-instruction-wrapper" style={{ padding: '30px', fontFamily: '"Inter", sans-serif', background: '#f4f7f6', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="test-instruction-card" style={{ maxWidth: '700px', background: 'white', padding: '50px', borderRadius: '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.08)', textAlign: 'center' }}>
          <h2 className="test-instruction-title" style={{ fontSize: '32px', color: '#2c3e50', marginBottom: '20px', fontWeight: '800' }}>TIKI 1 - Berhitung</h2>
          <div className="test-instruction-box" style={{ textAlign: 'left', background: '#f8fbff', padding: '25px', borderRadius: '12px', borderLeft: '6px solid #3498db', marginBottom: '35px', lineHeight: '1.7', color: '#444', fontSize: '16px' }}>
            <p style={{ margin: '0 0 10px 0' }}><strong>Waktu Pengerjaan:</strong> 7 Menit (Otomatis berpindah jika waktu habis)</p>
            <p style={{ margin: '0 0 6px 0' }}>Test berikut ini terdiri atas soal-soal berhitung.</p>
            <p style={{ margin: '0 0 6px 0' }}>Setiap soal disertai dengan empat kemungkinan jawaban A, B, C, dan D.</p>
            <p style={{ margin: '0 0 10px 0' }}>Salah satu di antaranya adalah jawaban yang benar, cara menjawabnya adalah memilih pada lembar jawaban di sebelah soal yang bersangkutan.</p>
            <div className="test-instruction-example" style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #ddd', marginTop: '16px' }}>
              <h4 style={{ margin: '0 0 12px 0', color: '#2c3e50', borderBottom: '2px solid #eee', paddingBottom: '8px' }}>CONTOH :</h4>
              <div style={{ background: '#f9f9f9', padding: '14px', borderRadius: '8px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 24px', alignItems: 'center' }}>
                  <span style={{ fontWeight: 'bold', minWidth: '150px' }}>1) 18 + 7 = .......</span>
                  <span>A) 25</span>
                  <span>B) 26</span>
                  <span>C) 24</span>
                  <span>D) 23</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 24px', alignItems: 'center' }}>
                  <span style={{ fontWeight: 'bold', minWidth: '150px' }}>2) .... - <sup>1</sup>&frasl;<sub>8</sub> = <sup>1</sup>&frasl;<sub>8</sub></span>
                  <span>A) <sup>2</sup>&frasl;<sub>4</sub></span>
                  <span>B) <sup>3</sup>&frasl;<sub>8</sub></span>
                  <span>C) <sup>1</sup>&frasl;<sub>4</sub></span>
                  <span>D) <sup>4</sup>&frasl;<sub>8</sub></span>
                </div>
              </div>
              <p style={{ margin: '0 0 6px 0', fontSize: '14.5px', color: '#334155' }}>
                Pada contoh 1 dapat dilihat bahwa 18 + 7 = 25, pada contoh no 1 dapat dilihat bahwa angka 25 terdapat di huruf <strong>A</strong>. Oleh karena itu, pada lembar jawaban huruf <strong>A</strong> yang harus dipilih.
              </p>
              <p style={{ margin: 0, fontSize: '14.5px', color: '#334155' }}>
                Pada contoh 2 adalah <sup>1</sup>&frasl;<sub>4</sub>. Oleh karena itu pada lembar jawaban huruf <strong>C</strong> harus dipilih.
              </p>
            </div>
          </div>
          <button 
            type="button"
            className="test-instruction-btn"
            onClick={() => setShowInstruction(false)}
            style={{ padding: '18px 45px', fontSize: '18px', background: 'linear-gradient(to right, #3498db, #2980b9)', color: 'white', border: 'none', borderRadius: '50px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 10px 20px rgba(52, 152, 219, 0.3)', transition: 'transform 0.2s' }}
            onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
            onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
          >
            Mulai Ujian
          </button>
        </div>
      </div>
    );
  }

  const q = questions[currentIndex];

  return (
    <div style={{ padding: '30px 30px 160px 30px', fontFamily: '"Inter", sans-serif', background: '#f4f7f6', minHeight: '100vh', color: '#333', display: 'flex', alignItems: 'center', position: 'relative' }}>
      {/* Top Left Floating Timer (7 Min, Auto Submit) */}
      <TestTimer durationSeconds={7 * 60} autoSubmit={true} onTimeUp={handleFinish} isActive={!showInstruction} testName="TIKI 1" />

      <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', gap: '30px', alignItems: 'flex-start', flexWrap: 'wrap', width: '100%' }}>
        {/* Main Test Card */}
        <div style={{ flex: '1 1 600px', background: 'white', padding: '40px', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #eaeaea', paddingBottom: '15px', marginBottom: '30px' }}>
            <h2 style={{ margin: 0 }}>Ujian Psikotes: {q.testType}</h2>
            <div style={{ background: '#34495e', color: 'white', padding: '8px 16px', borderRadius: '20px', fontWeight: 'bold' }}>
              Soal {currentIndex + 1} / {questions.length}
            </div>
          </div>

          <div style={{ marginBottom: '40px', minHeight: '100px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {q.content.includes('|||') ? (
              <>
                <h3
                  style={{ margin: '0 0 20px 0', fontSize: '28px', textAlign: 'center', whiteSpace: 'pre-wrap' }}
                  dangerouslySetInnerHTML={{ __html: q.content.split('|||')[0] }}
                />
                <img src={q.content.split('|||')[1]} alt="Soal" style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px', border: '1px solid #ddd' }} />
              </>
            ) : (
              <h3
                style={{ margin: 0, fontSize: '28px', textAlign: 'center', whiteSpace: 'pre-wrap' }}
                dangerouslySetInnerHTML={{ __html: q.content }}
              />
            )}
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: (q.options && q.options.length > 0 && q.options.every(o => /^[A-Z]$/.test(o)) || q.testType === 'TIKI 6' || q.testType === 'TIKI 3') ? '1fr 1fr' : '1fr', 
            gap: '15px', 
            marginBottom: '40px', 
            maxWidth: '500px', 
            margin: '0 auto' 
          }}>
            {q.options && q.options.length > 0 ? (
              q.options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isSelected = answers[q.id] === letter;
                const cleanOpt = opt.replace(new RegExp(`^${letter}[).]\\s*`, 'i'), '');
                return (
                  <button 
                    key={idx}
                    type="button"
                    onClick={() => handleAnswer(letter)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '15px 25px',
                      fontSize: '18px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      background: isSelected ? '#3498db' : '#f9f9f9',
                      color: isSelected ? 'white' : '#333',
                      border: isSelected ? '2px solid #2980b9' : '2px solid #ddd',
                      borderRadius: '12px',
                      transition: 'all 0.2s',
                      textAlign: 'left'
                    }}
                  >
                    <span style={{ marginRight: '15px', fontWeight: 'bold', color: isSelected ? 'white' : '#888' }}>{letter})</span>
                    <span dangerouslySetInnerHTML={{ __html: cleanOpt }} />
                  </button>
                );
              })
            ) : (
              <div style={{ gridColumn: '1 / -1', maxWidth: '300px', margin: '0 auto', width: '100%' }}>
                <input 
                  type="text" 
                  placeholder="Ketik jawaban di sini..."
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswer(e.target.value)}
                  style={{ width: '100%', padding: '15px', fontSize: '20px', textAlign: 'center', borderRadius: '12px', border: '2px solid #3498db', outline: 'none' }}
                />
              </div>
            )}
          </div>

          {/* Navigation Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #eaeaea', paddingTop: '20px' }}>
            <button 
              type="button"
              onClick={handlePrev} 
              disabled={currentIndex === 0}
              style={{ 
                padding: '12px 24px', 
                background: currentIndex === 0 ? '#f1f1f1' : '#f8f9fa', 
                color: currentIndex === 0 ? '#aaa' : '#555', 
                border: '1px solid #ddd', 
                borderRadius: '8px', 
                cursor: currentIndex === 0 ? 'not-allowed' : 'pointer',
                fontWeight: '600'
              }}
            >
              &larr; Sebelumnya
            </button>
            {currentIndex === questions.length - 1 ? (
              <button 
                type="button"
                disabled={submitting}
                onClick={handleFinish}
                style={{ padding: '12px 24px', background: submitting ? '#95a5a6' : '#2ecc71', color: 'white', border: 'none', borderRadius: '6px', cursor: submitting ? 'wait' : 'pointer', fontWeight: 'bold', boxShadow: '0 4px 6px rgba(46, 204, 113, 0.3)' }}
              >
                {submitting ? 'Menyimpan...' : 'Selesai & Kumpulkan'}
              </button>
            ) : (
              <button 
                type="button"
                onClick={handleNext}
                style={{ padding: '12px 24px', background: '#34495e', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 4px 6px rgba(52, 73, 94, 0.3)' }}
              >
                Selanjutnya &rarr;
              </button>
            )}
          </div>
        </div>

        {/* Sidebar Navigation */}
        <div style={{ width: '300px', flexShrink: 0, background: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', alignSelf: 'flex-start', position: 'sticky', top: '30px' }}>
          <h3 style={{ margin: '0 0 20px 0', color: '#2c3e50', fontSize: '20px' }}>Daftar Soal</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' }}>
            {questions.map((qItem, idx) => {
              const isAnswered = answers[qItem.id] !== undefined && answers[qItem.id] !== '';
              const isCurrent = currentIndex === idx;
              
              let bg = '#fff';
              let color = '#333';
              let border = '1px solid #ddd';

              if (isCurrent) {
                bg = '#34495e';
                color = 'white';
                border = '1px solid #34495e';
              } else if (isAnswered) {
                bg = '#f0fdf4';
                color = '#16a34a';
                border = '1px solid #bbf7d0';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  style={{
                    padding: '12px 0',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    background: bg,
                    color: color,
                    border: border,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    boxShadow: isCurrent ? '0 4px 10px rgba(52, 73, 94, 0.2)' : 'none'
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: '30px', paddingTop: '20px', borderTop: '2px solid #eaeaea', fontSize: '14px', color: '#666' }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ width: '16px', height: '16px', background: '#2ecc71', borderRadius: '4px', marginRight: '10px' }}></div>
              Sudah Dijawab ({Object.keys(answers).filter(k => answers[parseInt(k)] !== '').length})
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ width: '16px', height: '16px', background: '#fff', border: '1px solid #ddd', borderRadius: '4px', marginRight: '10px' }}></div>
              Belum Dijawab ({questions.length - Object.keys(answers).filter(k => answers[parseInt(k)] !== '').length})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
