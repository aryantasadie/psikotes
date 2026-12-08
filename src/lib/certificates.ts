// Metadata-driven certificate catalog & helpers (Superadmin only)

export interface CertificateTemplate {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  requiredModules: string[];
  numberPrefix: string;
  orientation: 'landscape' | 'portrait';
}

export const CERTIFICATE_CATALOG: CertificateTemplate[] = [
  {
    id: 'TIKI_IQ',
    code: 'TIKI-T',
    name: 'Sertifikat Hasil Tes Kecerdasan (IQ TIKI-T)',
    shortName: 'Sertifikat IQ TIKI-T',
    description:
      'Sertifikat resmi hasil pengukuran Tes Inteligensi TIKI Tinggi (Subtes 1–4) berisi Skor IQ, Kategori, serta profil klasifikasi Kemampuan Berhitung, Visual, Bahasa, dan Logika.',
    requiredModules: ['TIKI 1', 'TIKI 2', 'TIKI 3', 'TIKI 4'],
    numberPrefix: 'HRP-IQ',
    orientation: 'landscape',
  },
];

export function getCertificateById(id: string): CertificateTemplate | undefined {
  return CERTIFICATE_CATALOG.find((c) => c.id === id);
}

export function parseCertificates(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)));
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return Array.from(new Set(parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)));
    }
  } catch {
    // ignore malformed json
  }
  return [];
}

export function normalizeModuleName(mod: string): string {
  return String(mod || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

export function getMatchingCertificatesForSequence(sequence: string[]): CertificateTemplate[] {
  const normSet = new Set((sequence || []).map(normalizeModuleName));
  return CERTIFICATE_CATALOG.filter((cert) =>
    cert.requiredModules.every((req) => normSet.has(normalizeModuleName(req)))
  );
}

export function formatCertificateNumber(
  prefix: string,
  participantId?: number | null,
  dateInput?: string | Date | null
): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  const validDate = !isNaN(d.getTime()) ? d : new Date();
  const year = validDate.getFullYear();
  const month = String(validDate.getMonth() + 1).padStart(2, '0');
  const seq = participantId ? String(participantId).padStart(4, '0') : '____';
  return `${prefix}-${year}/${month}/${seq}`;
}
