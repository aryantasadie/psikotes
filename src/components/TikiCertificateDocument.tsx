'use client';

import React from 'react';

export interface TikiCertificateProps {
  participantName?: string;
  certificateNumber?: string;
  testDate?: string;
  issueDate?: string;
  iqScore?: number | string | null;
  categoryLabel?: string | null;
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
  certificateNumber = 'HRP-IQ-2026/____',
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
  const displayCertNo = certificateNumber?.trim().startsWith('No.')
    ? certificateNumber.trim()
    : `No. ${certificateNumber || 'HRP-IQ-2026/____'}`;

  const abilityCards = [
    {
      title: 'Berhitung',
      desc: 'Cepat dan teliti mengolah angka',
      result: abilities.berhitung || '',
    },
    {
      title: 'Visual',
      desc: 'Menyusun potongan jadi bentuk utuh',
      result: abilities.visual || '',
    },
    {
      title: 'Bahasa',
      desc: 'Memahami arti dan hubungan kata',
      result: abilities.bahasa || '',
    },
    {
      title: 'Logika',
      desc: 'Menemukan pola dari gambar',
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
        background: '#F6F2EA',
        fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
        color: '#111111',
        boxSizing: 'border-box',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Gradient Accent Bar */}
      <div
        style={{
          width: '100%',
          height: '8px',
          background: 'linear-gradient(90deg, #111111 0%, #3F0A0A 38%, #8F1111 72%, #DC2626 100%)',
          flexShrink: 0,
          position: 'relative',
          zIndex: 2,
        }}
      />

      {/* Decorative Subtle Rings (top-right & bottom-left) */}
      <div
        style={{
          position: 'absolute',
          top: '-130px',
          right: '-110px',
          width: '360px',
          height: '360px',
          borderRadius: '50%',
          border: '54px solid rgba(226, 217, 202, 0.55)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-185px',
          left: '-135px',
          width: '390px',
          height: '390px',
          borderRadius: '50%',
          border: '62px solid rgba(226, 217, 202, 0.55)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Main Inner Container */}
      <div
        style={{
          flex: 1,
          padding: '38px 62px 36px 62px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          zIndex: 1,
          boxSizing: 'border-box',
        }}
      >
        {/* TOP SECTION: Left Identity & Title + Right Photo & SKOR IQ */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '48px',
          }}
        >
          {/* Left Column */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Logo + Certificate Number */}
            <div style={{ marginBottom: '26px' }}>
              <img
                src="/logo.png"
                alt="HR Publik"
                style={{
                  height: '96px',
                  width: 'auto',
                  objectFit: 'contain',
                  display: 'block',
                  marginBottom: '8px',
                }}
              />
              <div style={{ fontSize: '12.5px', color: '#6B655D', fontWeight: 500, letterSpacing: '0.01em' }}>
                {displayCertNo}
              </div>
            </div>

            {/* Title */}
            <h1
              style={{
                fontSize: '42px',
                fontWeight: 800,
                margin: '0 0 22px 0',
                letterSpacing: '-0.02em',
                lineHeight: 1.1,
              }}
            >
              <span style={{ color: '#111111' }}>Sertifikat </span>
              <span style={{ color: '#DC2626' }}>Hasil Tes IQ</span>
            </h1>

            {/* Recipient */}
            <div style={{ fontSize: '14px', color: '#6B655D', fontWeight: 500, marginBottom: '10px' }}>
              Diberikan kepada
            </div>

            <div
              style={{
                width: '490px',
                maxWidth: '100%',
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
                  fontSize: '26px',
                  fontWeight: 700,
                  color: '#111111',
                  letterSpacing: '-0.01em',
                }}
              >
                {displayName}
              </span>
            </div>

            <div style={{ fontSize: '14.5px', color: '#1F2937', fontWeight: 500 }}>
              atas keikutsertaan dalam Tes Inteligensi.
            </div>
          </div>

          {/* Right Column: Photo Box + Maroon SKOR IQ Card */}
          <div style={{ width: '218px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Dashed White Photo Box */}
            <div
              style={{
                width: '218px',
                height: '232px',
                background: '#FFFFFF',
                border: '1.5px dashed #BDB6AA',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                boxSizing: 'border-box',
              }}
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Foto Peserta"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : null}
            </div>

            {/* Maroon SKOR IQ Box */}
            <div
              style={{
                width: '218px',
                minHeight: '100px',
                background: '#7A0C0C',
                borderRadius: '12px',
                padding: '14px 16px',
                color: '#FFFFFF',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#FFFFFF',
                  marginBottom: displayIq || displayCategory ? '6px' : '0',
                }}
              >
                SKOR IQ
              </div>
              {displayIq && (
                <div style={{ fontSize: '32px', fontWeight: 800, lineHeight: 1.05, color: '#FFFFFF' }}>
                  {displayIq}
                </div>
              )}
              {displayCategory && (
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#FDE8E8', marginTop: '4px' }}>
                  {displayCategory}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MIDDLE SECTION: 4 Ability Cards in 1 Horizontal Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '18px',
            marginTop: '14px',
            marginBottom: '18px',
          }}
        >
          {abilityCards.map((card) => (
            <div
              key={card.title}
              style={{
                background: '#FFFFFF',
                borderRadius: '14px',
                borderTop: '4.5px solid #7A0C0C',
                boxShadow: '0 10px 26px rgba(17, 17, 17, 0.06)',
                padding: '22px 20px 20px 20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '172px',
                boxSizing: 'border-box',
              }}
            >
              <div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#111111', marginBottom: '6px' }}>
                  {card.title}
                </div>
                <div style={{ fontSize: '12.5px', color: '#6B655D', lineHeight: 1.45 }}>
                  {card.desc}
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  height: '46px',
                  borderRadius: '8px',
                  background: '#F0ECE2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 10px',
                }}
              >
                <span
                  style={{
                    fontSize: '14.5px',
                    fontWeight: 700,
                    color: '#111111',
                    textAlign: 'center',
                  }}
                >
                  {card.result}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* BOTTOM FOOTER: Dates (Left) + Psychologist Signature (Right) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#57534E' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <span style={{ fontWeight: 700, width: '92px', color: '#44403C' }}>Tanggal tes</span>
              <span>: {testDate}</span>
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <span style={{ fontWeight: 700, width: '92px', color: '#44403C' }}>Tanggal terbit</span>
              <span>: {issueDate}</span>
            </div>
          </div>

          <div style={{ width: '218px', textAlign: 'center' }}>
            <div style={{ height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '4px' }}>
              {signatureUrl ? (
                <img
                  src={signatureUrl}
                  alt="Tanda Tangan Psikolog"
                  style={{ maxHeight: '42px', maxWidth: '160px', objectFit: 'contain' }}
                />
              ) : null}
            </div>
            <div style={{ borderTop: '1.5px solid #111111', paddingTop: '7px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111111' }}>
                Psikolog Pemeriksa
              </div>
              <div style={{ fontSize: '11.5px', color: '#6B655D', marginTop: '2px' }}>
                {psychologistSubtext}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
