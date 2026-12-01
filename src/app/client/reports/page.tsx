'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Users,
  Search,
  Eye,
  Loader2,
  Layers,
  CheckCircle2,
  FileText,
  Building2,
  X
} from 'lucide-react';
import { isParticipantCompleted, parseSequence } from '@/lib/testCompletion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';

interface BatchSessionGroup {
  id: number;
  title: string;
  startDate?: string | null;
  jobPositionName: string;
  isSingleTest: boolean;
  clientName: string;
  psikograms: string[];
  batteryTestStr: string;
  sequence: string[];
  totalParticipants: number;
  completedParticipants: number;
}

export default function ClientReportsPage() {
  const [clientInfo, setClientInfo] = useState<{ id: number; name: string; username: string } | null>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [assignedTests, setAssignedTests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchMode, setSearchMode] = useState<'batch' | 'participant'>('batch');
  const [participantResults, setParticipantResults] = useState<any[]>([]);
  const [searchingParticipants, setSearchingParticipants] = useState(false);

  // Debounced server search for participants strictly within this client's batches
  useEffect(() => {
    if (searchMode !== 'participant') return;

    const trimmed = search.trim();
    if (trimmed.length < 2) {
      setParticipantResults([]);
      setSearchingParticipants(false);
      return;
    }

    setSearchingParticipants(true);
    const timer = setTimeout(() => {
      fetch(`/api/client/reports/search-participant?q=${encodeURIComponent(trimmed)}`)
        .then(res => res.json())
        .then(data => {
          setParticipantResults(data.participants || []);
          setSearchingParticipants(false);
        })
        .catch(err => {
          console.error('Search participant error:', err);
          setSearchingParticipants(false);
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [search, searchMode]);

  const fetchReportsData = () => {
    setLoading(true);
    fetch('/api/client/reports')
      .then(res => res.json())
      .then(data => {
        if (data && typeof data === 'object' && !Array.isArray(data)) {
          setClientInfo(data.client || null);
          setParticipants(data.participants || []);
          setAssignedTests(data.assignedTests || []);
        } else {
          setParticipants([]);
          setAssignedTests([]);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchReportsData();
  }, []);

  // Group participants by Batch Session (strictly owned by this client)
  const batchesMap = new Map<number, BatchSessionGroup>();

  assignedTests.forEach(test => {
    const testId = test.id;
    const title = test.title || 'Sesi Tanpa Judul';
    const startDate = test.startDate;
    const clientName = test.client?.name || clientInfo?.name || 'Perusahaan';
    const isSingleTest =
      test.specification === 'Tes Bebas (Tanpa Psikogram)' ||
      (!test.jobPositionId && !test.psychographPresetId);
    const jobPositionName = isSingleTest
      ? 'Tes Mandiri (Single Test)'
      : (test.jobPosition?.name || title.split('-')[0]?.trim() || 'Standar Umum');

    const testToolsArr = parseSequence(test.sequence);
    const batteryTestStr = testToolsArr.length > 0 ? testToolsArr.join(' + ') : 'Standar';

    const initialPsikograms: string[] = [];
    if (!isSingleTest && test.jobPosition?.name) {
      initialPsikograms.push(test.jobPosition.name);
    }

    batchesMap.set(testId, {
      id: testId,
      title,
      startDate,
      jobPositionName,
      isSingleTest,
      clientName,
      psikograms: initialPsikograms,
      batteryTestStr,
      sequence: testToolsArr,
      totalParticipants: 0,
      completedParticipants: 0,
    });
  });

  participants.forEach(p => {
    const testId = p.testId || p.test?.id || 0;
    const b = batchesMap.get(testId);
    if (!b) return;

    if (!b.isSingleTest && p.jobPosition?.name && !b.psikograms.includes(p.jobPosition.name)) {
      b.psikograms.push(p.jobPosition.name);
    }

    b.totalParticipants += 1;
    if (isParticipantCompleted(p, b.sequence || [])) {
      b.completedParticipants += 1;
    }
  });

  const batchesList = Array.from(batchesMap.values());

  const filteredBatches = batchesList.filter(b => {
    const s = search.toLowerCase();
    const titleMatch = (b.title || '').toLowerCase().includes(s);
    const jobMatch = (b.jobPositionName || '').toLowerCase().includes(s);
    const psikogramMatch = (b.psikograms || []).some(psi => psi.toLowerCase().includes(s));
    return titleMatch || jobMatch || psikogramMatch;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Hasil & Laporan Asesmen
          </h2>
          <p className="text-sm text-slate-500">
            Tinjau progres pengerjaan ujian kandidat dan lihat hasil akhir asesmen secara langsung
          </p>
        </div>

        {clientInfo && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-semibold self-start sm:self-auto">
            <Building2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>{clientInfo.name}</span>
            <span className="text-teal-600 font-mono text-[11px]">(@{clientInfo.username})</span>
          </div>
        )}
      </div>

      {/* Main Batch Table Card */}
      <Card className="border border-slate-200 shadow-xs bg-white overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-bold text-slate-900">
                {searchMode === 'batch' ? 'Daftar Batch Sesi Asesmen Anda' : 'Pencarian Kandidat Lintas Batch'}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {searchMode === 'batch'
                  ? 'Seluruh sesi asesmen milik perusahaan Anda beserta progres penyelesaian kandidat'
                  : 'Cari kandidat spesifik berdasarkan nama lengkap atau username untuk langsung membuka hasil akhir'}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Tombol Switch Mode: Cari Batch vs Cari Peserta */}
              <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setSearchMode('batch');
                    setSearch('');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    searchMode === 'batch'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-teal-600" />
                  <span>Cari Batch</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchMode('participant');
                    setSearch('');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    searchMode === 'participant'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Cari Peserta</span>
                </button>
              </div>

              {/* Input Pencarian */}
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder={searchMode === 'batch' ? 'Cari batch atau jabatan…' : 'Ketik nama / username kandidat…'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 pr-8 h-9 text-xs"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                    title="Bersihkan pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {searchMode === 'participant' ? (
            <Table containerClassName="max-h-[calc(100vh-295px)] min-h-[380px] overflow-auto">
              <TableHeader className="sticky top-0 z-20 bg-slate-50 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                <TableRow className="bg-slate-50 border-b border-slate-200">
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Nama & Akun Kandidat</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Asal Batch Ujian</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Posisi / Tipe Sesi</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Status Pengerjaan</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {searchingParticipants ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-xs">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600" />
                      Mencari kandidat di seluruh batch Anda…
                    </TableCell>
                  </TableRow>
                ) : search.trim().length < 2 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-xs">
                      <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <p className="font-semibold text-slate-600">Mode Pencarian Kandidat Lintas Batch</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Ketik minimal 2 huruf nama lengkap atau username kandidat pada kolom pencarian.</p>
                    </TableCell>
                  </TableRow>
                ) : participantResults.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-xs">
                      Tidak ada kandidat yang cocok dengan kata kunci &quot;{search}&quot;.
                    </TableCell>
                  </TableRow>
                ) : (
                  participantResults.map((p) => {
                    const seq = parseSequence(p.test?.sequence);
                    const isCompleted = isParticipantCompleted(p, seq);
                    const batchTitle = p.test?.title || 'Sesi Tanpa Judul';
                    const isSingle =
                      p.test?.specification === 'Tes Bebas (Tanpa Psikogram)' ||
                      (!p.test?.jobPositionId && !p.test?.psychographPresetId);
                    const positionName = isSingle
                      ? 'Tes Mandiri (Single Test)'
                      : (p.jobPosition?.name || p.test?.jobPosition?.name || 'Standar');

                    return (
                      <TableRow key={p.id} className="hover:bg-slate-50/70 transition-colors">
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-bold text-slate-900">{p.user?.name || 'Kandidat'}</span>
                            <span className="text-xs font-mono text-slate-500">ID: {p.user?.username || '-'}</span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-bold text-slate-900">{batchTitle}</span>
                            {p.test?.startDate && (
                              <span className="text-[11px] text-slate-400">
                                {new Date(p.test.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-xs font-semibold text-slate-700">
                          {positionName}
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant={isCompleted ? 'success' : (p.status === 'in_progress' ? 'warning' : 'secondary')}
                            className="text-xs font-semibold gap-1 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{isCompleted ? 'Selesai Tes' : (p.status === 'in_progress' ? 'Sedang Tes' : 'Belum Mulai')}</span>
                          </Badge>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <Button asChild size="sm" className="h-8 px-3 text-xs gap-1 bg-teal-600 hover:bg-teal-700">
                              <Link href={`/client/reports/${p.id}`}>
                                <FileText className="w-3.5 h-3.5" />
                                <span>Lihat Hasil</span>
                              </Link>
                            </Button>
                            <Button asChild variant="outline" size="sm" className="h-8 px-2.5 text-xs gap-1 text-slate-700">
                              <Link href={`/client/reports/batch/${p.testId}`}>
                                <Eye className="w-3.5 h-3.5" />
                                <span>Buka Batch</span>
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          ) : (
            <Table containerClassName="max-h-[calc(100vh-295px)] min-h-[380px] overflow-auto">
              <TableHeader className="sticky top-0 z-20 bg-slate-50 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                <TableRow className="bg-slate-50 border-b border-slate-200">
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Nama Batch & Tanggal</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Psikogram / Tipe</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5">Battery Test</TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5 text-center whitespace-nowrap">
                    <div className="flex flex-col items-center">
                      <span>Progres Kandidat</span>
                      <span className="text-[10px] text-slate-400 font-normal lowercase tracking-normal">Total • Selesai Tes</span>
                    </div>
                  </TableHead>
                  <TableHead className="sticky top-0 z-20 bg-slate-50 font-bold text-xs uppercase text-slate-500 py-3.5 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-slate-400 text-sm">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600" />
                      Memuat daftar batch hasil asesmen…
                    </TableCell>
                  </TableRow>
                ) : filteredBatches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-slate-400 text-sm">
                      Belum ada batch ujian atau asesmen yang terdaftar untuk akun perusahaan Anda.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBatches.map((b) => (
                    <TableRow key={b.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Nama Batch & Tanggal */}
                      <TableCell className="py-3">
                        <div className="flex flex-col gap-0.5 max-w-[260px]">
                          <span className="text-xs font-bold text-slate-900 leading-snug">{b.title}</span>
                          <div className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>
                              {b.startDate ? new Date(b.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Tanpa Tanggal'}
                            </span>
                          </div>
                        </div>
                      </TableCell>

                      {/* Psikogram / Tipe */}
                      <TableCell className="py-3">
                        <div className="flex flex-wrap gap-1 max-w-[190px]">
                          {b.isSingleTest ? (
                            <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200 py-0.5 px-2">
                              Tes Mandiri (Single Test)
                            </Badge>
                          ) : b.psikograms && b.psikograms.length > 0 ? (
                            b.psikograms.map((psi, i) => (
                              <Badge key={i} variant="outline" className="text-[11px] font-semibold bg-purple-50 text-purple-700 border-purple-200 py-0.5 px-2">
                                {psi}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Standar Umum</span>
                          )}
                        </div>
                      </TableCell>

                      {/* Battery Test */}
                      <TableCell className="py-3">
                        <div className="flex flex-wrap items-center gap-1 min-w-[220px] leading-relaxed">
                          {b.sequence && b.sequence.length > 0 ? (
                            b.sequence.map((testName, i) => (
                              <span key={i} className="inline-flex items-center gap-1">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[10.5px] font-semibold border border-slate-200/90 whitespace-nowrap">
                                  {testName}
                                </span>
                                {i < b.sequence.length - 1 && (
                                  <span className="text-slate-400 text-[10px] font-bold">+</span>
                                )}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-600 break-words whitespace-normal font-mono">{b.batteryTestStr}</span>
                          )}
                        </div>
                      </TableCell>

                      {/* Progres Kandidat */}
                      <TableCell className="text-center py-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 p-1 bg-slate-50/80 rounded-lg border border-slate-200/60 shadow-2xs">
                          <span
                            className="text-xs font-bold text-slate-800 font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-200"
                            title={`Total Kandidat: ${b.totalParticipants}`}
                          >
                            {b.totalParticipants}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center text-xs font-bold font-mono px-2 py-0.5 rounded min-w-[28px] ${
                              b.completedParticipants > 0
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-400 border border-slate-200'
                            }`}
                            title={`Kandidat Selesai Tes: ${b.completedParticipants}`}
                          >
                            {b.completedParticipants}
                          </span>
                        </div>
                      </TableCell>

                      {/* Aksi */}
                      <TableCell className="text-right py-3">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button asChild size="sm" className="h-7 px-2.5 text-xs gap-1 bg-teal-600 hover:bg-teal-700">
                            <Link href={`/client/reports/batch/${b.id}`}>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat Akun</span>
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
