'use client';

import React from 'react';

export interface TikiCertificateProps {
  participantName?: string;
  certificateNumber?: string;
  testDate?: string;
  issueDate?: string;
  iqScore?: number | string | null;
  categoryLabel?: string | null; // e.g. "Sedang (+)" or "S+"
  abilities?: {
    berhitung?: string | null; // TIKI 1 classification
    visual?: string | null;    // TIKI 2 classification
    bahasa?: string | null;    // TIKI 3 classification
    logika?: string | null;    // TIKI 4 classification
  };
  psychologistName?: string | null;
  psychologistSipp?: string | null;
  signatureUrl?: string | null;
  photoUrl?: string | null;
  isPreview?: boolean;
  id?: string;
}

export default function TikiCertificateDocument({
  participantName = '',
  certificateNumber = 'HRP-IQ-2026/____/____',
  testDate = '22 Januari 2026',
  issueDate = '22 Januari 2026',
  iqScore = null,
  categoryLabel = null,
  abilities = {},
  psychologistName = null,
  psychologistSipp = null,
  signatureUrl = null,
  photoUrl = null,
  isPreview = false,
  id = 'tiki-certificate-printable',
}: TikiCertificateProps) {
  const displayName = participantName?.trim() || (isPreview ? '' : '-');
  const displayIq = iqScore !== null && iqScore !== undefined && String(iqScore).trim() !== '' ? String(iqScore) : '';
  const displayCategory = categoryLabel?.trim() || '';

  const abilityCards = [
    {
      title: 'Kemampuan Berhitung',
      desc: 'Seberapa cepat dan teliti mengolah angka.',
      result: abilities.berhitung || '',
    },
    {
      title: 'Kemampuan Visual',
      desc: 'Menyusun potongan menjadi bentuk yang utuh.',
      result: abilities.visual || '',
    },
    {
      title: 'Kemampuan Bahasa',
      desc: 'Memahami arti kata dan hubungan antarkata.',
      result: abilities.bahasa || '',
    },
    {
      title: 'Kemampuan Logika',
      desc: 'Menemukan pola dari gambar.',
      result: abilities.logika || '',
    },
  ];

  const psychologistSubtext =
    psychologistName || psychologistSipp
      ? [psychologistName, psychologistSipp ? `SIPP: ${psychologistSipp}` : null].filter(Boolean).join(' • ')
      : 'Nama & No. Izin Praktik';

  return (
    <div
      id={id}
      style={{
        width: '1050px',
        height: '742px',
        display: 'flex',
        background: '#FFFFFF',
        fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
        color: '#111111',
        boxSizing: 'border-box',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* LEFT DARK SIDEBAR */}
      <div
        style={{
          width: '268px',
          flexShrink: 0,
          background: '#111111',
          color: '#FFFFFF',
          borderRight: '6px solid #D92323',
          padding: '30px 28px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          {/* Logo Box */}
          <div
            style={{
              background: '#FFFFFF',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '48px',
            }}
          >
            <img
              src="/logo.png"
              alt="HR Publik"
              style={{
                width: '100%',
                maxHeight: '148px',
                objectFit: 'contain',
                display: 'block',
              }}
            />
          </div>

          {/* Metadata Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingLeft: '6px' }}>
            <div>
              <div style={{ fontSize: '12px', color: '#E11D2E', fontWeight: 600, marginBottom: '4px' }}>
                Nomor Sertifikat
              </div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '0.02em' }}>
                {certificateNumber}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '12px', color: '#E11D2E', fontWeight: 600, marginBottom: '4px' }}>
                Tanggal Tes
              </div>
              <div style={{ fontSize: '15px', fontWeight: 600, color: '#FFFFFF' }}>
                {testDate}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '12px', color: '#E11D2E', fontWeight: 600, marginBottom: '4px' }}>
                Tanggal Terbit
              </div>
              <div style={{ fontSize: '15px', fontWeight: 600, color: '#FFFFFF' }}>
                {issueDate}
              </div>
            </div>
          </div>
        </div>

        {/* Photo Box (replaces QR box per user request) */}
        <div style={{ paddingLeft: '6px', marginTop: '24px' }}>
          <div
            style={{
              width: '122px',
              height: '148px',
              background: '#FFFFFF',
              border: '2px solid #E5E7EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              marginBottom: '10px',
            }}
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Foto Peserta"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <span style={{ fontSize: '12px', color: '#9CA3AF', fontWeight: 500, textAlign: 'center', padding: '8px' }}>
                Foto 3×4
              </span>
            )}
          </div>
          <div style={{ fontSize: '12px', color: '#D1D5DB', fontWeight: 400 }}>
            Pas Foto Peserta
          </div>
        </div>
      </div>

      {/* RIGHT MAIN CONTENT */}
      <div
        style={{
          flex: 1,
          padding: '50px 54px 40px 50px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
          background: '#FFFFFF',
        }}
      >
        <div>
          {/* Title */}
          <h1
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '36px',
              fontWeight: 700,
              color: '#111111',
              margin: '0 0 14px 0',
              letterSpacing: '-0.01em',
              lineHeight: 1.15,
            }}
          >
            Sertifikat Hasil Tes Kecerdasan
          </h1>
          <div style={{ width: '88px', height: '3.5px', background: '#D92323', marginBottom: '26px' }} />

          {/* Recipient */}
          <div style={{ fontSize: '14px', color: '#6B7280', marginBottom: '8px' }}>
            Diberikan kepada
          </div>
          <div
            style={{
              minHeight: '42px',
              borderBottom: '1.5px solid #111111',
              display: 'flex',
              alignItems: 'flex-end',
              paddingBottom: '6px',
              marginBottom: '12px',
            }}
          >
            <span
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: '26px',
                fontWeight: 700,
                color: '#111111',
                letterSpacing: '0.01em',
              }}
            >
              {displayName}
            </span>
          </div>
          <div style={{ fontSize: '14.5px', color: '#1F2937', marginBottom: '24px' }}>
            yang telah mengikuti Tes Inteligensi TIKI-T (Subtes 1–4) dengan hasil berikut.
          </div>

          {/* IQ & Category Highlight Boxes */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginBottom: '28px' }}>
            <div
              style={{
                background: '#F4F4F5',
                borderLeft: '4.5px solid #D92323',
                padding: '14px 20px 18px 20px',
              }}
            >
              <div style={{ fontSize: '12.5px', color: '#4B5563', fontWeight: 500, marginBottom: '10px' }}>
                Skor IQ
              </div>
              <div
                style={{
                  minHeight: '30px',
                  borderBottom: '1.5px solid #1F2937',
                  display: 'flex',
                  alignItems: 'flex-end',
                  paddingBottom: '3px',
                }}
              >
                <span style={{ fontSize: '22px', fontWeight: 800, color: '#111111' }}>
                  {displayIq}
                </span>
              </div>
            </div>

            <div
              style={{
                background: '#F4F4F5',
                borderLeft: '4.5px solid #D92323',
                padding: '14px 20px 18px 20px',
              }}
            >
              <div style={{ fontSize: '12.5px', color: '#4B5563', fontWeight: 500, marginBottom: '10px' }}>
                Kategori
              </div>
              <div
                style={{
                  minHeight: '30px',
                  borderBottom: '1.5px solid #1F2937',
                  display: 'flex',
                  alignItems: 'flex-end',
                  paddingBottom: '3px',
                }}
              >
                <span style={{ fontSize: '20px', fontWeight: 800, color: '#111111' }}>
                  {displayCategory}
                </span>
              </div>
            </div>
          </div>

          {/* Kemampuan yang Diukur */}
          <h2
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '20px',
              fontWeight: 700,
              color: '#111111',
              margin: '0 0 14px 0',
            }}
          >
            Kemampuan yang Diukur
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            {abilityCards.map((card) => (
              <div
                key={card.title}
                style={{
                  border: '1px solid #D4D4D8',
                  borderRadius: '10px',
                  padding: '15px 18px 13px 18px',
                  background: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '102px',
                  boxSizing: 'border-box',
                }}
              >
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#111111', marginBottom: '5px' }}>
                    {card.title}
                  </div>
                  <div style={{ fontSize: '12px', color: '#6B7280', lineHeight: 1.45, maxWidth: '220px' }}>
                    {card.desc}
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'flex-end',
                    gap: '8px',
                    marginTop: '6px',
                  }}
                >
                  <span style={{ fontSize: '11.5px', color: '#6B7280' }}>Hasil</span>
                  <span
                    style={{
                      minWidth: '88px',
                      borderBottom: '1px solid #4B5563',
                      textAlign: 'center',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#111111',
                      paddingBottom: '1px',
                    }}
                  >
                    {card.result}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer: Disclaimer & Signature */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            marginTop: '20px',
          }}
        >
          <div style={{ fontSize: '11.5px', color: '#6B7280', lineHeight: 1.45, maxWidth: '230px' }}>
            Hasil ini bukan diagnosis psikologis atau medis.
          </div>

          <div style={{ width: '240px', textAlign: 'center' }}>
            <div style={{ height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '4px' }}>
              {signatureUrl ? (
                <img
                  src={signatureUrl}
                  alt="Tanda Tangan Psikolog"
                  style={{ maxHeight: '44px', maxWidth: '160px', objectFit: 'contain' }}
                />
              ) : null}
            </div>
            <div style={{ borderTop: '1.5px solid #111111', paddingTop: '6px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#111111' }}>
                Psikolog Pemeriksa
              </div>
              <div style={{ fontSize: '11.5px', color: '#6B7280', marginTop: '2px' }}>
                {psychologistSubtext}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
