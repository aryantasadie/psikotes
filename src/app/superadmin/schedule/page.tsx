'use client';

import { useState, useEffect } from 'react';
import {
  Calendar,
  Pencil, 
  Search, 
  Copy, 
  Check, 
  Trash2, 
  Eye, 
  Video, 
  VideoOff, 
  Layers, 
  Loader2, 
  Building2, 
  Users, 
  FileSpreadsheet, 
  Sparkles,
  CheckCircle2,
  Clock,
  Unlock,
  ShieldAlert,
  Power,
  XCircle,
  AlertCircle,
  Award
} from 'lucide-react';
import Link from 'next/link';
import { getCertificateById, getMatchingCertificatesForSequence, parseCertificates } from '@/lib/certificates';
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface BatchAccount {
  id: number;
  userId: number;
  username: string;
  name: string;
  status: string;
  accountStatus?: string;
  password: string;
  failedAttempts?: number;
  lockedUntil?: string | null;
  isPermanentLocked?: boolean;
}

interface BatchSession {
  id: number;
  disableMedia?: boolean;
  title: string;
  startDate?: string | null;
  jobPositionName: string;
  clientId?: number | null;
  clientName: string;
  assignedTesters: string[];
  assignedTesterId?: number | null;
  assignedPsikologs?: string[];
  assignedPsikologId?: number | null;
  totalParticipants: number;
  completedParticipants: number;
  sequence?: string[];
  participants: BatchAccount[];
}

export interface BaseTestTool {
  id: string;
  label: string;
  hasSubtests?: boolean;
}

export const BASE_TEST_TOOLS: BaseTestTool[] = [
  { id: 'WPT', label: 'WPT' },
  { id: 'IST', label: 'IST', hasSubtests: true },
  { id: 'PAPI KOSTICK', label: 'PAPI KOSTICK' },
  { id: 'DISC', label: 'DISC' },
  { id: 'CFIT', label: 'CFIT', hasSubtests: true },
  { id: 'TIKI', label: 'TIKI', hasSubtests: true },
  { id: 'MSDT', label: 'MSDT' },
  { id: 'POWER', label: 'POWER' },
  { id: 'Kraepelin', label: 'Kraepelin' },
  { id: 'Wartegg', label: 'Wartegg' },
  { id: 'Tes Grafis', label: 'Tes Grafis' },
];

export const SUBTEST_CONFIG: Record<string, {
  name: string;
  badge: string;
  desc: string;
  subtests: { id: string; label: string; desc?: string }[];
}> = {
  IST: {
    name: 'IST (Intelligence Structure Test)',
    badge: 'IST Subtes',
    desc: 'Pilih modul subtes IST yang akan diujikan pada sesi ini:',
    subtests: [
      { id: 'IST 2', label: 'IST 2', desc: 'WA - Hubungan Kata' },
      { id: 'IST 3', label: 'IST 3', desc: 'AN - Analogi' },
      { id: 'IST 6', label: 'IST 6', desc: 'ZR - Deret Angka' },
      { id: 'IST 7', label: 'IST 7', desc: 'FA - Memilih Bentuk' },
    ],
  },
  CFIT: {
    name: 'CFIT (Culture Fair Intelligence Test)',
    badge: 'CFIT Subtes',
    desc: 'Pilih modul subtes CFIT yang akan diujikan pada sesi ini:',
    subtests: [
      { id: 'CFIT 1', label: 'CFIT 1', desc: 'Subtes 1 - Series' },
      { id: 'CFIT 2', label: 'CFIT 2', desc: 'Subtes 2 - Classification' },
      { id: 'CFIT 3', label: 'CFIT 3', desc: 'Subtes 3 - Matrices' },
      { id: 'CFIT 4', label: 'CFIT 4', desc: 'Subtes 4 - Conditions' },
    ],
  },
  TIKI: {
    name: 'TIKI (Tes Inteligensi Kolektif Indonesia)',
    badge: 'TIKI Subtes',
    desc: 'Pilih modul subtes TIKI yang akan diujikan pada sesi ini:',
    subtests: [
      { id: 'TIKI 1', label: 'TIKI 1', desc: 'Subtes 1 - Berhitung Angka' },
      { id: 'TIKI 2', label: 'TIKI 2', desc: 'Subtes 2 - Gabungan Bagian' },
      { id: 'TIKI 3', label: 'TIKI 3', desc: 'Subtes 3 - Hubungan Kata' },
      { id: 'TIKI 4', label: 'TIKI 4', desc: 'Subtes 4 - Eksklusi Gambar' },
      { id: 'TIKI 6', label: 'TIKI 6', desc: 'Subtes 6 - Bayangan Cermin' },
    ],
  },
};

export const AVAILABLE_TEST_TOOLS = [
  ...BASE_TEST_TOOLS.filter(t => !t.hasSubtests),
  ...Object.values(SUBTEST_CONFIG).flatMap(c => c.subtests.map(s => ({ id: s.id, label: s.label })))
];

export default function SchedulePage() {
  const [jobPositions, setJobPositions] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [testers, setTesters] = useState<any[]>([]);
  const [psikologs, setPsikologs] = useState<any[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  // Form State
  const [positionName, setPositionName] = useState('');
  const [selectedJobPositionId, setSelectedJobPositionId] = useState('');
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedTesterId, setSelectedTesterId] = useState('');
  const [selectedPsikologId, setSelectedPsikologId] = useState('');
  const [prefix, setPrefix] = useState('');
  const [count, setCount] = useState('');
  const [disableMedia, setDisableMedia] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Prefix check state
  const [prefixInfo, setPrefixInfo] = useState<any>(null);
  const [checkingPrefix, setCheckingPrefix] = useState(false);

  // Custom Test Tools Override State
  const [useCustomTools, setUseCustomTools] = useState(false);
  const [selectedCustomTools, setSelectedCustomTools] = useState<string[]>([]);
  const [activeSubtestModal, setActiveSubtestModal] = useState<string | null>(null);

  // Result State
  const [generatedAccounts, setGeneratedAccounts] = useState<any[]>([]);
  const [message, setMessage] = useState('');

  // Batches List State
  const [batches, setBatches] = useState<BatchSession[]>([]);
  const [loadingBatches, setLoadingBatches] = useState<boolean>(true);
  const [searchBatch, setSearchBatch] = useState<string>('');

  // Batch Detail Modal
  const [selectedBatchModal, setSelectedBatchModal] = useState<BatchSession | null>(null);

  // Edit Batch Modal State
  const [editingBatch, setEditingBatch] = useState<BatchSession | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editClientId, setEditClientId] = useState('');
  const [editTesterId, setEditTesterId] = useState('');
  const [editPsikologId, setEditPsikologId] = useState('');
  const [updatingBatch, setUpdatingBatch] = useState(false);

  // Edit Participant Modal State
  const [editingParticipant, setEditingParticipant] = useState<BatchAccount | null>(null);
  const [editPartName, setEditPartName] = useState('');
  const [editPartPassword, setEditPartPassword] = useState('');
  const [savingParticipant, setSavingParticipant] = useState(false);

  useEffect(() => {
    fetchOptions();
    fetchBatches();
  }, []);

  // Debounced check for existing username prefix
  useEffect(() => {
    const trimmed = prefix.trim();
    if (!trimmed) {
      setPrefixInfo(null);
      setCheckingPrefix(false);
      return;
    }

    setCheckingPrefix(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/superadmin/schedule/check-prefix?prefix=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setPrefixInfo(data);
        }
      } catch (err) {
        console.error('Failed to check prefix:', err);
      } finally {
        setCheckingPrefix(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [prefix]);

  const fetchOptions = () => {
    fetch('/api/superadmin/schedule/options')
      .then(res => res.json())
      .then(data => {
        if (data.jobPositions) setJobPositions(data.jobPositions);
        if (data.clients) setClients(data.clients);
        if (data.testers) setTesters(data.testers);
        if (data.psikologs) setPsikologs(data.psikologs);
        setLoadingOptions(false);
      })
      .catch(err => {
        console.error('Failed to load options:', err);
        setLoadingOptions(false);
      });
  };

  const fetchBatches = async () => {
    setLoadingBatches(true);
    try {
      const res = await fetch('/api/superadmin/schedule/batches');
      if (res.ok) {
        const data = await res.json();
        setBatches(data || []);
      }
    } catch (e) {
      console.error('Failed to load batches:', e);
    } finally {
      setLoadingBatches(false);
    }
  };

  const toggleCustomTool = (toolId: string) => {
    setSelectedCustomTools(prev =>
      prev.includes(toolId) ? prev.filter(t => t !== toolId) : [...prev, toolId]
    );
  };

  const selectAllSubtests = (subtestIds: string[]) => {
    setSelectedCustomTools(prev => Array.from(new Set([...prev, ...subtestIds])));
  };

  const unselectAllSubtests = (subtestIds: string[]) => {
    setSelectedCustomTools(prev => prev.filter(id => !subtestIds.includes(id)));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!positionName.trim()) {
      alert('Nama Sesi / Jabatan wajib diisi!');
      return;
    }

    if (!selectedJobPositionId && selectedCustomTools.length === 0) {
      alert('Pilih minimal Psikogram Jabatan ATAU centang minimal satu Alat Tes yang diujikan!');
      return;
    }

    const n = parseInt(count);
    if (!prefix.trim() || isNaN(n) || n < 1 || n > 200) {
      alert('Prefix dan Jumlah Akun wajib diisi dengan benar (1 s/d 200).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/superadmin/schedule/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          positionName: positionName.trim() || undefined,
          jobPositionId: selectedJobPositionId ? parseInt(selectedJobPositionId) : null,
          testId: selectedJobPositionId ? parseInt(selectedJobPositionId) : null,
          clientId: selectedClientId ? parseInt(selectedClientId) : null,
          startDate: sessionDate,
          sessionDate: sessionDate,
          testerId: selectedTesterId ? parseInt(selectedTesterId) : null,
          psikologId: selectedPsikologId ? parseInt(selectedPsikologId) : null,
          prefix: prefix.trim().toLowerCase(),
          count: n,
          disableMedia,
          customTools: (useCustomTools || !selectedJobPositionId) ? selectedCustomTools : undefined,
          customSequence: (useCustomTools || !selectedJobPositionId) ? selectedCustomTools : undefined
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setGeneratedAccounts(data.accounts || []);
        setMessage(`Berhasil membuat Sesi Ujian "${data.testTitle}" dengan ${data.accounts?.length} akun peserta!`);
        fetchBatches();
      } else {
        alert(data.error || 'Terjadi kesalahan');
      }
    } catch (err) {
      console.error(err);
      alert('Gagal menghubungkan ke server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyNewExcel = () => {
    const header = 'No\tUsername\tPassword\n';
    const rows = generatedAccounts.map((acc, i) => `${i + 1}\t${acc.username}\t${acc.password}`).join('\n');
    navigator.clipboard.writeText(header + rows);
    alert('Berhasil menyalin format tabel Excel ke clipboard!');
  };

  const handleCopyNewFormatted = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const text = generatedAccounts.map((acc) => 
      `Username: ${acc.username}\nPassword: ${acc.password}\nLink Portal: ${origin}`
    ).join('\n\n------------------------------\n\n');
    navigator.clipboard.writeText(text);
    alert('Berhasil menyalin format broadcast pesan peserta!');
  };

  const handleCopyBatchExcel = (batch: BatchSession) => {
    const header = 'No\tNama\tUsername\tPassword\tStatus\n';
    const rows = batch.participants.map((acc, i) => 
      `${i + 1}\t${acc.name}\t${acc.username}\t${acc.password}\t${acc.status}`
    ).join('\n');
    navigator.clipboard.writeText(header + rows);
    alert(`Berhasil menyalin kredensial ${batch.participants.length} akun (format Excel)!`);
  };

  const handleCopyBatchFormatted = (batch: BatchSession) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const text = batch.participants.map((acc) => 
      `Nama: ${acc.name}\nUsername: ${acc.username}\nPassword: ${acc.password}\nLink Portal: ${origin}`
    ).join('\n\n------------------------------\n\n');
    navigator.clipboard.writeText(text);
    alert(`Berhasil menyalin format pesan lengkap untuk ${batch.participants.length} peserta!`);
  };

  const handleUnlockParticipant = async (acc: BatchAccount) => {
    if (!confirm(`Buka kunci akun peserta "${acc.name}" (${acc.username})?`)) return;
    try {
      const res = await fetch('/api/superadmin/users/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: acc.userId }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'Akun peserta berhasil dibuka!');
        if (selectedBatchModal) {
          const updated = selectedBatchModal.participants.map(p =>
            p.userId === acc.userId ? { ...p, failedAttempts: 0, lockedUntil: null, isPermanentLocked: false } : p
          );
          setSelectedBatchModal({ ...selectedBatchModal, participants: updated });
        }
        fetchBatches();
      } else {
        alert(data.error || 'Gagal membuka kunci peserta');
      }
    } catch (e) {
      alert('Terjadi kesalahan koneksi.');
    }
  };

  const handleToggleParticipantStatus = async (acc: BatchAccount) => {
    const newStatus = acc.accountStatus === 'inactive' ? 'active' : 'inactive';
    const actionName = newStatus === 'active' ? 'mengaktifkan' : 'menonaktifkan';
    if (!confirm(`Yakin ingin ${actionName} akun peserta "${acc.name}" (${acc.username})?`)) return;

    try {
      const res = await fetch('/api/superadmin/schedule/participants', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId: acc.id,
          userId: acc.userId,
          status: newStatus
        })
      });
      const data = await res.json();
      if (res.ok) {
        if (selectedBatchModal) {
          const updated = selectedBatchModal.participants.map(p =>
            p.id === acc.id ? { ...p, accountStatus: newStatus } : p
          );
          setSelectedBatchModal({ ...selectedBatchModal, participants: updated });
        }
        fetchBatches();
      } else {
        alert(data.error || 'Gagal mengubah status akun peserta');
      }
    } catch (e) {
      alert('Terjadi kesalahan koneksi.');
    }
  };

  const handleOpenEditParticipant = (acc: BatchAccount) => {
    setEditingParticipant(acc);
    setEditPartName(acc.name);
    setEditPartPassword(acc.password || '');
  };

  const handleSaveEditParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingParticipant) return;
    setSavingParticipant(true);
    try {
      const res = await fetch('/api/superadmin/schedule/participants', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId: editingParticipant.id,
          userId: editingParticipant.userId,
          name: editPartName,
          password: editPartPassword
        })
      });
      const data = await res.json();
      if (res.ok) {
        if (selectedBatchModal) {
          const updated = selectedBatchModal.participants.map(p =>
            p.id === editingParticipant.id ? { ...p, name: editPartName, password: editPartPassword } : p
          );
          setSelectedBatchModal({ ...selectedBatchModal, participants: updated });
        }
        setEditingParticipant(null);
        fetchBatches();
      } else {
        alert(data.error || 'Gagal menyimpan perubahan peserta');
      }
    } catch (e) {
      alert('Terjadi kesalahan koneksi.');
    } finally {
      setSavingParticipant(false);
    }
  };

  const handleDeleteParticipant = async (acc: BatchAccount) => {
    if (!confirm(`Yakin ingin menghapus akun peserta "${acc.name}" (${acc.username})? Semua data ujiannya akan terhapus permanen.`)) return;
    try {
      const res = await fetch(`/api/superadmin/schedule/participants?id=${acc.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok) {
        if (selectedBatchModal) {
          const updated = selectedBatchModal.participants.filter(p => p.id !== acc.id);
          setSelectedBatchModal({
            ...selectedBatchModal,
            totalParticipants: Math.max(0, selectedBatchModal.totalParticipants - 1),
            participants: updated
          });
        }
        fetchBatches();
      } else {
        alert(data.error || 'Gagal menghapus peserta');
      }
    } catch (e) {
      alert('Terjadi kesalahan koneksi.');
    }
  };

  const handleOpenEdit = (batch: BatchSession) => {
    setEditingBatch(batch);
    setEditTitle(batch.title || '');
    setEditDate(batch.startDate ? new Date(batch.startDate).toISOString().split('T')[0] : '');
    setEditClientId(batch.clientId ? String(batch.clientId) : '');
    setEditTesterId(batch.assignedTesterId ? String(batch.assignedTesterId) : '');
    setEditPsikologId(batch.assignedPsikologId ? String(batch.assignedPsikologId) : '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBatch) return;
    setUpdatingBatch(true);
    try {
      const res = await fetch('/api/superadmin/schedule/batches', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingBatch.id,
          title: editTitle.trim(),
          startDate: editDate || null,
          clientId: editClientId ? parseInt(editClientId) : null,
          testerId: editTesterId ? parseInt(editTesterId) : null,
          psikologId: editPsikologId ? parseInt(editPsikologId) : null,
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert('Batch berhasil diperbarui!');
        setEditingBatch(null);
        fetchBatches();
      } else {
        alert(data.error || 'Gagal memperbarui batch');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan saat menyimpan perubahan batch.');
    } finally {
      setUpdatingBatch(false);
    }
  };

  const handleDeleteBatch = async (batch: BatchSession) => {
    if (!confirm(`Yakin ingin menghapus permanen Batch "${batch.title}" beserta seluruh ${batch.totalParticipants} akun peserta?`)) return;

    try {
      const res = await fetch(`/api/superadmin/schedule/batches?id=${batch.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'Batch berhasil dihapus');
        fetchBatches();
        if (selectedBatchModal?.id === batch.id) setSelectedBatchModal(null);
      } else {
        alert(`Gagal menghapus batch: ${data.error || 'Terjadi kesalahan'}`);
      }
    } catch (e) {
      console.error('Failed to delete batch:', e);
      alert('Gagal menghapus batch.');
    }
  };

  const filteredBatches = batches.filter(b => {
    const q = searchBatch.toLowerCase();
    return (
      (b.title || '').toLowerCase().includes(q) ||
      (b.jobPositionName || '').toLowerCase().includes(q) ||
      (b.clientName || '').toLowerCase().includes(q) ||
      (b.sequence || []).some(s => s.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Sesi & Penjadwalan Ujian
        </h2>
        <p className="text-sm text-slate-500">
          Buat sesi tes baru, tentukan modul alat tes, generate token peserta, dan kelola kredensial
        </p>
      </div>

      {/* Grid: Form & Result */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Form Generate */}
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-base font-bold text-slate-900">
              Buat Sesi & Akun Peserta
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Isi data sesi, psikogram jabatan / modul tes, tanggal, dan tester penanggung jawab
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleGenerate} className="flex flex-col gap-4">
              {/* Nama Sesi / Jabatan */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Nama Sesi / Jabatan <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="text"
                  required
                  placeholder="Contoh: Staff Admin / Tes Mandiri WPT / Batch 1"
                  value={positionName}
                  onChange={e => setPositionName(e.target.value)}
                />
              </div>

              {/* Psikogram Jabatan */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-700">
                    Psikogram Jabatan <span className="text-slate-400 font-normal">(Opsional jika tes mandiri)</span>
                  </label>
                  {selectedJobPositionId && (
                    <button
                      type="button"
                      onClick={() => setSelectedJobPositionId('')}
                      className="text-xs text-rose-500 hover:text-rose-700 font-semibold underline"
                    >
                      Batal pilih psikogram
                    </button>
                  )}
                </div>

                <select
                  value={selectedJobPositionId}
                  onChange={e => setSelectedJobPositionId(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                >
                  <option value="">— Tanpa Psikogram Jabatan (Pilih Alat Tes Mandiri) —</option>
                  {jobPositions.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>

                {!selectedJobPositionId && (
                  <p className="text-xs text-teal-600 font-medium">
                    💡 Mode Tes Mandiri aktif: Anda dapat memilih alat tes secara mandiri di bawah.
                  </p>
                )}
              </div>

              {/* Alat Tes Manual Selection */}
              <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                {selectedJobPositionId ? (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useCustomTools}
                      onChange={e => {
                        setUseCustomTools(e.target.checked);
                        if (!e.target.checked) setSelectedCustomTools([]);
                      }}
                      className="w-4 h-4 rounded accent-teal-600 cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-slate-700">Pilih alat tes manual (kustomisasi template)</span>
                  </label>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Pilih Alat Tes yang Diujikan <span className="text-rose-500">*</span>
                    </span>
                    <span className="text-xs text-slate-400">Pilih minimal 1 alat tes</span>
                  </div>
                )}

                {(useCustomTools || !selectedJobPositionId) && (
                  <div className="flex flex-col gap-2.5 pt-1">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {BASE_TEST_TOOLS.map(tool => {
                        if (tool.hasSubtests) {
                          const config = SUBTEST_CONFIG[tool.id];
                          const subtestIds = config?.subtests.map(s => s.id) || [];
                          const selectedSubtests = subtestIds.filter(id => selectedCustomTools.includes(id));
                          const isChecked = selectedSubtests.length > 0;

                          return (
                            <div
                              key={tool.id}
                              onClick={() => setActiveSubtestModal(tool.id)}
                              className={`flex items-center justify-between p-2 rounded-md border cursor-pointer transition-all text-xs select-none ${
                                isChecked
                                  ? 'bg-teal-50 border-teal-400 text-teal-900 shadow-2xs font-bold'
                                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    if (isChecked) {
                                      unselectAllSubtests(subtestIds);
                                    } else {
                                      setActiveSubtestModal(tool.id);
                                    }
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer shrink-0"
                                />
                                <span className="truncate">{tool.label}</span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 ml-1">
                                {isChecked ? (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-200/80 text-teal-900 font-bold">
                                    {selectedSubtests.length === subtestIds.length ? 'Full' : `${selectedSubtests.length} Subtes`} ▾
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-normal">
                                    Full / Satuan ▾
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        }

                        // Standar Tool tanpa subtes
                        const isChecked = selectedCustomTools.includes(tool.id);
                        return (
                          <label
                            key={tool.id}
                            className={`flex items-center gap-2 cursor-pointer p-2 rounded-md border transition-all text-xs select-none ${
                              isChecked
                                ? 'bg-teal-50 border-teal-400 text-teal-900 shadow-2xs font-bold'
                                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 font-semibold'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleCustomTool(tool.id)}
                              className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer shrink-0"
                            />
                            <span className="truncate">{tool.label}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {selectedCustomTools.length > 0 ? (
                        <p className="text-xs text-teal-700 font-semibold">
                          ✓ {selectedCustomTools.length} alat tes terpilih: <span className="font-mono text-[11px]">{selectedCustomTools.join(', ')}</span>
                        </p>
                      ) : (
                        <p className="text-xs text-rose-500 font-medium">
                          ⚠️ Belum ada alat tes yang dipilih. Silakan centang minimal 1 alat tes.
                        </p>
                      )}

                      {selectedCustomTools.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedCustomTools([])}
                          className="text-xs font-semibold text-rose-600 hover:text-rose-800 hover:underline"
                        >
                          Kosongkan Pilihan
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Indikator Auto-Link Sertifikat */}
                {(() => {
                  const selectedJob = jobPositions.find((j) => String(j.id) === String(selectedJobPositionId));
                  const jobCertIds = parseCertificates(selectedJob?.certificates);
                  const matchedFromTools = getMatchingCertificatesForSequence(selectedCustomTools).map((c) => c.id);
                  const allCertIds = Array.from(new Set([...jobCertIds, ...matchedFromTools]));
                  if (allCertIds.length === 0) return null;
                  return (
                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Award className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div className="text-xs text-emerald-900">
                          <span className="font-bold">Terhubung ke Sertifikat: </span>
                          {allCertIds.map((cid) => getCertificateById(cid)?.name || cid).join(', ')}
                        </div>
                      </div>
                      <Link
                        href="/superadmin/certificates"
                        className="text-[11px] font-semibold text-emerald-800 hover:underline shrink-0"
                      >
                        Lihat Template →
                      </Link>
                    </div>
                  );
                })()}
              </div>

              {/* Klien & Tanggal */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">Klien Perusahaan</label>
                  <select
                    value={selectedClientId}
                    onChange={e => setSelectedClientId(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">— Umum / Internal —</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.username})</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Tanggal Ujian <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={sessionDate}
                    onChange={e => setSessionDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Penanggung Jawab: Tester & Psikolog */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">Tester Penanggung Jawab</label>
                  <select
                    value={selectedTesterId}
                    onChange={e => setSelectedTesterId(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">— Tanpa Penugasan Spesifik —</option>
                    {testers.map(t => (
                      <option key={t.id} value={t.id}>{t.name} (Tester)</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">Psikolog Penanggung Jawab</label>
                  <select
                    value={selectedPsikologId}
                    onChange={e => setSelectedPsikologId(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">— Tanpa Penugasan Spesifik —</option>
                    {psikologs.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (Psikolog)</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Prefix & Jumlah */}
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Prefix Username <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      type="text"
                      placeholder="Contoh: mandiri"
                      value={prefix}
                      onChange={e => setPrefix(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase())}
                      required
                    />
                    <span className="text-xs text-slate-400">
                      Format:{' '}
                      {prefix ? (
                        prefixInfo?.exists ? (
                          <span className="text-emerald-700 font-semibold">
                            Lanjutan: {prefixInfo.nextUsername}
                          </span>
                        ) : (
                          `${prefix}_001`
                        )
                      ) : (
                        'mandiri_001'
                      )}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Jumlah Akun <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="200"
                      placeholder="Max 200"
                      value={count}
                      onChange={e => setCount(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Status Checking Prefix */}
                {checkingPrefix && prefix.trim() && (
                  <div className="px-2 py-1 text-xs text-slate-500 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                    <span>Mengecek ketersediaan prefix...</span>
                  </div>
                )}

                {/* Notifikasi jika prefix sudah pernah dipakai */}
                {prefixInfo?.exists && (
                  <div className="p-3 bg-amber-50 border border-amber-200/90 rounded-xl text-xs text-amber-900 flex flex-col gap-1.5 shadow-2xs">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Prefix "{prefixInfo.prefix}" sudah pernah digunakan sebelumnya</span>
                    </div>
                    <div className="text-[11.5px] text-amber-900/90 leading-relaxed space-y-1 pl-5">
                      <p>
                        Digunakan pada batch:{' '}
                        <strong className="text-amber-950 font-bold">
                          {prefixInfo.batches.length > 0
                            ? prefixInfo.batches.map((b: any) => `${b.title} (${b.formattedDate})`).join(', ')
                            : 'Batch Sebelumnya'}
                        </strong>
                      </p>
                      <p>
                        Akun terakhir yang terdaftar:{' '}
                        <code className="bg-amber-100/90 px-1.5 py-0.5 rounded font-mono font-bold text-amber-950 border border-amber-300/60">
                          {prefixInfo.lastUsername}
                        </code>
                      </p>
                      <p className="text-emerald-800 font-medium pt-0.5">
                        ✓ Nomor akun baru akan <strong>otomatis dilanjutkan</strong> mulai dari:{' '}
                        <code className="bg-emerald-100 text-emerald-950 px-1.5 py-0.5 rounded font-mono font-bold border border-emerald-300">
                          {prefixInfo.nextUsername}
                        </code>
                        {count && parseInt(count) > 0 ? (
                          <span>
                            {' '}s/d{' '}
                            <code className="bg-emerald-100 text-emerald-950 px-1.5 py-0.5 rounded font-mono font-bold border border-emerald-300">
                              {prefixInfo.prefix}_{(prefixInfo.nextNumber + parseInt(count) - 1).toString().padStart(3, '0')}
                            </code>
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Proctoring Toggle */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-1.5">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={disableMedia}
                    onChange={e => setDisableMedia(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded accent-teal-600 cursor-pointer"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-slate-800">
                      Matikan Kamera & Share Screen (Mode Ringan untuk 50+ Peserta)
                    </span>
                    <span className="text-xs text-slate-500 leading-normal">
                      Default: Kamera & Layar aktif. Centang opsi ini jika sesi ujian memiliki banyak peserta agar server ringan dan hemat bandwidth.
                    </span>
                  </div>
                </label>
                {disableMedia && (
                  <Badge variant="outline" className="w-fit bg-amber-50 text-amber-800 border-amber-200 gap-1 text-xs">
                    <VideoOff className="w-3.5 h-3.5" />
                    <span>Mode Ringan Aktif: Peserta tidak diminta webcam/rekam layar</span>
                  </Badge>
                )}
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full gap-2 mt-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{submitting ? 'Memproses Sesi…' : 'Generate Akun Peserta'}</span>
              </Button>

              {message && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold text-center">
                  {message}
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Right Column: Hasil Generate */}
        <Card className="flex flex-col">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <CardTitle className="text-base font-bold text-slate-900">
                  Hasil Generate Akun Baru
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Password acak unik langsung siap disalin & didistribusikan
                </CardDescription>
              </div>

              {generatedAccounts.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    onClick={handleCopyNewFormatted}
                    className="h-8 px-2.5 text-xs gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Format Pesan</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyNewExcel}
                    className="h-8 px-2.5 text-xs gap-1"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Salin Excel</span>
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-0 flex flex-col justify-center">
            {generatedAccounts.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs">
                Belum ada akun baru yang dibuat pada formulir di sebelah kiri.
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="w-12 text-xs font-bold uppercase text-slate-500">No</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Username</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Password Acak</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {generatedAccounts.map((acc, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-xs text-slate-400 font-medium">{idx + 1}</TableCell>
                        <TableCell className="text-xs font-bold text-slate-900">{acc.username}</TableCell>
                        <TableCell>
                          <code className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/60">
                            {acc.password}
                          </code>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Table: Batches List */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-bold text-slate-900">
                Daftar Batch Sesi Ujian & Akun Peserta
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Seluruh batch aktif, kredensial peserta, dan monitoring kelengkapan ujian
              </CardDescription>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Cari batch, jabatan, klien…"
                value={searchBatch}
                onChange={e => setSearchBatch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="font-bold text-xs uppercase text-slate-500">Nama Batch & Tanggal</TableHead>
                <TableHead className="font-bold text-xs uppercase text-slate-500">Psikogram</TableHead>
                <TableHead className="font-bold text-xs uppercase text-slate-500">Battery Test</TableHead>
                <TableHead className="font-bold text-xs uppercase text-slate-500">Klien Perusahaan</TableHead>
                <TableHead className="font-bold text-xs uppercase text-slate-500">Tim PJ</TableHead>
                <TableHead className="font-bold text-xs uppercase text-slate-500">Jumlah Akun</TableHead>
                <TableHead className="font-bold text-xs uppercase text-slate-500 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingBatches ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-slate-400 text-sm">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600" />
                    Memuat daftar batch…
                  </TableCell>
                </TableRow>
              ) : filteredBatches.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-slate-400 text-sm">
                    Belum ada Batch Penjadwalan yang dibuat.
                  </TableCell>
                </TableRow>
              ) : (
                filteredBatches.map(batch => (
                  <TableRow key={batch.id} className="hover:bg-slate-50/70 transition-colors">
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-bold text-slate-900">{batch.title}</span>
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {batch.startDate ? new Date(batch.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Tanpa Tanggal'}
                          </span>
                        </div>
                        {batch.disableMedia ? (
                          <Badge variant="outline" className="w-fit text-xs bg-amber-50 text-amber-800 border-amber-200 gap-1 font-semibold">
                            <VideoOff className="w-3 h-3" />
                            <span>Mode Ringan</span>
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="w-fit text-xs bg-slate-100 text-slate-600 border-slate-200 gap-1">
                            <Video className="w-3 h-3" />
                            <span>Cam & Layar</span>
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    {/* Psikogram Jabatan */}
                    <TableCell className="py-3">
                      <div className="flex flex-wrap gap-1 max-w-[170px]">
                        {batch.jobPositionName && batch.jobPositionName !== '-' && batch.jobPositionName !== 'Standar Umum' ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-purple-50 text-purple-700 border-purple-200 py-0.5 px-2">
                            {batch.jobPositionName}
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Standar Umum</span>
                        )}
                      </div>
                    </TableCell>

                    {/* Battery Test */}
                    <TableCell className="py-3">
                      <div className="flex flex-wrap items-center gap-1 min-w-[200px] max-w-[320px] leading-relaxed">
                        {batch.sequence && batch.sequence.length > 0 ? (
                          batch.sequence.map((testName, i) => (
                            <span key={i} className="inline-flex items-center gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[10.5px] font-semibold border border-slate-200/90 whitespace-nowrap">
                                {testName}
                              </span>
                              {i < (batch.sequence?.length || 0) - 1 && (
                                <span className="text-slate-400 text-[10px] font-bold">+</span>
                              )}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400 italic">Standar</span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{batch.clientName}</span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {batch.assignedTesters && batch.assignedTesters.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-semibold text-slate-400">Tester:</span>
                            {batch.assignedTesters.map((t, i) => (
                              <Badge key={i} variant="outline" className="text-[11px] bg-teal-50 text-teal-700 border-teal-200">
                                {t}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {batch.assignedPsikologs && batch.assignedPsikologs.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-semibold text-slate-400">Psikolog:</span>
                            {batch.assignedPsikologs.map((p, i) => (
                              <Badge key={i} variant="outline" className="text-[11px] bg-indigo-50 text-indigo-700 border-indigo-200">
                                {p}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {(!batch.assignedTesters || batch.assignedTesters.length === 0) && (!batch.assignedPsikologs || batch.assignedPsikologs.length === 0) && (
                          <span className="text-xs text-slate-400 italic">Umum</span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-bold text-slate-900">{batch.totalParticipants} Akun</span>
                        <span className="text-xs text-slate-500">{batch.completedParticipants}/{batch.totalParticipants} Selesai</span>
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(batch)}
                          className="h-8 px-2.5 text-xs gap-1 border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit Batch & Penugasan Tester"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-600" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => setSelectedBatchModal(batch)}
                          className="h-8 px-2.5 text-xs gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detail Akun</span>
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteBatch(batch)}
                          className="h-8 px-2 text-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal Detail Akun & Password */}
      <Dialog open={!!selectedBatchModal} onOpenChange={(open) => !open && setSelectedBatchModal(null)}>
        {selectedBatchModal && (
          <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0">
            <DialogHeader className="p-5 border-b border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <DialogTitle className="text-base font-bold text-slate-900">
                    {selectedBatchModal.title}
                  </DialogTitle>
                  <p className="text-xs text-slate-500">
                    Posisi: {selectedBatchModal.jobPositionName} · Klien: {selectedBatchModal.clientName} · Total: {selectedBatchModal.totalParticipants} Akun
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleCopyBatchFormatted(selectedBatchModal)}
                    className="h-8 px-2.5 text-xs gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Format Pesan</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyBatchExcel(selectedBatchModal)}
                    className="h-8 px-2.5 text-xs gap-1"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </Button>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="w-12 text-xs font-bold uppercase text-slate-500">No</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Nama Peserta</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Username</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Password</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Status Ujian</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500">Status Akun</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-slate-500 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedBatchModal.participants.map((acc, idx) => (
                      <TableRow key={acc.id}>
                        <TableCell className="text-xs text-slate-400 font-medium">{idx + 1}</TableCell>
                        <TableCell className="text-xs font-semibold text-slate-900">{acc.name}</TableCell>
                        <TableCell className="text-xs font-bold text-slate-900">{acc.username}</TableCell>
                        <TableCell>
                          <code className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/60">
                            {acc.password}
                          </code>
                        </TableCell>
                        <TableCell>
                          {acc.status === 'completed' ? (
                            <Badge variant="success" className="text-xs gap-1 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Selesai</span>
                            </Badge>
                          ) : acc.status === 'in_progress' ? (
                            <Badge variant="warning" className="text-xs gap-1 bg-amber-50 text-amber-700 border-amber-200 font-semibold">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Sedang Tes</span>
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs gap-1 font-semibold text-slate-600 bg-slate-100">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>Belum</span>
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {acc.isPermanentLocked ? (
                            <Badge variant="destructive" className="gap-1 font-semibold text-xs bg-rose-50 text-rose-700 border-rose-200">
                              <ShieldAlert className="w-3 h-3 text-rose-600" />
                              <span>Terkunci</span>
                            </Badge>
                          ) : (acc.lockedUntil && new Date(acc.lockedUntil) > new Date()) ? (
                            <Badge variant="warning" className="gap-1 font-semibold text-xs bg-amber-50 text-amber-700 border-amber-200">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Terkunci (1.5m)</span>
                            </Badge>
                          ) : acc.accountStatus === 'inactive' ? (
                            <Badge variant="secondary" className="gap-1 font-semibold text-xs text-slate-600 bg-slate-100 border border-slate-200">
                              <XCircle className="w-3 h-3 text-slate-500" />
                              <span>Nonaktif</span>
                            </Badge>
                          ) : (
                            <Badge variant="success" className="gap-1 font-semibold text-xs">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Aktif</span>
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {(acc.isPermanentLocked || (acc.lockedUntil && new Date(acc.lockedUntil) > new Date())) && (
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => handleUnlockParticipant(acc)}
                                className="h-8 px-2.5 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
                                title="Buka Kunci Akun Peserta"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Buka Kunci</span>
                              </Button>
                            )}

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenEditParticipant(acc)}
                              className="h-8 px-2.5 text-xs gap-1 text-slate-700"
                              title="Edit Nama / Password"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleParticipantStatus(acc)}
                              className={`h-8 px-2.5 text-xs gap-1 ${
                                acc.accountStatus !== 'inactive'
                                  ? 'text-amber-600 hover:text-amber-700 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                              }`}
                              title={acc.accountStatus !== 'inactive' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{acc.accountStatus !== 'inactive' ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </Button>

                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDeleteParticipant(acc)}
                              className="h-8 px-2 text-xs bg-rose-600 hover:bg-rose-700 text-white"
                              title="Hapus Peserta"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Modal Edit Peserta Individual */}
      <Dialog open={!!editingParticipant} onOpenChange={(open) => !open && setEditingParticipant(null)}>
        {editingParticipant && (
          <DialogContent className="max-w-sm p-6">
            <DialogHeader className="pb-3 border-b border-slate-100">
              <DialogTitle className="text-base font-bold text-slate-900">
                Edit Akun Peserta
              </DialogTitle>
              <CardDescription className="text-xs text-slate-500">
                Ubah nama peserta atau atur ulang kata sandi login.
              </CardDescription>
            </DialogHeader>

            <form onSubmit={handleSaveEditParticipant} className="flex flex-col gap-4 pt-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Nama Lengkap Peserta <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="text"
                  value={editPartName}
                  onChange={e => setEditPartName(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">Username / ID Akun</label>
                <Input
                  type="text"
                  value={editingParticipant.username}
                  disabled
                  className="text-xs bg-slate-100 font-mono text-slate-500"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Kata Sandi / Password <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="text"
                  value={editPartPassword}
                  onChange={e => setEditPartPassword(e.target.value)}
                  required
                  className="text-xs font-mono font-bold text-teal-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingParticipant(null)}
                  disabled={savingParticipant}
                  className="text-xs"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingParticipant || !editPartName.trim() || !editPartPassword.trim()}
                  className="text-xs gap-1.5 bg-teal-600 hover:bg-teal-700"
                >
                  {savingParticipant ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan…</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
      {/* Modal Edit Batch Sesi & Tester */}
      <Dialog open={!!editingBatch} onOpenChange={(open) => !open && setEditingBatch(null)}>
        {editingBatch && (
          <DialogContent className="max-w-md p-6">
            <DialogHeader className="pb-3 border-b border-slate-100">
              <DialogTitle className="text-base font-bold text-slate-900">
                Edit Batch & Penugasan Tester
              </DialogTitle>
              <CardDescription className="text-xs text-slate-500">
                Ubah judul batch, tanggal ujian, mitra perusahaan, atau ganti Tester PJ.
              </CardDescription>
            </DialogHeader>

            <form onSubmit={handleSaveEdit} className="flex flex-col gap-4 pt-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Nama / Judul Batch <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="text"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  placeholder="Contoh: Tes Mandiri (DISC) - PT ABC"
                  required
                  className="text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Tanggal Ujian
                </label>
                <Input
                  type="date"
                  value={editDate}
                  onChange={e => setEditDate(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">Klien / Perusahaan</label>
                <select
                  value={editClientId}
                  onChange={e => setEditClientId(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                >
                  <option value="">— Umum / Internal —</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.username})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">Tester Penanggung Jawab (PJ)</label>
                  <select
                    value={editTesterId}
                    onChange={e => setEditTesterId(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">— Tanpa Penugasan Spesifik (Umum) —</option>
                    {testers.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} (Tester)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">Psikolog Penanggung Jawab (PJ)</label>
                  <select
                    value={editPsikologId}
                    onChange={e => setEditPsikologId(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-sm font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">— Tanpa Penugasan Spesifik (Umum) —</option>
                    {psikologs.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Psikolog)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingBatch(null)}
                  disabled={updatingBatch}
                  className="text-xs"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={updatingBatch || !editTitle.trim()}
                  className="text-xs gap-1.5 bg-teal-600 hover:bg-teal-700"
                >
                  {updatingBatch ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan…</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Modal Pemilihan Subtes (IST, CFIT, TIKI) */}
      <Dialog open={!!activeSubtestModal} onOpenChange={(open) => !open && setActiveSubtestModal(null)}>
        {activeSubtestModal && SUBTEST_CONFIG[activeSubtestModal] && (
          <DialogContent className="max-w-md p-6">
            <DialogHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between pr-6">
                <DialogTitle className="text-base font-bold text-slate-900">
                  Pilih Subtes {activeSubtestModal}
                </DialogTitle>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                  {SUBTEST_CONFIG[activeSubtestModal].subtests.filter(s => selectedCustomTools.includes(s.id)).length} Terpilih
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {SUBTEST_CONFIG[activeSubtestModal].desc}
              </p>
            </DialogHeader>

            <div className="py-3 space-y-3">
              {/* Pilihan Cepat Mode Full vs Satuan */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  Mode Cepat — Paket Full
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeSubtestModal === 'TIKI' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const others = selectedCustomTools.filter(t => !SUBTEST_CONFIG.TIKI.subtests.some(s => s.id === t));
                          setSelectedCustomTools([...others, 'TIKI 1', 'TIKI 2', 'TIKI 3', 'TIKI 4']);
                        }}
                        className="flex-1 min-w-[160px] text-left p-2.5 rounded-lg border border-teal-300 bg-teal-50/70 hover:bg-teal-100/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-teal-900">Full IQ TIKI-T (1–4)</span>
                          <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold bg-teal-600 text-white px-1.5 py-0.5 rounded-full">
                            <Award className="w-2.5 h-2.5" /> Sertifikat
                          </span>
                        </div>
                        <p className="text-[10px] text-teal-700 mt-0.5">TIKI 1, 2, 3, 4 — otomatis terhubung ke Sertifikat IQ TIKI-T</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectAllSubtests(SUBTEST_CONFIG.TIKI.subtests.map(s => s.id))}
                        className="flex-1 min-w-[140px] text-left p-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-bold text-slate-800">Full Semua (1,2,3,4,6)</div>
                        <p className="text-[10px] text-slate-500 mt-0.5">Seluruh 5 subtes TIKI + Sertifikat IQ</p>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectAllSubtests(SUBTEST_CONFIG[activeSubtestModal].subtests.map(s => s.id))}
                      className="w-full text-left p-2.5 rounded-lg border border-teal-300 bg-teal-50/70 hover:bg-teal-100/70 transition-colors cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-teal-900">
                          Full Paket {activeSubtestModal} ({SUBTEST_CONFIG[activeSubtestModal].subtests.length} Subtes)
                        </div>
                        <p className="text-[10px] text-teal-700 mt-0.5">
                          Pilih semua subtes {activeSubtestModal} sekaligus
                        </p>
                      </div>
                      <span className="text-[10px] font-bold text-teal-800 bg-teal-200/70 px-2 py-0.5 rounded-full">
                        Pilih Full
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Atau Pilih Satuan (Subtes Tertentu)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SUBTEST_CONFIG[activeSubtestModal].subtests.map((subtest) => {
                  const isChecked = selectedCustomTools.includes(subtest.id);
                  return (
                    <label
                      key={subtest.id}
                      className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-all text-xs select-none ${
                        isChecked
                          ? 'bg-teal-50 border-teal-400 text-teal-900 font-bold shadow-2xs'
                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 font-medium'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleCustomTool(subtest.id)}
                        className="w-4 h-4 rounded accent-teal-600 cursor-pointer shrink-0"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="truncate">{subtest.label}</span>
                        {subtest.desc && (
                          <span className="text-[10px] text-slate-400 font-normal truncate">{subtest.desc}</span>
                        )}
                      </div>
                    </label>
                  );
                })}
                </div>
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between sm:justify-between w-full">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => selectAllSubtests(SUBTEST_CONFIG[activeSubtestModal].subtests.map(s => s.id))}
                  className="text-xs h-8"
                >
                  Pilih Semua
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => unselectAllSubtests(SUBTEST_CONFIG[activeSubtestModal].subtests.map(s => s.id))}
                  className="text-xs h-8 text-slate-500 hover:text-rose-600"
                >
                  Kosongkan
                </Button>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={() => setActiveSubtestModal(null)}
                className="text-xs h-8 bg-teal-600 hover:bg-teal-700 text-white px-4 font-semibold"
              >
                Selesai
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
