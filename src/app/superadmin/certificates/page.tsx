'use client';

import React, { useState } from 'react';
import { Award, Eye, Layers, Printer, X, CheckCircle2, FileBadge } from 'lucide-react';
import { CERTIFICATE_CATALOG, CertificateTemplate } from '@/lib/certificates';
import TikiCertificateDocument from '@/components/TikiCertificateDocument';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function SuperadminCertificatesPage() {
  const [selectedCert, setSelectedCert] = useState<CertificateTemplate | null>(null);
  const [previewSample, setPreviewSample] = useState<boolean>(false);

  const handlePrintPreview = () => {
    const el = document.getElementById('cert-preview-printable');
    if (!el) return;
    const printWin = window.open('', '_blank', 'width=1120,height=800');
    if (!printWin) return;
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${selectedCert?.name || 'Sertifikat HR Publik'}</title>
          <style>
            @page { size: A4 landscape; margin: 0; }
            html, body { margin: 0; padding: 0; background: #FFFFFF; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { display: flex; align-items: center; justify-content: center; width: 297mm; height: 210mm; overflow: hidden; }
            .cert-wrapper { transform-origin: center center; width: 1050px; height: 742px; transform: scale(1.069); }
          </style>
        </head>
        <body>
          <div class="cert-wrapper">${el.outerHTML}</div>
          <script>
            window.onload = function() {
              setTimeout(function() { window.print(); window.close(); }, 350);
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center shrink-0">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Bank Sertifikat & Template Resmi</h1>
            <p className="text-sm text-slate-500 mt-1">
              Katalog template sertifikat resmi HR Publik. Sertifikat dapat dihubungkan ke <strong>Psikogram Jabatan</strong> maupun langsung otomatis aktif saat pemilihan alat tes di <strong>Penjadwalan & Sesi</strong>.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline" className="bg-teal-50 text-teal-800 border-teal-200 px-3 py-1 text-xs font-semibold">
            {CERTIFICATE_CATALOG.length} Template Aktif
          </Badge>
        </div>
      </div>

      {/* Certificate Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {CERTIFICATE_CATALOG.map((cert) => (
          <div
            key={cert.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col hover:border-teal-300 transition-colors"
          >
            {/* Mini Visual Preview Header */}
            <div className="bg-slate-900/5 border-b border-slate-200 p-4 flex items-center justify-center overflow-hidden">
              <div
                style={{
                  width: '440px',
                  height: '311px',
                  overflow: 'hidden',
                  borderRadius: '8px',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
                  border: '1px solid #E2E8F0',
                  background: '#FFFFFF',
                  position: 'relative',
                }}
              >
                <div style={{ transform: 'scale(0.419)', transformOrigin: 'top left', pointerEvents: 'none' }}>
                  <TikiCertificateDocument isPreview={true} id={`thumb-${cert.id}`} />
                </div>
              </div>
            </div>

            {/* Card Body */}
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-900 text-white">
                      <FileBadge className="h-3.5 w-3.5" />
                      {cert.code}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      Format: {cert.numberPrefix}-YYYY/MM/XXXX
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="h-3 w-3" /> Aktif
                  </span>
                </div>

                <h2 className="text-lg font-bold text-slate-900">{cert.name}</h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{cert.description}</p>

                {/* Required Modules */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    <Layers className="h-3.5 w-3.5 text-teal-600" />
                    Alat Tes Syarat (Auto-Link)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cert.requiredModules.map((mod) => (
                      <span
                        key={mod}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-200"
                      >
                        {mod}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setPreviewSample(false);
                    setSelectedCert(cert);
                  }}
                  className="gap-2 border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="h-4 w-4" />
                  Buka Template
                </Button>
                <Button
                  onClick={() => {
                    setPreviewSample(true);
                    setSelectedCert(cert);
                  }}
                  className="gap-2 bg-teal-600 hover:bg-teal-700 text-white"
                >
                  <Award className="h-4 w-4" />
                  Preview Contoh Terisi
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Full Preview Modal */}
      {selectedCert && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedCert(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[1120px] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900">{selectedCert.name}</h3>
                <p className="text-xs text-slate-500">
                  Mode: {previewSample ? 'Contoh Data Peserta Terisi' : 'Template Kosong Resmi'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewSample(false)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      !previewSample ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Template Kosong
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSample(true)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      previewSample ? 'bg-teal-600 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Contoh Terisi
                  </button>
                </div>

                <Button
                  size="sm"
                  onClick={handlePrintPreview}
                  className="gap-1.5 bg-slate-900 hover:bg-slate-800 text-white"
                >
                  <Printer className="h-4 w-4" />
                  Cetak / PDF
                </Button>

                <button
                  type="button"
                  onClick={() => setSelectedCert(null)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Canvas */}
            <div className="p-6 bg-slate-100 overflow-x-auto flex justify-center">
              <div className="shadow-xl border border-slate-300 bg-white shrink-0">
                <TikiCertificateDocument
                  id="cert-preview-printable"
                  isPreview={!previewSample}
                  participantName={previewSample ? 'Budi Santoso, S.Psi' : ''}
                  certificateNumber={previewSample ? 'HRP-IQ-2026/12/0001' : 'HRP-IQ-2026/____/____'}
                  testDate={previewSample ? '08 Desember 2026' : '22 Januari 2026'}
                  issueDate={previewSample ? '08 Desember 2026' : '22 Januari 2026'}
                  iqScore={previewSample ? 108 : null}
                  categoryLabel={previewSample ? 'Sedang (+)' : null}
                  abilities={
                    previewSample
                      ? {
                          berhitung: 'Sedang',
                          visual: 'Kurang',
                          bahasa: 'Sedang',
                          logika: 'Baik Sekali',
                        }
                      : {}
                  }
                  psychologistName={previewSample ? 'Dra. Ratna Dewi, M.Psi., Psikolog' : null}
                  psychologistSipp={previewSample ? '2026-0014-PSI' : null}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
