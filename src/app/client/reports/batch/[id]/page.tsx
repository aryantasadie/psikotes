'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { ArrowLeft, Search, FileText, Loader2, Building2, CheckCircle2, Clock } from 'lucide-react';
import { isParticipantCompleted, parseSequence } from '@/lib/testCompletion';

export default function ClientBatchParticipantsReportPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const id = params.id as string;

  const [test, setTest] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');

  const userRole = (session?.user as any)?.role;

  useEffect(() => {
    if (status === 'authenticated' && userRole !== 'client') {
      router.replace('/');
    }
  }, [status, userRole, router]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setErrorMsg('');
    fetch(`/api/superadmin/reports/batch/${id}`)
      .then(async res => {
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Gagal memuat data batch.');
          setLoading(false);
          return;
        }
        if (data.test) setTest(data.test);
        if (data.participants) setParticipants(data.participants);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setErrorMsg('Terjadi kesalahan jaringan saat memuat data batch.');
        setLoading(false);
      });
  }, [id]);

  const filtered = participants.filter(p => {
    const s = search.toLowerCase();
    const nameMatch = (p.user?.name || '').toLowerCase().includes(s);
    const usernameMatch = (p.user?.username || '').toLowerCase().includes(s);
    return nameMatch || usernameMatch;
  });

  const testToolsArr = parseSequence(test?.sequence);
  const batteryTestStr = testToolsArr.length > 0 ? testToolsArr.join(' + ') : 'Standar';
  const clientName = test?.client?.name || 'Perusahaan Anda';
  const isSingleTest =
    test?.specification === 'Tes Bebas (Tanpa Psikogram)' ||
    (!test?.jobPositionId && !test?.psychographPresetId);
  const positionName = isSingleTest
    ? 'Tes Mandiri (Single Test)'
    : (test?.jobPosition?.name || test?.title?.split('-')[0]?.trim() || 'General');

  return (
    <div className="flex flex-col gap-6">
      {/* Back Link & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/client/reports"
            className="text-xs font-bold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1.5 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Daftar Batch Laporan</span>
          </Link>
          <h2 className="text-xl font-bold text-slate-900">
            Daftar Kandidat: {test?.title || 'Memuat Batch…'}
          </h2>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-teal-800">
              <Building2 className="w-3.5 h-3.5 text-teal-600" />
              {clientName}
            </span>
            <span>•</span>
            <span>Total <strong className="text-slate-900">{participants.length} Kandidat</strong></span>
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Rincian Kandidat & Hasil Akhir</h3>
            <p className="text-xs text-slate-400 mt-0.5">Cari berdasarkan nama lengkap atau username kandidat</p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama lengkap atau username…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-teal-400 placeholder-slate-400"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
            <span>Memuat daftar kandidat…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            Tidak ada kandidat ditemukan pada batch ini.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">NAMA PESERTA & AKUN</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">POSISI / TIPE SESI</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">BATTERY TEST</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">STATUS PENGERJAAN</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const fullName = p.user?.name || 'Peserta';
                  const username = p.user?.username || 'user';
                  const isCompleted = isParticipantCompleted(p, testToolsArr);
                  const isInProgress = !isCompleted && p.status === 'in_progress';

                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="text-[13px] font-bold text-slate-900">{fullName}</span>
                          <span className="text-[11px] font-mono text-slate-500">{username}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-800">
                        {positionName}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <span className="bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg text-[11px] font-medium inline-block">
                          {batteryTestStr}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          isCompleted
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isInProgress
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}>
                          {isCompleted ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Clock className="w-3 h-3 text-slate-400" />
                          )}
                          <span>
                            {isCompleted ? 'Selesai Tes' : isInProgress ? 'Sedang Mengerjakan' : 'Belum Mulai'}
                          </span>
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/client/reports/${p.id}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded-lg transition-colors shadow-xs"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Lihat Hasil Akhir</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
