'use client';

import React, { useState, useEffect, useRef } from 'react';

import { useParams, useRouter, usePathname } from 'next/navigation';
import { resolveFinalAspectScore, resolveTargetScore, calculateComputerScores, calculateTikiIQ, calculateCfitIQ } from '@/lib/psychographScoring';
import TikiCertificateDocument from '@/components/TikiCertificateDocument';
import { formatCertificateNumber, parseCertificates } from '@/lib/certificates';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { ASPECT_DESCRIPTIONS } from '../../job-positions/builder/page';

import { getDiscScale, mapScoreToYPercent } from './discHelpers';
import { papiScoringKeys } from './papiHelpers';
import { OFFICIAL_KRAEPELIN_MATRIX } from '@/lib/kraepelinMatrix';
import PsychographPrintableDocument from '@/components/PsychographPrintableDocument';

const discScoringKeys: Record<number, { most: Record<string, string>, least: Record<string, string> }> = {
  1: { most: { A: 'S', B: 'I', C: 'B', D: 'C' }, least: { A: 'S', B: 'I', C: 'D', D: 'C' } },
  2: { most: { A: 'D', B: 'C', C: 'B', D: 'B' }, least: { A: 'D', B: 'C', C: 'I', D: 'S' } },
  3: { most: { A: 'B', B: 'D', C: 'S', D: 'I' }, least: { A: 'C', B: 'D', C: 'S', D: 'B' } },
  4: { most: { A: 'C', B: 'D', C: 'B', D: 'S' }, least: { A: 'B', B: 'D', C: 'I', D: 'S' } },
  5: { most: { A: 'B', B: 'D', C: 'S', D: 'I' }, least: { A: 'C', B: 'D', C: 'S', D: 'B' } },
  6: { most: { A: 'D', B: 'B', C: 'B', D: 'C' }, least: { A: 'D', B: 'I', C: 'S', D: 'B' } },
  7: { most: { A: 'I', B: 'B', C: 'B', D: 'D' }, least: { A: 'I', B: 'C', C: 'S', D: 'B' } },
  8: { most: { A: 'S', B: 'B', C: 'D', D: 'C' }, least: { A: 'B', B: 'I', C: 'D', D: 'C' } },
  9: { most: { A: 'D', B: 'S', C: 'I', D: 'B' }, least: { A: 'D', B: 'B', C: 'I', D: 'C' } },
  10: { most: { A: 'C', B: 'S', C: 'B', D: 'D' }, least: { A: 'C', B: 'S', C: 'I', D: 'D' } },
  11: { most: { A: 'B', B: 'C', C: 'I', D: 'D' }, least: { A: 'S', B: 'B', C: 'I', D: 'D' } },
  12: { most: { A: 'D', B: 'S', C: 'I', D: 'C' }, least: { A: 'B', B: 'S', C: 'I', D: 'B' } },
  13: { most: { A: 'I', B: 'D', C: 'S', D: 'B' }, least: { A: 'B', B: 'D', C: 'S', D: 'C' } },
  14: { most: { A: 'D', B: 'S', C: 'I', D: 'B' }, least: { A: 'D', B: 'B', C: 'B', D: 'C' } },
  15: { most: { A: 'S', B: 'D', C: 'I', D: 'B' }, least: { A: 'S', B: 'D', C: 'I', D: 'C' } },
  16: { most: { A: 'C', B: 'D', C: 'I', D: 'S' }, least: { A: 'B', B: 'D', C: 'I', D: 'S' } },
  17: { most: { A: 'C', B: 'I', C: 'S', D: 'D' }, least: { A: 'C', B: 'I', C: 'B', D: 'D' } },
  18: { most: { A: 'S', B: 'B', C: 'D', D: 'C' }, least: { A: 'S', B: 'I', C: 'D', D: 'C' } },
  19: { most: { A: 'S', B: 'I', C: 'B', D: 'B' }, least: { A: 'B', B: 'I', C: 'C', D: 'D' } },
  20: { most: { A: 'S', B: 'C', C: 'I', D: 'D' }, least: { A: 'S', B: 'B', C: 'I', D: 'D' } },
  21: { most: { A: 'B', B: 'I', C: 'S', D: 'B' }, least: { A: 'D', B: 'B', C: 'S', D: 'C' } },
  22: { most: { A: 'I', B: 'S', C: 'C', D: 'D' }, least: { A: 'I', B: 'S', C: 'C', D: 'D' } },
  23: { most: { A: 'B', B: 'C', C: 'I', D: 'S' }, least: { A: 'D', B: 'B', C: 'I', D: 'S' } },
  24: { most: { A: 'B', B: 'I', C: 'D', D: 'C' }, least: { A: 'S', B: 'I', C: 'B', D: 'B' } },
};

export const DEFAULT_PRESET_MAPPING = [
  { category: "KEMAMPUAN KOGNITIF", aspects: [
    { name: "IQ / Kapasitas Intelektual", checked: true, instruments: ["WPT"] },
    { name: "Daya Analisa",              checked: true, instruments: ["IST Subtes 3"] },
    { name: "Logika Berpikir",           checked: true, instruments: ["IST Subtes 2","IST Subtes 6"] },
    { name: "Daya Abstraksi",            checked: true, instruments: ["IST Subtes 7"] },
    { name: "Problem Solving",           checked: true, instruments: ["IST Subtes 7"] },
  ]},
  { category: "SISI AFEKTIF", aspects: [
    { name: "Stabilitas Emosi",       checked: true, instruments: ["PAPI Skala E","PAPI Skala K"] },
    { name: "Kepekaan Emosi / Sosial",checked: true, instruments: ["PAPI Skala X","PAPI Skala O"] },
    { name: "Kepercayaan Diri",       checked: true, instruments: ["PAPI Skala X","PAPI Skala L","PAPI Skala S"] },
  ]},
  { category: "HUBUNGAN ANTAR MANUSIA", aspects: [
    { name: "Sosiabilitas", checked: true, instruments: ["PAPI Skala O","PAPI Skala S","PAPI Skala B","PAPI Skala X"] },
    { name: "Adaptasi",     checked: true, instruments: ["PAPI Skala S","PAPI Skala Z"] },
    { name: "Komunikasi",   checked: true, instruments: ["PAPI Skala S"] },
  ]},
  { category: "SIKAP KERJA", aspects: [
    { name: "Orientasi Berprestasi",  checked: true, instruments: ["PAPI Skala A","PAPI Skala G","PAPI Skala N"] },
    { name: "Daya Juang",             checked: true, instruments: ["PAPI Skala G","PAPI Skala A","PAPI Skala T","PAPI Skala V"] },
    { name: "Kedetailan",             checked: true, instruments: ["PAPI Skala D"] },
    { name: "Sistematika Kerja",      checked: true, instruments: ["PAPI Skala C","PAPI Skala W"] },
    { name: "Kecepatan Kerja",        checked: true, instruments: ["PAPI Skala T"] },
    { name: "Ketelitian Kerja",       checked: true, instruments: ["PAPI Skala D"] },
    { name: "Daya Tahan Stress",      checked: true, instruments: ["PAPI Skala E","PAPI Skala V"] },
    { name: "Kepemimpinan",           checked: true, instruments: ["PAPI Skala L","PAPI Skala P","PAPI Skala I"] },
    { name: "Inisiatif",              checked: true, instruments: ["PAPI Skala P","PAPI Skala I"] },
    { name: "Tanggung Jawab",         checked: true, instruments: ["PAPI Skala N","PAPI Skala P"] },
    { name: "Kerjasama",              checked: true, instruments: ["PAPI Skala B","PAPI Skala F"] },
    { name: "Pengambilan Keputusan",  checked: true, instruments: ["PAPI Skala I"] },
  ]},
];

const getTiki1Norm = (r: number) => [0,0,0,0,0,1,1,1,2,3,4,5,6,7,8,8,9,10,10,11,11,12,13,13,14,15,15,16,17,17,18,19,19,20,21,22,22,23,24,26,28][r] ?? 0;
const getTiki2Norm = (r: number) => [4,4,5,5,5,6,7,8,9,9,11,12,13,14,15,16,17,18,19,21,22,24,25,27,29,30,30][r] ?? 4;
const getTiki3Norm = (r: number) => [0,0,0,0,1,1,1,2,2,3,4,4,5,5,6,7,7,8,8,9,10,10,11,12,12,13,14,15,15,16,17,18,19,20,22,24,25,26,28,30,30][r] ?? 0;
const getTiki4Norm = (r: number) => [0,0,3,6,7,9,10,12,13,14,16,17,18,18,19,20,21,21,22,23,24,24,25,25,26,28,29,30,30,30,30][r] ?? 0;
const getTiki6Norm = (r: number) => {
  if (r <= 21) return 0; if (r <= 25) return 1; if (r <= 28) return 2; if (r === 29) return 3;
  if (r <= 32) return 4; if (r <= 34) return 5; if (r <= 36) return 6; if (r <= 38) return 7;
  if (r <= 40) return 8; if (r <= 43) return 9; if (r <= 45) return 10; if (r <= 48) return 11;
  if (r <= 51) return 12; if (r <= 53) return 13; if (r <= 55) return 14; if (r <= 57) return 15;
  if (r <= 59) return 16; if (r <= 62) return 17; if (r <= 65) return 18; if (r <= 69) return 19;
  if (r <= 73) return 20; if (r <= 78) return 21; if (r <= 85) return 22; if (r <= 90) return 23;
  if (r <= 95) return 24; if (r <= 98) return 25; if (r === 99) return 27; return 29;
};

const getTikiClassification = (s: number) => {
  if (s <= 6) return { label: 'KS', full: 'Kurang Sekali', color: '#EF4444', bg: '#FEF2F2' };
  if (s <= 12) return { label: 'K', full: 'Kurang', color: '#F97316', bg: '#FFF7ED' };
  if (s <= 18) return { label: 'S', full: 'Sedang', color: '#EAB308', bg: '#FEFCE8' };
  if (s <= 24) return { label: 'B', full: 'Baik', color: '#3B82F6', bg: '#EFF6FF' };
  return { label: 'BS', full: 'Baik Sekali', color: '#22C55E', bg: '#F0FDF4' };
};

const getWPTIQ = (r: number) => {
  const map = [59,59,61,64,67,69,71,73,75,78,80,81,83,86,88,90,93,95,97,98,100,102,104,106,108,111,113,114,116,118,120,121,123,125,126,128,130,132,134,136,138,140,142,143];
  if (r >= 44) return 146;
  return map[r] ?? 59;
};

const getWPTClassification = (iq: number) => {
  if (iq <= 69) return { label: 'KS/R', full: 'Kurang Sekali / Retarded', color: '#EF4444', bg: '#FEF2F2' };
  if (iq <= 79) return { label: 'KS/B', full: 'Kurang Sekali / Borderline', color: '#F97316', bg: '#FFF7ED' };
  if (iq <= 89) return { label: 'K/DN', full: 'Kurang / Dull Normal', color: '#F59E0B', bg: '#FFFBEB' };
  if (iq <= 109) return { label: 'C/N', full: 'Cukup / Normal', color: '#3B82F6', bg: '#EFF6FF' };
  if (iq <= 119) return { label: 'B/BN', full: 'Baik / Bright Normal', color: '#6366F1', bg: '#EEF2FF' };
  if (iq <= 129) return { label: 'BS/S', full: 'Baik Sekali / Superior', color: '#10B981', bg: '#ECFDF5' };
  return { label: 'BS/VS', full: 'Baik Sekali / Very Superior', color: '#22C55E', bg: '#F0FDF4' };
};

const getISTWP = (testType: string, r: number) => {
  const map2 = [67,71,74,78,81,84,88,92,95,98,102,105,109,112,116,119,123,126,130,133,137];
  const map3 = [79,83,86,89,92,96,99,102,105,109,112,115,119,122,125,129,132,135,138,142,145];
  const map6 = [85,87,89,91,93,95,96,98,100,102,104,105,108,109,111,113,115,117,119,121,122];
  const map7 = [69,73,75,79,82,85,88,91,94,97,100,103,108,109,112,115,118,121,124,127,130];
  
  if (testType === 'IST 2') return map2[r] ?? 67;
  if (testType === 'IST 3') return map3[r] ?? 79;
  if (testType === 'IST 6') return map6[r] ?? 85;
  if (testType === 'IST 7') return map7[r] ?? 69;
  return 0;
};

const getISTClassification = (testType: string, r: number) => {
  const ksm = { label: 'KS-', full: 'Kurang Sekali Minus', color: '#EF4444', bg: '#FEF2F2' };
  const ksp = { label: 'KS+', full: 'Kurang Sekali Plus', color: '#F87171', bg: '#FEF2F2' };
  const km  = { label: 'K-', full: 'Kurang Minus', color: '#F97316', bg: '#FFF7ED' };
  const kp  = { label: 'K+', full: 'Kurang Plus', color: '#FB923C', bg: '#FFF7ED' };
  const sm  = { label: 'S-', full: 'Sedang Minus', color: '#EAB308', bg: '#FEFCE8' };
  const sp  = { label: 'S+', full: 'Sedang Plus', color: '#FACC15', bg: '#FEFCE8' };
  const bm  = { label: 'B-', full: 'Baik Minus', color: '#3B82F6', bg: '#EFF6FF' };
  const bp  = { label: 'B+', full: 'Baik Plus', color: '#60A5FA', bg: '#EFF6FF' };
  const bsm = { label: 'BS-', full: 'Baik Sekali Minus', color: '#22C55E', bg: '#F0FDF4' };
  const bsp = { label: 'BS+', full: 'Baik Sekali Plus', color: '#4ADE80', bg: '#F0FDF4' };

  if (testType === 'IST 2' || testType === 'IST 7') {
    if (r <= 1) return ksm;
    if (r <= 3) return ksp;
    if (r <= 5) return km;
    if (testType === 'IST 2' && r <= 7) return kp;
    if (testType === 'IST 7' && r <= 8) return kp;
    if (testType === 'IST 2' && r === 8) return sm;
    if (testType === 'IST 7' && r === 9) return sm;
    if (testType === 'IST 2' && r <= 10) return sp;
    if (testType === 'IST 7' && r <= 11) return sp;
    if (testType === 'IST 2' && r <= 12) return bm;
    if (testType === 'IST 7' && r <= 14) return bm;
    if (testType === 'IST 2' && r <= 14) return bp;
    if (testType === 'IST 7' && r <= 16) return bp;
    if (testType === 'IST 2' && r <= 17) return bsm;
    if (testType === 'IST 7' && r <= 18) return bsm;
    return bsp;
  }
  
  if (testType === 'IST 3') {
    if (r === 0) return ksm;
    if (r <= 2) return km;
    if (r <= 4) return kp;
    if (r === 5) return sm;
    if (r <= 7) return sp;
    if (r <= 9) return bm;
    if (r <= 11) return bp;
    if (r <= 16) return bsm;
    return bsp;
  }
  
  if (testType === 'IST 6') {
    if (r <= 1) return km;
    if (r <= 4) return kp;
    if (r <= 7) return sm;
    if (r <= 10) return sp;
    if (r <= 14) return bm;
    if (r <= 17) return bp;
    if (r <= 19) return bsm;
    return bsp;
  }
  
  return sm;
};

export const getPapiNorm = (trait: string, score: number): string => {
  if (trait === 'L' || trait === 'P') return score <= 4 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
  if (trait === 'I') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 6 ? '4' : score === 7 ? '5' : '2+';
  if (trait === 'C') return score <= 2 ? '2-' : score === 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
  if (trait === 'D') return score <= 3 ? '2-' : score <= 6 ? '3' : score <= 8 ? '4' : '5';
  if (trait === 'R') return score <= 4 ? 'P' : 'T';
  if (trait === 'N' || trait === 'A') return score <= 2 ? '2-' : score <= 5 ? '3' : score <= 8 ? '4' : '5';
  if (trait === 'G') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 6 ? '4' : score === 7 ? '5' : '2+';
  if (trait === 'F') return score <= 1 ? '2-' : score <= 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
  if (trait === 'W') return score <= 4 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
  if (trait === 'T') return score <= 3 ? '2-' : score === 4 ? '3' : score === 5 ? '4' : score === 6 ? '5' : '2+';
  if (trait === 'V') return score <= 4 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
  if (trait === 'Z') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 6 ? '4' : score === 7 ? '5' : '2+';
  if (trait === 'E') return score <= 1 ? '2-' : score <= 4 ? '3' : score === 5 ? '4' : score === 6 ? '5' : '2+';
  if (trait === 'K') return score <= 2 ? '2-' : score === 3 ? '5' : score === 4 ? '4' : score <= 7 ? '3' : '2+';
  if (trait === 'X') return score <= 1 ? '2-' : score <= 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
  if (trait === 'S') return score <= 5 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
  if (trait === 'B' || trait === 'O') return score <= 2 ? '2-' : score === 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
  return '-';
};

export const getPapiNumericNorm = (trait: string, score: number): number => {
  const normStr = getPapiNorm(trait, score);
  if (normStr === '2-' || normStr === '2+' || normStr === '2') return 2;
  if (normStr === '1') return 1;
  if (normStr === '3' || normStr === 'P') return 3;
  if (normStr === '4' || normStr === 'T') return 4;
  if (normStr === '5') return 5;
  return 3;
};

export const checkAnswerMatch = (userAns: any, correctKey: any, testType?: string): boolean => {
  if (userAns === undefined || userAns === null || correctKey === undefined || correctKey === null) return false;

  const strUser = String(userAns).trim();
  const strKey = String(correctKey).trim();

  // 1. JSON array check
  if (strUser.startsWith('[') && strKey.startsWith('[')) {
    try {
      const uArr = JSON.parse(strUser).map((x: any) => String(x).trim().toLowerCase()).sort();
      const kArr = JSON.parse(strKey).map((x: any) => String(x).trim().toLowerCase()).sort();
      if (JSON.stringify(uArr) === JSON.stringify(kArr)) return true;
    } catch (e) {}
  }

  // 2. Direct string equality (case-insensitive)
  const cleanU = strUser.toLowerCase().replace(/\s+/g, ' ');
  const cleanK = strKey.toLowerCase().replace(/\s+/g, ' ');
  if (cleanU === cleanK) return true;

  // 3. True/False (B / S) and option index equivalence
  if (cleanK === 's' && (cleanU === '2' || cleanU === 'salah' || cleanU === 's')) return true;
  if (cleanK === 'b' && (cleanU === '1' || cleanU === 'benar' || cleanU === 'b')) return true;
  if (cleanK === '2' && (cleanU === 's' || cleanU === 'salah')) return true;
  if (cleanK === '1' && (cleanU === 'b' || cleanU === 'benar')) return true;

  // 4. Multi-answer match: "2.4" vs "24", "2,4", "4,2", "2 dan 4", "25", "52", "BE"
  if (cleanK.includes('.') || cleanK.includes(',') || cleanK.includes(' ')) {
    const keyParts = cleanK.split(/[\.,\s]+/).filter(Boolean).sort();
    const userParts = cleanU.split(/[\.,\s]+/).filter(Boolean).sort();
    if (keyParts.length > 1 && keyParts.length === userParts.length) {
      if (JSON.stringify(keyParts) === JSON.stringify(userParts)) return true;
    }
  }

  // Multi-digit set matching (e.g. "25" vs "52", "14" vs "41", "1245")
  const combDigitsU = cleanU.replace(/\D/g, '').split('').sort().join('');
  const combDigitsK = cleanK.replace(/\D/g, '').split('').sort().join('');
  if (combDigitsU.length > 0 && combDigitsU === combDigitsK) return true;

  // Letter to number conversion for options (e.g. "BE" -> "25", "AD" -> "14", "ABDE" -> "1245")
  const letterToNumStr = (s: string) => s.toUpperCase().replace(/[^A-E]/g, '').split('').map(c => c.charCodeAt(0) - 64).sort().join('');
  if (letterToNumStr(cleanU) === combDigitsK && combDigitsK.length > 0) return true;
  if (combDigitsU === letterToNumStr(cleanK) && combDigitsU.length > 0) return true;

  // 5. Clean unit suffixes / currency symbols for numerical questions
  const cleanUnitAndText = (s: string) => {
    return s
      .toLowerCase()
      .replace(/[\$\u0024\€\£\¥]/g, '')
      .replace(/\b(sen|dolar|dollar|detik|det|menit|jam|hari|bulan|tahun|cm|meter|m|km|kg|gram|gr|rupiah|rp|orang|persen|%)\b/gi, '')
      .trim();
  };

  const strippedU = cleanUnitAndText(cleanU);
  const strippedK = cleanUnitAndText(cleanK);
  if (strippedU && strippedK && strippedU === strippedK) return true;

  // Special match for WPT No 27 (1/30 dollar = 3.33 cents / 3 1/3 cents)
  const isWpt27Key = cleanK === '1/30' || cleanK === '0.03' || cleanK === '0.033' || cleanK === '3 1/3' || cleanK === '3.33' || cleanK === '3,33';
  if (isWpt27Key) {
    const validWpt27Answers = ['1/30', '0.03', '0.033', '0.0333', '3 1/3', '3.33', '3,33', '3.3', '3,3', '3', '10/3', '3.333'];
    if (validWpt27Answers.includes(strippedU) || validWpt27Answers.includes(cleanU)) return true;
  }

  // 6. Fractions, decimals, and thousand separators
  const parseNumOrFraction = (val: string): number | null => {
    let s = cleanUnitAndText(val);
    
    // Thousand separator removal e.g. "1.000" or "25.000" or "1,000"
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    } else if (/^\d{1,3}(,\d{3})+$/.test(s)) {
      s = s.replace(/,/g, '');
    }

    // Mixed fraction e.g. "1 1/2" -> 1.5, "3 1/3" -> 3.3333, "2 3/4" -> 2.75
    const mixedMatch = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (mixedMatch) {
      const whole = parseFloat(mixedMatch[1]);
      const num = parseFloat(mixedMatch[2]);
      const den = parseFloat(mixedMatch[3]);
      if (den !== 0) return whole + (num / den);
    }

    // Simple fraction e.g. "1/8" -> 0.125, "1/30" -> 0.0333, "1/2" -> 0.5, "3/4" -> 0.75, "1/4" -> 0.25, "13/50" -> 0.26
    const fracMatch = s.match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/);
    if (fracMatch) {
      const num = parseFloat(fracMatch[1].replace(',', '.'));
      const den = parseFloat(fracMatch[2].replace(',', '.'));
      if (den !== 0) return num / den;
    }

    // Standard decimal with dot or comma e.g. "0.26", "0,26", "175.00", "175,00"
    const dec = s.replace(',', '.');
    const parsed = parseFloat(dec);
    if (!isNaN(parsed) && (String(parsed) === dec || !isNaN(Number(dec)))) {
      return parsed;
    }
    return null;
  };

  const numUser = parseNumOrFraction(cleanU);
  const numKey = parseNumOrFraction(cleanK);
  if (numUser !== null && numKey !== null) {
    if (Math.abs(numUser - numKey) < 0.001) return true;
  }

  // 7. Inverted / reversed input check (e.g. 42 vs 24 in IST 6 or series numbers)
  const revU = cleanU.split('').reverse().join('');
  if (revU === cleanK) return true;

  const digitsU = cleanU.replace(/\D/g, '');
  const digitsK = cleanK.replace(/\D/g, '');
  if (digitsU.length > 0 && digitsU.length === digitsK.length) {
    if (digitsU.split('').reverse().join('') === digitsK) return true;
  }

  // 8. Option prefix matching: e.g. "1" matches "1. JANUARI"
  if (cleanK.startsWith(cleanU + '.') || cleanK.startsWith(cleanU + ' ') || cleanK.startsWith(cleanU + ')')) {
    return true;
  }

  return false;
};

export default function ReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const id = params.id as string;
  
  const role = (session?.user as any)?.role;
  const isClient = role === 'client' || Boolean(pathname?.startsWith('/client'));
  const isReadOnly = role === 'tester';
  const canViewAnswerKeys = role === 'superadmin';
  
  const [participant, setParticipant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTest, setSelectedTest] = useState<string>('');
  const [questions, setQuestions] = useState<any[]>([]);
  const [selectedKraepelinCol, setSelectedKraepelinCol] = useState<number>(0);

  const isSingleTestSession = Boolean(
    participant?.test?.specification === 'Tes Bebas (Tanpa Psikogram)' ||
    (participant?.test && !participant.test.jobPositionId && !participant.test.psychographPresetId)
  );

  useEffect(() => {
    const apiUrl = isClient ? `/api/client/reports/${id}` : `/api/superadmin/reports/${id}`;
    fetch(apiUrl)
      .then(res => res.json())
      .then(data => {
        setParticipant(data);
        if (data.test && data.test.sequence) {
          const seq = JSON.parse(data.test.sequence);
          const isSingle =
            data.test?.specification === 'Tes Bebas (Tanpa Psikogram)' ||
            (!data.test?.jobPositionId && !data.test?.psychographPresetId);
          if (seq.length > 0) {
            setSelectedTest(isClient && isSingle ? seq[0] : 'Psikogram');
          }
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [id, isClient]);

  useEffect(() => {
    if (!selectedTest || selectedTest === 'Psikogram' || selectedTest === 'Proctoring') {
      return;
    }

    // Khusus role client: jangan panggil /api/superadmin/questions (401 & rahasia soal);
    // gunakan questionShells (hanya ID & testType) dari payload laporan untuk perhitungan skor akhir.
    if (isClient) {
      const shells: any[] = Array.isArray(participant?.questionShells) ? participant.questionShells : [];
      const normalized = selectedTest === 'PAPI KOSTICK' ? 'PAPI_KOSTICK' : selectedTest;
      const filtered = shells.filter((q: any) => {
        const t = q.testType || '';
        if (normalized === 'POWER' || normalized === 'POWER LEADER' || normalized === 'POWER_LEADER') {
          return ['POWER', 'POWER LEADER', 'POWER_LEADER'].includes(t);
        }
        if (normalized === 'PAPI' || normalized === 'PAPI_KOSTICK' || normalized === 'PAPI KOSTICK') {
          return ['PAPI', 'PAPI_KOSTICK', 'PAPI KOSTICK'].includes(t);
        }
        if (normalized === 'IST') return t.startsWith('IST');
        if (normalized === 'CFIT') return t.startsWith('CFIT');
        if (normalized === 'TIKI') return t.startsWith('TIKI');
        return t === normalized;
      });
      setQuestions(filtered.sort((a: any, b: any) => a.id - b.id));
      return;
    }

    const normalizedForFetch = selectedTest === 'PAPI KOSTICK' ? 'PAPI_KOSTICK' : selectedTest;
    fetch(`/api/superadmin/questions?testType=${encodeURIComponent(normalizedForFetch)}`)
      .then(res => res.json())
      .then(data => {
        if (data.questions) {
          setQuestions(data.questions.sort((a: any, b: any) => a.id - b.id));
        } else {
          setQuestions([]);
        }
      })
      .catch(err => console.error(err));
  }, [selectedTest, isClient, participant]);

  // Role check: superadmin, psikolog, tester, client
  useEffect(() => {
    if (session?.user) {
      const userRole = (session.user as any)?.role;
      if (!['superadmin', 'psikolog', 'tester', 'client'].includes(userRole)) {
        router.replace('/');
      }
    }
  }, [session, router]);

  const [savingReview, setSavingReview] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  
  // Review form states
  const [showCertModal, setShowCertModal] = useState(false);
  const [certNumberOverride, setCertNumberOverride] = useState('');
  const [certPhotoUrl, setCertPhotoUrl] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState('DRAFT');
  const [reviewRekomendasi, setReviewRekomendasi] = useState('DIPERTIMBANGKAN');
  const [reviewKelebihan, setReviewKelebihan] = useState('');
  const [reviewKelemahan, setReviewKelemahan] = useState('');
  const [reviewDinamika, setReviewDinamika] = useState({
    intelegensi: '',
    kepribadian: '',
    sikapKerja: '',
    kepemimpinan: '',
    kesimpulan: ''
  });
  
  // Psychologist Credentials & Signature
  const [psychologistName, setPsychologistName] = useState('');
  const [psychologistSipp, setPsychologistSipp] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [generatingPsychographPdf, setGeneratingPsychographPdf] = useState(false);
  const [isBundling, setIsBundling] = useState(false);
  const [bundlingStep, setBundlingStep] = useState(0);
  const [bundlingTotal, setBundlingTotal] = useState(0);
  const [bundlingMessage, setBundlingMessage] = useState('');
  const [bundlingDetails, setBundlingDetails] = useState<{ name: string; status: 'pending' | 'loading' | 'done' | 'error' }[]>([]);

  const captureSubtestPdf = async (testName: string): Promise<Blob | null> => {
    // @ts-ignore
    const { jsPDF } = await import('jspdf');
    let html2canvas: any;
    try {
      // @ts-ignore
      html2canvas = (await import('html2canvas-pro')).default;
    } catch {
      // @ts-ignore
      html2canvas = (await import('html2canvas')).default;
    }

    const normUpper = testName.toUpperCase();

    // 1. KRAEPELIN: 2 Halaman (Page 1 Metrik Portrait, Page 2 Kurva 50 Kolom Landscape)
    if (normUpper.includes('KRAEPELIN') || normUpper.includes('KREAPELIN')) {
      const page1Elem = document.getElementById('printable-kraepelin-page-1');
      const page2Elem = document.getElementById('printable-kraepelin-page-2');

      if (!page1Elem || !page2Elem) return null;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 10;
      const usableWidth = pageWidth - (margin * 2);
      const usableHeight = pageHeight - (margin * 2);

      // Halaman 1: Portrait
      const canvas1 = await html2canvas(page1Elem, {
        scale: 2.2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        windowWidth: 1200
      });
      const img1 = canvas1.toDataURL('image/jpeg', 0.95);
      const ratio1 = canvas1.height / canvas1.width;
      let printW1 = usableWidth;
      let printH1 = usableWidth * ratio1;
      if (printH1 > usableHeight) {
        printH1 = usableHeight;
        printW1 = usableHeight / ratio1;
      }
      const xOff1 = margin + (usableWidth - printW1) / 2;
      const yOff1 = margin + (usableHeight - printH1) / 2;
      pdf.addImage(img1, 'JPEG', xOff1, yOff1, printW1, printH1);

      // Halaman 2: Landscape
      pdf.addPage('a4', 'landscape');
      const pageWidthL = 297;
      const pageHeightL = 210;
      const marginL = 8;
      const usableWidthL = pageWidthL - (marginL * 2);
      const usableHeightL = pageHeightL - (marginL * 2);

      const canvas2 = await html2canvas(page2Elem, {
        scale: 2.2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        windowWidth: 1350,
        onclone: (clonedDoc: Document) => {
          const el2 = clonedDoc.getElementById('printable-kraepelin-page-2');
          if (el2) {
            el2.style.width = '1280px';
            el2.style.maxWidth = 'none';
            const overflowDivs = el2.querySelectorAll('div');
            overflowDivs.forEach((d) => {
              if (d.style.overflowX === 'auto' || d.style.overflow === 'auto') {
                d.style.overflowX = 'visible';
                d.style.overflow = 'visible';
              }
            });
          }
        }
      });
      const img2 = canvas2.toDataURL('image/jpeg', 0.95);
      const ratio2 = canvas2.height / canvas2.width;
      let printW2 = usableWidthL;
      let printH2 = usableWidthL * ratio2;
      if (printH2 > usableHeightL) {
        printH2 = usableHeightL;
        printW2 = usableHeightL / ratio2;
      }
      const xOff2 = marginL + (usableWidthL - printW2) / 2;
      const yOff2 = marginL + (usableHeightL - printH2) / 2;
      pdf.addImage(img2, 'JPEG', xOff2, yOff2, printW2, printH2);

      return pdf.output('blob');
    }

    // 2. PAPI KOSTICK: 2 Halaman Portrait (Page 1 Diagram Cakram, Page 2 Detail Skor 7 Klaster)
    if (normUpper.startsWith('PAPI')) {
      const page1Elem = document.getElementById('printable-papi-page-1');
      const page2Elem = document.getElementById('printable-papi-page-2');

      if (!page1Elem || !page2Elem) return null;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 10;
      const usableWidth = pageWidth - (margin * 2);
      const usableHeight = pageHeight - (margin * 2);

      // Halaman 1
      const canvas1 = await html2canvas(page1Elem, {
        scale: 2.2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        windowWidth: 1200
      });
      const img1 = canvas1.toDataURL('image/jpeg', 0.95);
      const ratio1 = canvas1.height / canvas1.width;
      let printW1 = usableWidth;
      let printH1 = usableWidth * ratio1;
      if (printH1 > usableHeight) {
        printH1 = usableHeight;
        printW1 = usableHeight / ratio1;
      }
      const xOff1 = margin + (usableWidth - printW1) / 2;
      const yOff1 = margin + (usableHeight - printH1) / 2;
      pdf.addImage(img1, 'JPEG', xOff1, yOff1, printW1, printH1);

      // Halaman 2
      pdf.addPage('a4', 'portrait');
      const canvas2 = await html2canvas(page2Elem, {
        scale: 2.2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        windowWidth: 1200
      });
      const img2 = canvas2.toDataURL('image/jpeg', 0.95);
      const ratio2 = canvas2.height / canvas2.width;
      let printW2 = usableWidth;
      let printH2 = usableWidth * ratio2;
      if (printH2 > usableHeight) {
        printH2 = usableHeight;
        printW2 = usableHeight / ratio2;
      }
      const xOff2 = margin + (usableWidth - printW2) / 2;
      const yOff2 = margin + (usableHeight - printH2) / 2;
      pdf.addImage(img2, 'JPEG', xOff2, yOff2, printW2, printH2);

      return pdf.output('blob');
    }

    // 3. DISC: 1 Halaman Portrait (Grafik Kepribadian 3 Cermin)
    if (normUpper === 'DISC') {
      const discElem = document.getElementById('printable-disc-graphs');
      if (!discElem) return null;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 8;
      const usableWidth = pageWidth - (margin * 2);
      const usableHeight = pageHeight - (margin * 2);

      const canvas = await html2canvas(discElem, {
        scale: 2.2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        windowWidth: 1320,
        onclone: (clonedDoc: Document) => {
          const svgs = clonedDoc.querySelectorAll<SVGElement>('svg.disc-trend-svg');
          svgs.forEach((svg) => {
            const parent = svg.parentElement;
            if (!parent) return;

            const rect = parent.getBoundingClientRect();
            const w = (rect.width && rect.width > 50) ? rect.width : (parent.clientWidth && parent.clientWidth > 50) ? parent.clientWidth : 340.6;
            const h = (rect.height && rect.height > 50) ? rect.height : (parent.clientHeight && parent.clientHeight > 50) ? parent.clientHeight : 820;

            const dataPointsStr = svg.getAttribute('data-points') || '';
            const strokeColor = svg.getAttribute('data-color') || '#2563EB';

            if (!dataPointsStr) return;

            const pts = dataPointsStr.split(' ').filter(Boolean).map((p) => {
              const [xPercent, yPercent] = p.split(',').map(Number);
              return {
                x: ((isNaN(xPercent) ? 0 : xPercent) / 100) * w,
                y: ((isNaN(yPercent) ? 50 : yPercent) / 100) * h
              };
            });

            if (pts.length === 0) return;

            const cv = clonedDoc.createElement('canvas');
            cv.width = w * 2;
            cv.height = h * 2;
            cv.style.position = 'absolute';
            cv.style.top = '0';
            cv.style.left = '0';
            cv.style.width = '100%';
            cv.style.height = '100%';
            cv.style.zIndex = '10';

            const ctx = cv.getContext('2d');
            if (ctx) {
              ctx.scale(2, 2);
              ctx.strokeStyle = strokeColor;
              ctx.lineWidth = 3;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(pts[0].x, pts[0].y);
              for (let i = 1; i < pts.length; i++) {
                ctx.lineTo(pts[i].x, pts[i].y);
              }
              ctx.stroke();

              pts.forEach((pt) => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
                ctx.fillStyle = strokeColor;
                ctx.fill();
                ctx.lineWidth = 2.5;
                ctx.strokeStyle = '#FFFFFF';
                ctx.stroke();
              });
            }

            parent.replaceChild(cv, svg);
          });
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const ratio = canvas.height / canvas.width;
      let printWidth = usableWidth;
      let printHeight = usableWidth * ratio;

      if (printHeight > usableHeight) {
        printHeight = usableHeight;
        printWidth = usableHeight / ratio;
      }

      const xOffset = margin + (usableWidth - printWidth) / 2;
      const yOffset = margin + (usableHeight - printHeight) / 2;

      pdf.addImage(imgData, 'JPEG', xOffset, yOffset, printWidth, printHeight);
      return pdf.output('blob');
    }

    // 4. Test IQ & Modul Lainnya (WPT, CFIT, IST, TIKI, MSDT): Single Page Portrait
    const cardElem = document.getElementById('printable-test-card');
    if (!cardElem) return null;

    const canvas = await html2canvas(cardElem, {
      scale: 2.2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false,
      windowWidth: 1200
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 10;
    const usableWidth = pageWidth - (margin * 2);
    const usableHeight = pageHeight - (margin * 2);

    const ratio = canvas.height / canvas.width;
    let printWidth = usableWidth;
    let printHeight = usableWidth * ratio;

    if (printHeight > usableHeight) {
      printHeight = usableHeight;
      printWidth = usableHeight / ratio;
    }

    const xOffset = margin + (usableWidth - printWidth) / 2;
    const yOffset = margin + (usableHeight - printHeight) / 2;

    pdf.addImage(imgData, 'JPEG', xOffset, yOffset, printWidth, printHeight);
    return pdf.output('blob');
  };

  const capturePsychographPdf = async (): Promise<Blob | null> => {
    // @ts-ignore
    const { jsPDF } = await import('jspdf');
    let html2canvas: any;
    try {
      // @ts-ignore
      html2canvas = (await import('html2canvas-pro')).default;
    } catch {
      // @ts-ignore
      html2canvas = (await import('html2canvas')).default;
    }

    const page1Elem = document.getElementById('printable-psychograph-page-1');
    const page2Elem = document.getElementById('printable-psychograph-page-2');

    if (!page1Elem || !page2Elem) {
      console.error('Psychograph printable elements not found');
      return null;
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    // Page 1
    const canvas1 = await html2canvas(page1Elem, {
      scale: 2.2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false,
      windowWidth: 1024
    });
    const img1 = canvas1.toDataURL('image/jpeg', 0.95);
    pdf.addImage(img1, 'JPEG', 0, 0, 210, 297);

    // Page 2
    pdf.addPage('a4', 'portrait');
    const canvas2 = await html2canvas(page2Elem, {
      scale: 2.2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false,
      windowWidth: 1024
    });
    const img2 = canvas2.toDataURL('image/jpeg', 0.95);
    pdf.addImage(img2, 'JPEG', 0, 0, 210, 297);

    return pdf.output('blob');
  };

  // Unduh Single Subtest PDF
  const handleDownloadTestResultPdf = async () => {
    setGeneratingPdf(true);
    try {
      const cleanCandidate = (participant.user?.name || 'Peserta').replace(/[^a-zA-Z0-9_-]/g, '_');
      const cleanTest = selectedTest.replace(/[^a-zA-Z0-9_-]/g, '_');
      const blob = await captureSubtestPdf(selectedTest);
      if (!blob) {
        alert('Elemen hasil tes tidak ditemukan untuk diunduh.');
        return;
      }
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `Hasil_${cleanTest}_${cleanCandidate}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 3000);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Terjadi kesalahan saat memproses file PDF.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Unduh Single Psikogram PDF
  const handleDownloadSinglePsychographPdf = async () => {
    setGeneratingPsychographPdf(true);
    try {
      const cleanCandidate = (participant.user?.name || 'Kandidat').replace(/[^a-zA-Z0-9_-]/g, '_');
      await new Promise(r => setTimeout(r, 250));
      const blob = await capturePsychographPdf();
      if (!blob) {
        alert('Gagal memproses dokumen cetak Psikogram.');
        return;
      }
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `01_Laporan_Psikogram_${cleanCandidate}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 3000);
    } catch (err) {
      console.error('Error generating Psychograph PDF:', err);
      alert('Terjadi kesalahan saat memproses PDF Psikogram.');
    } finally {
      setGeneratingPsychographPdf(false);
    }
  };

  // 1-Click All-Bundle Downloader (ZIP)
  const handleDownloadAllBundleZip = async () => {
    if (isBundling) return;

    const cleanCandidate = (participant.user?.name || 'Kandidat').replace(/[^a-zA-Z0-9_-]/g, '_');
    const subtests: string[] = Array.isArray(sequence) ? sequence : [];
    const totalItems = 2 + subtests.length;

    setIsBundling(true);
    setBundlingTotal(totalItems + 1);
    setBundlingStep(1);
    setBundlingMessage('Menyiapkan berkas unduhan...');

    const items: { name: string; status: 'pending' | 'loading' | 'done' | 'error' }[] = [
      { name: 'Psikogram (Word .docx)', status: 'pending' },
      { name: 'Psikogram (PDF Resmi)', status: 'pending' },
      ...subtests.map(s => ({ name: `Hasil Subtes ${s} (PDF)`, status: 'pending' as const })),
      { name: 'Kompresi Berkas ZIP', status: 'pending' },
    ];
    setBundlingDetails(items);

    const originalTab = selectedTest;

    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();

      // 1. Download Psikogram Word (.docx)
      setBundlingStep(1);
      setBundlingMessage('Mengunduh Laporan Psikogram Word (.docx)...');
      items[0].status = 'loading';
      setBundlingDetails([...items]);

      try {
        const docxRes = await fetch(isClient ? `/api/client/reports/${id}/export-docx` : `/api/superadmin/reports/${id}/export-docx`);
        if (docxRes.ok) {
          const docxBlob = await docxRes.blob();
          zip.file(`01_Laporan_Psikogram_${cleanCandidate}.docx`, docxBlob);
          items[0].status = 'done';
        } else {
          items[0].status = 'error';
        }
      } catch (err) {
        console.error('Error fetching docx:', err);
        items[0].status = 'error';
      }
      setBundlingDetails([...items]);

      // 2. Generate Psikogram PDF (2 Pages)
      setBundlingStep(2);
      setBundlingMessage('Membuat dokumen Psikogram PDF resmi...');
      items[1].status = 'loading';
      setBundlingDetails([...items]);

      await new Promise(r => setTimeout(r, 300));

      try {
        const psychoBlob = await capturePsychographPdf();
        if (psychoBlob) {
          zip.file(`01_Laporan_Psikogram_${cleanCandidate}.pdf`, psychoBlob);
          items[1].status = 'done';
        } else {
          items[1].status = 'error';
        }
      } catch (err) {
        console.error('Error generating psychograph pdf:', err);
        items[1].status = 'error';
      }
      setBundlingDetails([...items]);

      // 3. Process each completed subtest in sequence
      for (let i = 0; i < subtests.length; i++) {
        const testName = subtests[i];
        const stepIdx = 2 + i;
        setBundlingStep(stepIdx + 1);
        setBundlingMessage(`Memproses Lembar Hasil ${testName} (PDF)...`);
        items[stepIdx].status = 'loading';
        setBundlingDetails([...items]);

        try {
          setSelectedTest(testName);

          const normType = testName === 'PAPI KOSTICK' ? 'PAPI_KOSTICK' : testName;
          try {
            const qRes = await fetch(`/api/superadmin/questions?testType=${encodeURIComponent(normType)}`);
            const qData = await qRes.json();
            if (qData?.questions) {
              setQuestions(qData.questions.sort((a: any, b: any) => a.id - b.id));
            }
          } catch (e) {}

          for (let retry = 0; retry < 6; retry++) {
            await new Promise(r => setTimeout(r, 200));
            if (
              document.getElementById('printable-kraepelin-page-1') ||
              document.getElementById('printable-papi-page-1') ||
              document.getElementById('printable-disc-graphs') ||
              document.getElementById('printable-test-card')
            ) {
              break;
            }
          }

          const subtestBlob = await captureSubtestPdf(testName);
          if (subtestBlob) {
            const pad = String(i + 2).padStart(2, '0');
            const cleanTestName = testName.replace(/[^a-zA-Z0-9_-]/g, '_');
            zip.file(`${pad}_Hasil_Subtes_${cleanTestName}_${cleanCandidate}.pdf`, subtestBlob);
            items[stepIdx].status = 'done';
          } else {
            items[stepIdx].status = 'error';
          }
        } catch (err) {
          console.error(`Error processing subtest ${testName}:`, err);
          items[stepIdx].status = 'error';
        }
        setBundlingDetails([...items]);
      }

      // 4. Compress ZIP archive
      setBundlingStep(totalItems + 1);
      setBundlingMessage('Mengompresi seluruh dokumen menjadi satu paket ZIP...');
      items[totalItems].status = 'loading';
      setBundlingDetails([...items]);

      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      items[totalItems].status = 'done';
      setBundlingDetails([...items]);

      const downloadUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `Berkas_Lengkap_Psikotes_${cleanCandidate}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

      setBundlingMessage('Selesai! Seluruh berkas berhasil diunduh.');
      await new Promise(r => setTimeout(r, 600));
    } catch (err: any) {
      console.error('Fatal bundle error:', err);
      alert('Terjadi kendala saat memproses paket berkas: ' + (err?.message || err));
    } finally {
      setSelectedTest(originalTab);
      setIsBundling(false);
    }
  };

  const getExamDate = (): Date | null => {
    if (!participant) return null;
    if (participant.startTime) return new Date(participant.startTime);
    if (participant.answers && participant.answers.length > 0) {
      const ansWithDate = participant.answers.find((a: any) => a.answeredAt);
      if (ansWithDate?.answeredAt) return new Date(ansWithDate.answeredAt);
    }
    if (participant.logs && participant.logs.length > 0) {
      const logWithDate = participant.logs.find((l: any) => l.createdAt);
      if (logWithDate?.createdAt) return new Date(logWithDate.createdAt);
    }
    if (participant.endTime) return new Date(participant.endTime);
    if (participant.test?.startDate) return new Date(participant.test.startDate);
    if (participant.user?.createdAt) return new Date(participant.user.createdAt);
    return null;
  };

  const renderPrintableHeader = (customSub?: string, pageInfo?: string) => {
    const pageLabel = pageInfo || (customSub && customSub.startsWith('Hal.') ? customSub : undefined);
    const examDate = getExamDate();
    const formattedExamDate = examDate
      ? examDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
      : '-';

    return (
      <div style={{ borderBottom: '2px solid #0d9488', paddingBottom: '14px', marginBottom: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ 
              background: 'linear-gradient(135deg, #0f766e, #0d9488)', 
              color: 'white', 
              fontWeight: 900, 
              fontSize: '16px', 
              padding: '6px 14px', 
              borderRadius: '6px',
              letterSpacing: '0.5px' 
            }}>
              HR PUBLIK
            </div>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0d9488', textTransform: 'uppercase', letterSpacing: '1px' }}>
                Assessment & Psychological Testing Center
              </div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#0F172A' }}>
                LAPORAN HASIL TES: {selectedTest.toUpperCase()}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {pageLabel && (
              <span style={{ 
                display: 'inline-block',
                background: '#F1F5F9', 
                color: '#475569', 
                border: '1px solid #CBD5E1',
                padding: '4px 10px', 
                borderRadius: '16px', 
                fontSize: '11px', 
                fontWeight: 700 
              }}>
                {pageLabel}
              </span>
            )}
            <span style={{ 
              display: 'inline-block',
              background: '#F0FDFA', 
              color: '#0F766E', 
              border: '1px solid #99F6E4',
              padding: '4px 12px', 
              borderRadius: '16px', 
              fontSize: '11px', 
              fontWeight: 700 
            }}>
              Dokumen Resmi CBT
            </span>
          </div>
        </div>

        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
          gap: '10px', 
          background: '#F8FAFC', 
          padding: '10px 14px', 
          borderRadius: '8px', 
          border: '1px solid #E2E8F0' 
        }}>
          <div>
            <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Nama Kandidat</div>
            <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A' }}>{participant?.user?.name || '-'}</div>
          </div>
          <div>
            <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Username / ID</div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>{participant?.user?.username || participant?.user?.email || '-'}</div>
          </div>
          <div>
            <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Posisi / Jadwal</div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
              {participant?.test?.title?.split('-')[0]?.trim() || participant?.jobPosition?.name || participant?.test?.jobPosition?.name || 'Umum'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Waktu Ujian</div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
              {formattedExamDate}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPrintableFooter = (pageStr?: string) => (
    <div style={{ 
      marginTop: '18px', 
      paddingTop: '10px', 
      borderTop: '1px solid #E2E8F0', 
      display: 'flex', 
      justifyContent: 'space-between', 
      alignItems: 'center', 
      fontSize: '10.5px', 
      color: '#94A3B8' 
    }}>
      <div>HR PUBLIK &bull; CBT Assessment System &bull; Dokumen Hasil Terverifikasi {pageStr ? `&bull; ${pageStr}` : ''}</div>
      <div>Dicetak pada: {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB</div>
    </div>
  );


  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran file tanda tangan maksimal 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSignatureUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };
  
  // The modified scores map
  const [modifiedScores, setModifiedScores] = useState<Record<string, number>>({});
  
  // Dynamically compute computer-generated scores for psychological aspects based on candidate's answers & exact norm helpers
  const computerScores = React.useMemo(() => {
    return calculateComputerScores(participant);
  }, [participant]);

  // Group security logs by timestamp (nearest 4s) for side-by-side camera/screen proctoring view
  const groupedLogs = React.useMemo(() => {
    if (!participant || !participant.logs) return [];
    
    const groups: { time: string; logs: any[] }[] = [];
    const logsList = [...participant.logs].sort((a: any, b: any) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    
    logsList.forEach(log => {
      const logTime = new Date(log.createdAt);
      const timeStr = logTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ', ' + logTime.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      const timeMs = logTime.getTime();
      
      let foundGroup = groups.find(g => {
        const groupTime = new Date(g.logs[0].createdAt).getTime();
        return Math.abs(groupTime - timeMs) <= 4000;
      });
      
      if (foundGroup) {
        foundGroup.logs.push(log);
      } else {
        groups.push({ time: timeStr, logs: [log] });
      }
    });
    
    return groups;
  }, [participant]);

  // Initialize review form from existing psychoResults or auto-populate standard narratives
  useEffect(() => {
    if (!participant) return;

    const pr = participant.psychoResults;
    if (pr) {
      setReviewStatus(pr.status || 'DRAFT');
      const normalizedRec = (pr.recommendation || 'DIPERTIMBANGKAN').trim().toUpperCase().replace(/_/g, ' ');
      setReviewRekomendasi(
        ['DISARANKAN', 'DIPERTIMBANGKAN', 'TIDAK DISARANKAN'].includes(normalizedRec)
          ? normalizedRec
          : 'DIPERTIMBANGKAN'
      );
      setReviewKelebihan(pr.kelebihan || '');
      setReviewKelemahan(pr.kelemahan || '');
      
      if (pr.dinamika) {
        try {
          const parsed = JSON.parse(pr.dinamika);
          setReviewDinamika({
            intelegensi: parsed.intelegensi || '',
            kepribadian: parsed.kepribadian || '',
            sikapKerja: parsed.sikapKerja || '',
            kepemimpinan: parsed.kepemimpinan || '',
            kesimpulan: parsed.kesimpulan || ''
          });
          if (parsed.psychologistName) setPsychologistName(parsed.psychologistName);
          if (parsed.psychologistSipp) setPsychologistSipp(parsed.psychologistSipp);
          if (parsed.signatureUrl) setSignatureUrl(parsed.signatureUrl);
        } catch(e){}
      }
      if (pr.modifiedScores) {
        try { setModifiedScores(JSON.parse(pr.modifiedScores)); } catch(e){}
      }
    }

    // Set blank dynamic interpretation if review fields are blank
    if (!pr || !pr.dinamika) {
      setReviewDinamika({
        intelegensi: '',
        kepribadian: '',
        sikapKerja: '',
        kepemimpinan: '',
        kesimpulan: ''
      });

      if (!psychologistName && session?.user?.name) {
        setPsychologistName(session.user.name);
      }
      if (!psychologistSipp && (session?.user as any)?.license) {
        setPsychologistSipp((session?.user as any)?.license || '');
      }

      const cog = computerScores['IQ / Kapasitas Intelektual'] || 3;
      const logic = computerScores['Logika Berpikir'] || 3;
      const drive = computerScores['Daya Juang'] || 3;
      const detail = computerScores['Kedetailan'] || 3;
      const leader = computerScores['Kepemimpinan'] || 3;
      const emo = computerScores['Stabilitas Emosi'] || 3;
      const rel = computerScores['Kerjasama'] || 3;

      // Auto recommendation
      const avgScore = (cog + logic + drive + detail + leader + emo + rel) / 7;
      if (avgScore >= 3.6) setReviewRekomendasi('DISARANKAN');
      else if (avgScore >= 2.6) setReviewRekomendasi('DIPERTIMBANGKAN');
      else setReviewRekomendasi('TIDAK DISARANKAN');
    }
  }, [participant, computerScores]);


  if (loading) return <div style={{ padding: '3rem', textAlign: 'center' }}>Memuat data laporan...</div>;
  if (!participant || participant.error) return <div style={{ padding: '3rem', textAlign: 'center', color: '#B91C1C', fontWeight: 600 }}>{participant?.error || 'Data tidak ditemukan atau terjadi kesalahan.'}</div>;

  const sequence = participant.test?.sequence ? JSON.parse(participant.test.sequence) : [];
  const normalizedTestType = selectedTest === 'PAPI KOSTICK' ? 'PAPI_KOSTICK' : selectedTest;
  
  // Filter answers by the currently selected test type (supporting composite names like IST, TIKI, CFIT)
  const currentAnswers = (participant.answers || []).filter((a: any) => {
    if (!a.question) return false;
    if (normalizedTestType === 'IST') return a.question.testType.startsWith('IST');
    if (normalizedTestType === 'TIKI') return a.question.testType.startsWith('TIKI');
    if (normalizedTestType === 'CFIT') return a.question.testType.startsWith('CFIT');
    return a.question.testType === normalizedTestType;
  });

  // Group by question number logic
  currentAnswers.sort((a: any, b: any) => a.questionId - b.questionId);
  
  const handleScoreOverride = async (aspect: string, val: number) => {
    const newScores = { ...modifiedScores, [aspect]: val };
    setModifiedScores(newScores);

    // Auto-save modified scores to database immediately
    try {
      await fetch(isClient ? `/api/client/reports/${id}` : `/api/superadmin/reports/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recommendation: reviewRekomendasi,
          status: reviewStatus,
          dinamika: reviewDinamika,
          kelebihan: reviewKelebihan,
          kelemahan: reviewKelemahan,
          modifiedScores: newScores,
          jobPositionId: (participant.jobPosition?.id || participant.test?.jobPosition?.id),
          psychologistName,
          psychologistSipp,
          signatureUrl
        })
      });
    } catch (e) {
      console.error('Failed to auto-save psychograph score override:', e);
    }
  };
  
  const handleSaveReview = async (newStatus?: string) => {
    const statusToSave = newStatus || reviewStatus;
    setSavingReview(true);
    setSaveMessage('');
    try {
      const res = await fetch(isClient ? `/api/client/reports/${id}` : `/api/superadmin/reports/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recommendation: reviewRekomendasi,
          status: statusToSave,
          dinamika: reviewDinamika,
          kelebihan: reviewKelebihan,
          kelemahan: reviewKelemahan,
          modifiedScores: modifiedScores,
          jobPositionId: (participant.jobPosition?.id || participant.test?.jobPosition?.id),
          psychologistName,
          psychologistSipp,
          signatureUrl
        })
      });
      if (res.ok) {
        setSaveMessage('Evaluasi berhasil disimpan!');
        if (newStatus) setReviewStatus(newStatus);
        // Update local state to reflect saved status
        if (statusToSave === 'RELEASED') {
            // refresh data
        }
      } else {
        setSaveMessage('Gagal menyimpan evaluasi.');
      }
    } catch (e) {
      setSaveMessage('Terjadi kesalahan server.');
    }
    setSavingReview(false);
  };

  const renderQuestionAnswersGrid = () => {
    if (questions.length === 0) return null;

    // Khusus role Client: kunci total rincian lembar jawaban & kunci jawaban (langsung hasil akhir saja)
    if (isClient) return null;

    if (!canViewAnswerKeys) {
      return (
        <div style={{ background: '#FFFFFF', padding: '1.25rem 1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
            🔒
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
              Rincian Kunci Jawaban Ditutup
            </div>
            <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '2px', lineHeight: '1.4' }}>
              Khusus role Tester dan Psikolog, rincian kunci jawaban ditutup demi kerahasiaan &amp; integritas alat tes psikologi. Skor akhir, akurasi, klasifikasi, dan psikogram di atas merupakan hasil resmi yang telah divalidasi sistem.
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 4px rgba(0,0,0,0.03)', marginTop: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '8px' }}>
          <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1E293B', margin: 0 }}>
            Rincian Lembar Jawaban ({questions.length} Soal)
          </h4>
          <span style={{ fontSize: '11px', background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
            Mode Superadmin: Kunci Terbuka
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '1rem' }}>
          {questions.map((q: any, idx: number) => {
            const ans = currentAnswers.find((a: any) => a.questionId === q.id);
            
            if (!ans) {
              const hasKey = !!q.correct;
              let emptyBg = '#F8FAFC';
              let emptyBorder = '1px dashed #CBD5E1';
              let emptyColor = '#CBD5E1';

              if (hasKey) {
                emptyBg = '#FDE8E8';
                emptyBorder = '1px solid #F8B4B4';
                emptyColor = '#9B1C1C';
              }

              let displayKey = '-';
              if (hasKey) {
                try {
                  if (q.correct.startsWith('[')) {
                    displayKey = JSON.parse(q.correct).join(', ');
                  } else {
                    displayKey = q.correct;
                  }
                } catch {
                  displayKey = q.correct;
                }
              }
              const displayContent = hasKey ? `- / ${displayKey}` : '-';

              return (
                <div key={q.id} style={{ 
                  background: emptyBg, 
                  border: emptyBorder,
                  borderRadius: '8px', 
                  padding: '0.75rem', 
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  minHeight: '80px'
                }}>
                  <div style={{ fontSize: '0.75rem', color: hasKey ? '#9B1C1C' : '#94A3B8', marginBottom: '0.25rem', fontWeight: 600 }}>Soal {idx + 1}</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: emptyColor }}>{displayContent}</div>
                </div>
              );
            }

            let isCorrect = false;
            const correctKey = ans?.question?.correct || q?.correct;
            if (correctKey) {
              isCorrect = checkAnswerMatch(ans.selectedOption, correctKey, selectedTest);
            }
            const hasKey = !!correctKey;
            
            let bgColor = '#F1F5F9';
            let borderColor = '#E2E8F0';
            let textColor = '#1E293B';

            if (hasKey) {
              if (isCorrect) {
                bgColor = '#DEF7EC';
                borderColor = '#31C48D';
                textColor = '#03543F';
              } else {
                bgColor = '#FDE8E8';
                borderColor = '#F8B4B4';
                textColor = '#9B1C1C';
              }
            }

            let displayAnswer: any = ans.selectedOption;
            let isLong = false;
            
            if (selectedTest === 'DISC') {
              try {
                const parsed = typeof displayAnswer === 'string' ? JSON.parse(displayAnswer) : displayAnswer;
                const qNum = idx + 1;
                const rawMost = parsed?.most;
                const rawLeast = parsed?.least;
                
                let convMost = rawMost;
                let convLeast = rawLeast;
                
                if (discScoringKeys[qNum]) {
                  const mappedMost = discScoringKeys[qNum].most?.[rawMost];
                  if (mappedMost) convMost = mappedMost === 'B' ? '*' : mappedMost;
                  
                  const mappedLeast = discScoringKeys[qNum].least?.[rawLeast];
                  if (mappedLeast) convLeast = mappedLeast === 'B' ? '*' : mappedLeast;
                }
                
                displayAnswer = (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '1rem', marginTop: '4px' }}>
                    <div style={{ background: '#E0F2FE', padding: '4px 8px', borderRadius: '4px', color: '#0369A1' }}>M: <strong>{convMost || '-'}</strong></div>
                    <div style={{ background: '#FEE2E2', padding: '4px 8px', borderRadius: '4px', color: '#B91C1C' }}>L: <strong>{convLeast || '-'}</strong></div>
                  </div>
                );
              } catch(e) {
                // Fallback for old single-row DISC answers if any
              }
            } else {
              let parsedAns = displayAnswer !== undefined && displayAnswer !== null ? String(displayAnswer) : '';
              let parsedKey = correctKey ? String(correctKey) : '';
              
              if (parsedAns.startsWith('[')) {
                try {
                  const arr = JSON.parse(parsedAns);
                  parsedAns = Array.isArray(arr) ? arr.join(', ') : parsedAns;
                } catch(e) {}
              }
              if (parsedKey.startsWith('[')) {
                try {
                  const arr = JSON.parse(parsedKey);
                  parsedKey = Array.isArray(arr) ? arr.join(', ') : parsedKey;
                } catch(e) {}
              }

              if (parsedKey) {
                displayAnswer = `${parsedAns || '-'} / ${parsedKey}`;
              } else {
                displayAnswer = parsedAns || '-';
              }
              
              if (typeof displayAnswer === 'string') {
                isLong = displayAnswer.length > 8;
              }
            }

            return (
              <div key={ans.id} style={{ 
                background: bgColor, 
                border: `1px solid ${borderColor}`,
                borderRadius: '8px', 
                padding: '0.75rem', 
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                minHeight: '80px'
              }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '0.4rem', fontWeight: 600 }}>Soal {idx + 1}</div>
                <div style={{ 
                  fontSize: isLong ? '0.85rem' : '1.1rem', 
                  fontWeight: 700, 
                  color: textColor,
                  wordBreak: 'break-word',
                  lineHeight: '1.3'
                }}>
                  {displayAnswer}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPapiNormTable = () => {
    if (!selectedTest.startsWith('PAPI')) return null;
    const scores: Record<string, number> = { N: 0, G: 0, A: 0, L: 0, P: 0, I: 0, T: 0, V: 0, X: 0, S: 0, B: 0, O: 0, R: 0, D: 0, C: 0, Z: 0, E: 0, K: 0, F: 0, W: 0 };
    questions.forEach((q: any, idx: number) => {
      const ans = currentAnswers.find((a: any) => a.questionId === q.id);
      if (ans) {
        try {
          const parsed = JSON.parse(ans.selectedOption);
          const qNum = idx + 1;
          if (papiScoringKeys[qNum]) {
            let choice = '';
            if (parsed === 'A' || parsed === 'B') choice = parsed;
            else if (parsed.answer) choice = parsed.answer;
            else if (parsed.selectedOption) choice = parsed.selectedOption;
            else if (typeof parsed === 'string') choice = parsed;

            if (choice === 'A' && papiScoringKeys[qNum].A) scores[papiScoringKeys[qNum].A]++;
            else if (choice === 'B' && papiScoringKeys[qNum].B) scores[papiScoringKeys[qNum].B]++;
          }
        } catch(e) {
          const qNum = idx + 1;
          const choice = ans.selectedOption;
          if (papiScoringKeys[qNum]) {
            if (choice === 'A' && papiScoringKeys[qNum].A) scores[papiScoringKeys[qNum].A]++;
            else if (choice === 'B' && papiScoringKeys[qNum].B) scores[papiScoringKeys[qNum].B]++;
          }
        }
      }
    });

    const getPapiNorm = (trait: string, score: number) => {
      if (trait === 'L' || trait === 'P') return score <= 4 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
      if (trait === 'I') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 6 ? '4' : score === 7 ? '5' : '2+';
      if (trait === 'C') return score <= 2 ? '2-' : score === 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
      if (trait === 'D') return score <= 3 ? '2-' : score <= 6 ? '3' : score === 8 ? '4' : '5';
      if (trait === 'R') return score <= 4 ? 'P' : 'T';
      if (trait === 'N' || trait === 'A') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 8 ? '4' : '5';
      if (trait === 'G') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 6 ? '4' : score === 7 ? '5' : '2+';
      if (trait === 'F') return score <= 1 ? '2-' : score <= 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
      if (trait === 'W') return score <= 4 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
      if (trait === 'T') return score <= 3 ? '2-' : score === 4 ? '3' : score === 5 ? '4' : score === 6 ? '5' : '2+';
      if (trait === 'V') return score <= 4 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
      if (trait === 'Z') return score <= 2 ? '2-' : score <= 5 ? '3' : score === 6 ? '4' : score === 7 ? '5' : '2+';
      if (trait === 'E') return score <= 1 ? '2-' : score <= 4 ? '3' : score === 5 ? '4' : score === 6 ? '5' : '2+';
      if (trait === 'K') return score <= 2 ? '2-' : score === 3 ? '5' : score === 4 ? '4' : score <= 7 ? '3' : '2+';
      if (trait === 'X') return score <= 1 ? '2-' : score <= 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
      if (trait === 'S') return score <= 5 ? '2-' : score <= 7 ? '3' : score === 8 ? '4' : '5';
      if (trait === 'B' || trait === 'O') return score <= 2 ? '2-' : score === 3 ? '3' : score === 4 ? '4' : score === 5 ? '5' : '2+';
      return '-';
    };

    const papiOrder = ['N', 'G', 'A', 'L', 'P', 'I', 'T', 'V', 'X', 'S', 'B', 'O', 'R', 'D', 'C', 'Z', 'E', 'K', 'F', 'W'];
    const papiLabels: Record<string, string> = {
      N: 'Menyelesaikan Tugas Pribadi', G: 'Peranan Sbg Pekerja Keras', A: 'Hasrat untuk Berprestasi',
      L: 'Peranan Sbg Pemimpin', P: 'Mengendalikan Orang Lain', I: 'Mudah Membuat Keputusan',
      T: 'Tempo Kerja', V: 'Stamina', S: 'Pergaulan Luas', B: 'Kebutuhan Terhadap Kelompok',
      O: 'Kebutuhan utk Mendekati dan Menyayangi', X: 'Mendapatkan Perhatian',
      C: 'Suka Pekerjaan yang Teratur', D: 'Suka Pekerjaan yang Terperinci', R: 'Tipe Teoritis',
      Z: 'Hasrat untuk Berubah', E: 'Pengendalian Emosi', K: 'Agresifitas',
      F: 'Dukungan utk Atasan', W: 'Kebutuhan utk Taat Aturan dan Arahan'
    };

    return (
      <div style={{ background: 'white', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', marginBottom: '2rem', border: '1px solid #E2E8F0' }}>
        <h3 style={{ margin: '0 0 1.5rem 0', color: '#1E293B', fontSize: '1.25rem', fontWeight: 800 }}>Tabel Konversi Norma PAPI Kostick</h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#F1F5F9', borderBottom: '2px solid #E2E8F0' }}>
                <th style={{ padding: '1rem', color: '#475569', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Kode</th>
                <th style={{ padding: '1rem', color: '#475569', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Aspek</th>
                <th style={{ padding: '1rem', color: '#475569', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', textAlign: 'center' }}>Skor Mentah</th>
                <th style={{ padding: '1rem', color: '#475569', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', textAlign: 'center' }}>Norma</th>
              </tr>
            </thead>
            <tbody>
              {papiOrder.map((trait, idx) => (
                <tr key={trait} style={{ borderBottom: '1px solid #E2E8F0', background: idx % 2 === 0 ? 'white' : '#FAFAFA' }}>
                  <td style={{ padding: '1rem', fontWeight: 700, color: '#334155' }}>{trait}</td>
                  <td style={{ padding: '1rem', color: '#64748B', fontWeight: 500 }}>{papiLabels[trait] || trait}</td>
                  <td style={{ padding: '1rem', textAlign: 'center', fontWeight: 700, color: '#0F172A', fontSize: '1.1rem' }}>{scores[trait]}</td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <span style={{ 
                      background: '#E0E7FF', 
                      color: '#4338CA',
                      border: '1px solid #C7D2FE',
                      borderRadius: '8px',
                      padding: '4px 12px',
                      fontSize: '0.9rem',
                      fontWeight: 800 
                    }}>
                      {getPapiNorm(trait, scores[trait])}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="section" style={{ padding: '2rem' }}>
      <div className="section-header" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Link 
            href={
              isClient
                ? (participant?.testId || participant?.test?.id ? `/client/reports/batch/${participant.testId || participant.test.id}` : '/client/reports')
                : (participant?.testId || participant?.test?.id ? `/superadmin/reports/batch/${participant.testId || participant.test.id}` : '/superadmin/reports')
            } 
            style={{ display: 'inline-block', marginBottom: '1rem', color: '#0d9488', textDecoration: 'none', fontWeight: 600 }}
          >
            &larr; Kembali ke Daftar Laporan
          </Link>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1E293B', marginBottom: '0.25rem' }}>
            {isClient ? `Hasil Akhir Asesmen: ${participant.user.name}` : `Detail Jawaban: ${participant.user.name}`}
          </h2>
          <p style={{ color: '#64748B' }}>
            {isClient && participant.test?.client?.name ? `${participant.test.client.name} • ` : ''}
            {(isSingleTestSession ? 'Tes Mandiri (Single Test)' : (participant.test?.title?.split('-')[0]?.trim() || participant.jobPosition?.name || participant.test?.jobPosition?.name || 'Posisi General'))} &bull; Dikerjakan pada {getExamDate() ? getExamDate()!.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-'}
          </p>
        </div>
        
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleDownloadAllBundleZip}
              disabled={isBundling}
              style={{
                background: isBundling ? '#CBD5E1' : '#0D9488',
                color: isBundling ? '#64748B' : '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem 1rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: isBundling ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                transition: 'background-color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!isBundling) e.currentTarget.style.backgroundColor = '#0F766E';
              }}
              onMouseLeave={(e) => {
                if (!isBundling) e.currentTarget.style.backgroundColor = '#0D9488';
              }}
              title="Unduh 1 Paket Lengkap Berisi Psikogram (PDF & Word) serta Lembar Hasil Seluruh Subtes"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
              <span>{isBundling ? 'Menyiapkan Paket ZIP...' : 'Unduh Semua Berkas (ZIP)'}</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.9rem', color: '#64748B', fontWeight: 500 }}>Lihat Modul:</span>
              <select 
                value={selectedTest}
                onChange={(e) => setSelectedTest(e.target.value)}
                style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #CBD5E1', outline: 'none', background: '#fff', fontWeight: 500, color: '#1E293B', cursor: 'pointer' }}
              >
                {!(isClient && isSingleTestSession) && (
                  <option value="Psikogram">Psikogram</option>
                )}
                {sequence.map((testName: string) => (
                  <option key={testName} value={testName}>{testName}</option>
                ))}
                <option value="Proctoring">Log Pengawasan & Keamanan</option>
              </select>
              {!isClient && (() => {
                const tikiIqCheck = calculateTikiIQ(participant.answers || []);
                const linkedCerts = [
                  ...parseCertificates(participant.test?.certificates),
                  ...parseCertificates(participant.jobPosition?.certificates),
                  ...parseCertificates(participant.test?.jobPosition?.certificates),
                ];
                if (!tikiIqCheck && !linkedCerts.includes('TIKI_IQ')) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (!certNumberOverride) {
                        setCertNumberOverride(formatCertificateNumber('HRP-IQ', participant.id, participant.startTime || participant.createdAt));
                      }
                      setShowCertModal(true);
                    }}
                    style={{
                      padding: '0.5rem 0.9rem',
                      borderRadius: '8px',
                      border: '1px solid #0F766E',
                      background: '#0D9488',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Sertifikat IQ TIKI
                  </button>
                );
              })()}
            </div>
          </div>
      </div>

      {selectedTest === 'Psikogram' ? (
        <div style={{ animation: 'fadeIn 0.3s ease-in-out', display: 'flex', flexDirection: 'column', gap: '24px' }}>

          {/* Psychograph Table */}
            <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ padding: '16px 24px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '15px', color: '#0F172A', fontWeight: 700 }}>
                  1. Profil Aspek Psikologis & Plotting Grey Area
                </h3>
                {!isClient && (
                <button
                  type="button"
                  onClick={() => {
                    setModifiedScores({});
                    alert('Berhasil menghitung ulang & melakukan sinkronisasi psikogram secara akurat dari preset dan jawaban peserta!');
                  }}
                  style={{
                    padding: '8px 16px',
                    background: '#0d9488',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 4px rgba(13,148,136,0.2)',
                    transition: 'all 0.2s'
                  }}
                  title="Hitung ulang otomatis skor psikogram dari jawaban peserta & preset terbaru"
                >
                  <span>Hitung Ulang & Sync Psikogram</span>
                </button>
                )}
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569' }}>
                      <th style={{ padding: '12px 24px', width: '40%', fontWeight: 600 }}>Dimensi Aspek Psikologis</th>
                      <th style={{ padding: '12px', textAlign: 'center', width: '12%', fontWeight: 600 }}>KS (1)</th>
                      <th style={{ padding: '12px', textAlign: 'center', width: '12%', fontWeight: 600 }}>K (2)</th>
                      <th style={{ padding: '12px', textAlign: 'center', width: '12%', fontWeight: 600 }}>C (3)</th>
                      <th style={{ padding: '12px', textAlign: 'center', width: '12%', fontWeight: 600 }}>B (4)</th>
                      <th style={{ padding: '12px', textAlign: 'center', width: '12%', fontWeight: 600 }}>BS (5)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Render Categories and Aspects if available in preset mapping */}
                    {(() => {
                        const jobPosition = participant.jobPosition || participant.test?.jobPosition;
                        const defaultAspectList = Object.keys(ASPECT_DESCRIPTIONS);
                        
                        let grayAreas = jobPosition?.grayAreas || [];
                        if (grayAreas.length === 0) {
                            // Fallback to default aspects if jobPosition has no grayAreas configured yet
                            grayAreas = defaultAspectList.map(name => ({ parameter: name, targetScore: 3 }));
                        }

                        const preset = jobPosition?.psychographPreset || participant.test?.psychographPreset;
                        let mapping = [];
                        if (preset?.mapping) {
                            try { mapping = JSON.parse(preset.mapping); } catch(e){}
                        }
                        
                        if (!Array.isArray(mapping) || mapping.length === 0) {
                            mapping = DEFAULT_PRESET_MAPPING;
                        }

                        const grayAreasMap = grayAreas.reduce((acc: any, ga: any) => {
                            acc[ga.parameter] = ga.targetScore;
                            return acc;
                        }, {});

                        const descriptions: Record<string, string> = {
                          ...ASPECT_DESCRIPTIONS,
                          "Inteligensi Umum": "Kemampuan untuk memecahkan persoalan yang sifatnya kompleks dan baru.",
                          "Intelegensi umum": "Kemampuan untuk memecahkan persoalan yang sifatnya kompleks dan baru.",
                          "Intelegensi Umum": "Kemampuan untuk memecahkan persoalan yang sifatnya kompleks dan baru.",
                          "Daya Analisa": "Mampu mengolah dan mengidentifikasi topik-topik serta keterkaitan dari informasi-informasi tersebut; menghubungkan & membandingkan data-data dari berbagai sumber, mengidentifikasi hubungan sebab akibat.",
                          "Logika Berpikir": "Kemampuan untuk berpikir runtut, terarah, praktis dan logis dengan penalaran yang masuk akal",
                          "Daya Abstraksi": "Kemampuan untuk menelaah persoalan dari beberapa sudut pandang, memprediksi dan kemampuan berpikir antisipatif",
                          "Problem Solving": "Kemampuan untuk membuat keputusan terhadap suatu permasalahan, dengan mempertimbangkan efektivitas dari alternatif solusi yang dibuat",
                          "Stabilitas Emosi": "Kemampuan untuk mengendalikan diri, bersikap tenang dalam situasi tegang, tidak mudah terpengaruh oleh situasi.",
                          "Kepekaan": "Mampu memahami perasaan orang lain, dan mampu menempatkan diri pada situasi yang dihadapi orang lain (berempati)",
                          "Kepercayaan Diri": "Yakin pada kemampuan dirinya, bisa bersikap tegas, asertif",
                          "Sosiabilitas": "Memiliki minat dan perhatian terhadap orang lain, mampu menciptakan impresi yang baik dalam situasi sosial, bisa menjalin hubungan dgn berbagai tipe orang"
                        };

                        const resolveAspectDesc = (aspObj: any, aspName: string) => {
                          if (aspObj?.description && String(aspObj.description).trim()) return String(aspObj.description).trim();
                          if (descriptions[aspName]) return descriptions[aspName];
                          const norm = aspName.trim().toLowerCase();
                          for (const [k, v] of Object.entries(descriptions)) {
                            const kNorm = k.toLowerCase();
                            if (kNorm === norm) return v;
                            if ((norm.includes('intelegensi') || norm.includes('inteligensi') || norm.includes('iq')) && (kNorm.includes('intelegensi') || kNorm.includes('inteligensi') || kNorm.includes('iq'))) return v;
                          }
                          return "Deskripsi aspek belum tersedia.";
                        };

                        return mapping.map((cat: any, cIdx: number) => {
                            const activeAsps = cat.aspects.filter((a: any) => a.checked);
                            if (activeAsps.length === 0) return null;

                            return (
                                <React.Fragment key={cIdx}>
                                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                        <td colSpan={6} style={{ padding: '12px 24px', fontWeight: 800, color: '#0F172A', fontSize: '12px' }}>
                                            {cat.category.toUpperCase()}
                                        </td>
                                    </tr>
                                    {activeAsps.map((asp: any, aIdx: number) => {
                                        const aspectName = asp.name;
                                        const targetScore = resolveTargetScore(aspectName, grayAreasMap, 3);
                                        const finalScore = resolveFinalAspectScore(aspectName, modifiedScores, computerScores, 3);

                                        return (
                                            <tr key={aspectName} style={{ borderBottom: '1px solid #E2E8F0', background: 'white' }}>
                                                <td style={{ padding: '16px 24px' }}>
                                                    <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '13px', marginBottom: '4px' }}>{aspectName}</div>
                                                    <div style={{ fontSize: '11px', color: '#64748B', lineHeight: '1.4' }}>
                                                        {resolveAspectDesc(asp, aspectName)}
                                                    </div>
                                                </td>
                                                {[1, 2, 3, 4, 5].map(score => {
                                                    const isTarget = score === targetScore;
                                                    return (
                                                        <td key={score} style={{ padding: '0', textAlign: 'center', background: isTarget ? '#E2E8F0' : 'transparent', borderLeft: '1px solid #F1F5F9', borderRight: '1px solid #F1F5F9' }}>
                                                            <div style={{ width: '100%', height: '100%', padding: '16px 0', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                                                                <input 
                                                                    type="radio" 
                                                                    name={`plot-${aspectName.replace(/\s+/g, '-')}`}
                                                                    value={score}
                                                                    checked={finalScore === score}
                                                                    onChange={() => handleScoreOverride(aspectName, score)}
                                                                    disabled={isReadOnly}
                                                                    style={{ cursor: isReadOnly ? 'not-allowed' : 'pointer', width: '16px', height: '16px', accentColor: '#3B82F6' }}
                                                                />
                                                            </div>
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        )
                                    })}
                                </React.Fragment>
                            );
                        });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Form Evaluasi Title */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                <div>
                    <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1E293B', margin: '0 0 4px 0' }}>Form Evaluasi: {participant.user.name}</h3>
                    <div style={{ fontSize: '13px', color: '#64748B' }}>Posisi: {(participant.jobPosition?.name || participant.test?.jobPosition?.name)} | Token: TP-{participant.test?.id}</div>
                </div>
            </div>

            {/* Uraian Dinamika Psikologis */}
            <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', overflow: 'hidden', padding: '24px' }}>
                <h3 style={{ margin: '0 0 20px 0', fontSize: '15px', color: '#0F172A', fontWeight: 700, textTransform: 'uppercase' }}>
                  2. Uraian Dinamika Psikologis
                </h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#1E293B' }}>A. Intelegensi</label>
                        <textarea 
                            value={reviewDinamika.intelegensi}
                            onChange={(e) => setReviewDinamika({...reviewDinamika, intelegensi: e.target.value})}
                            disabled={isReadOnly}
                            style={{ width: '100%', minHeight: '80px', padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', resize: 'vertical', background: isReadOnly ? '#F8FAFC' : 'white', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                            placeholder="Uraian dinamika intelegensi..."
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#1E293B' }}>B. Kepribadian & Potensi Relasi</label>
                        <textarea 
                            value={reviewDinamika.kepribadian}
                            onChange={(e) => setReviewDinamika({...reviewDinamika, kepribadian: e.target.value})}
                            disabled={isReadOnly}
                            style={{ width: '100%', minHeight: '80px', padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', resize: 'vertical', background: isReadOnly ? '#F8FAFC' : 'white', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                            placeholder="Uraian dinamika kepribadian..."
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#1E293B' }}>C. Pola - Sikap Kerja</label>
                        <textarea 
                            value={reviewDinamika.sikapKerja}
                            onChange={(e) => setReviewDinamika({...reviewDinamika, sikapKerja: e.target.value})}
                            disabled={isReadOnly}
                            style={{ width: '100%', minHeight: '80px', padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', resize: 'vertical', background: isReadOnly ? '#F8FAFC' : 'white', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                            placeholder="Uraian pola sikap kerja..."
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#1E293B' }}>D. Kepemimpinan</label>
                        <textarea 
                            value={reviewDinamika.kepemimpinan}
                            onChange={(e) => setReviewDinamika({...reviewDinamika, kepemimpinan: e.target.value})}
                            disabled={isReadOnly}
                            style={{ width: '100%', minHeight: '80px', padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', resize: 'vertical', background: isReadOnly ? '#F8FAFC' : 'white', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                            placeholder="Uraian potensi kepemimpinan..."
                        />
                    </div>
                </div>
                <div>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#1E293B' }}>E. Kesimpulan Dinamika</label>
                    <textarea 
                        value={reviewDinamika.kesimpulan}
                        onChange={(e) => setReviewDinamika({...reviewDinamika, kesimpulan: e.target.value})}
                        disabled={isReadOnly}
                        style={{ width: '100%', minHeight: '80px', padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', resize: 'vertical', background: isReadOnly ? '#F8FAFC' : 'white', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                        placeholder="Kesimpulan keseluruhan..."
                    />
                </div>
            </div>

            {/* Kelebihan & Kelemahan */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', padding: '24px' }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '12px', color: '#047857' }}>Kelebihan / Strength (+)</label>
                    <textarea 
                        value={reviewKelebihan}
                        onChange={(e) => setReviewKelebihan(e.target.value)}
                        disabled={isReadOnly}
                        style={{ width: '100%', minHeight: '120px', padding: '12px', borderRadius: '8px', border: '1px solid #A7F3D0', background: isReadOnly ? '#F8FAFC' : '#F0FDF4', fontSize: '14px', resize: 'vertical', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                        placeholder="+ Kelebihan 1&#10;+ Kelebihan 2"
                    />
                </div>
                <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', padding: '24px' }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, marginBottom: '12px', color: '#B91C1C' }}>Kelemahan / Area Pengembangan (-)</label>
                    <textarea 
                        value={reviewKelemahan}
                        onChange={(e) => setReviewKelemahan(e.target.value)}
                        disabled={isReadOnly}
                        style={{ width: '100%', minHeight: '120px', padding: '12px', borderRadius: '8px', border: '1px solid #FECACA', background: isReadOnly ? '#F8FAFC' : '#FEF2F2', fontSize: '14px', resize: 'vertical', cursor: isReadOnly ? 'not-allowed' : 'auto' }}
                        placeholder="- Kelemahan 1&#10;- Kelemahan 2"
                    />
                </div>
            </div>

            {/* Pengesahan & Kredensial Psikolog Pemeriksa (Disembunyikan di portal Client) */}
            {!isClient && (
            <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', padding: '24px', borderLeft: '4px solid #4F46E5' }}>
                <div style={{ marginBottom: '16px' }}>
                    <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1E293B' }}>Pengesahan & Kredensial Psikolog Pemeriksa</h4>
                    <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748B' }}>Identitas resmi dan tanda tangan digital untuk dicantumkan pada Laporan Akhir (PDF & Word).</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                            Nama Lengkap & Gelar Psikolog
                        </label>
                        <input 
                            type="text"
                            value={psychologistName}
                            onChange={(e) => setPsychologistName(e.target.value)}
                            disabled={role === 'tester'}
                            placeholder="cth: Dr. Rian Pratama, M.Psi., Psikolog"
                            style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', background: role === 'tester' ? '#F8FAFC' : 'white' }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                            Nomor SIPP / Izin Praktik Psikolog
                        </label>
                        <input 
                            type="text"
                            value={psychologistSipp}
                            onChange={(e) => setPsychologistSipp(e.target.value)}
                            disabled={role === 'tester'}
                            placeholder="cth: 1234-56-7-8 atau SIPP-HIMPSI"
                            style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', background: role === 'tester' ? '#F8FAFC' : 'white' }}
                        />
                    </div>

                    <div style={{ gridColumn: '1 / -1' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                            Tanda Tangan Digital (Upload Foto / Gambar)
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                            {signatureUrl ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#F8FAFC', padding: '12px 16px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                    <div style={{ background: 'white', padding: '6px 12px', borderRadius: '6px', border: '1px dashed #CBD5E1' }}>
                                        <img 
                                            src={signatureUrl} 
                                            alt="Tanda Tangan" 
                                            style={{ maxHeight: '60px', maxWidth: '180px', objectFit: 'contain' }} 
                                        />
                                    </div>
                                    {role !== 'tester' && (
                                        <button
                                            type="button"
                                            onClick={() => setSignatureUrl('')}
                                            style={{ background: '#FEE2E2', color: '#B91C1C', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                                        >
                                            Hapus Tanda Tangan
                                        </button>
                                    )}
                                </div>
                            ) : null}

                            {role !== 'tester' && (
                                <div>
                                    <input 
                                        type="file" 
                                        accept="image/png, image/jpeg, image/webp"
                                        id="signature-upload"
                                        onChange={handleSignatureUpload}
                                        style={{ display: 'none' }}
                                    />
                                    <label 
                                        htmlFor="signature-upload"
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#EEF2FF', color: '#4338CA', padding: '10px 16px', borderRadius: '8px', border: '1px dashed #6366F1', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                                    >
                                        {signatureUrl ? 'Ganti Foto Tanda Tangan' : 'Upload Foto Tanda Tangan'}
                                    </label>
                                    <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', marginTop: '4px' }}>
                                        Format PNG/JPG transparan/putih (maks 2MB).
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            )}

            {/* Action Buttons */}
            <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', borderTop: '4px solid #0d9488' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <div style={{ fontSize: '15px', fontWeight: 800, color: '#1E293B', marginBottom: '4px' }}>
                            {isClient ? 'Kesimpulan / Rekomendasi Akhir:' : 'Rekomendasi Psikolog Assessor:'}
                        </div>
                        <div style={{ fontSize: '13px', color: '#64748B' }}>
                            {isClient ? 'Hasil klasifikasi akhir kandidat berdasarkan kalkulasi sistem.' : 'Kesimpulan akhir kandidat berdasarkan hasil evaluasi.'}
                        </div>
                    </div>
                    <select 
                        value={reviewRekomendasi}
                        onChange={(e) => setReviewRekomendasi(e.target.value)}
                        disabled={isReadOnly}
                        style={{ padding: '12px 20px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', fontWeight: 700, minWidth: '250px', background: '#F8FAFC', cursor: isReadOnly ? 'not-allowed' : 'pointer' }}
                    >
                        <option value="DISARANKAN">DISARANKAN</option>
                        <option value="DIPERTIMBANGKAN">DIPERTIMBANGKAN</option>
                        <option value="TIDAK DISARANKAN">TIDAK DISARANKAN</option>
                    </select>
                </div>
                
                <div style={{ height: '1px', background: '#E2E8F0', width: '100%' }}></div>
                
                <div style={{ display: 'flex', justifyContent: isClient ? 'flex-end' : 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                    {!isClient && (
                    <div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Status Evaluasi Saat Ini</div>
                        <div style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px',
                          color: reviewStatus === 'RELEASED' ? '#047857' : reviewStatus === 'WAITING_QC' ? '#D97706' : '#334155'
                        }}>
                            {reviewStatus === 'RELEASED' ? 'Telah Diperiksa & Dirilis' : reviewStatus === 'WAITING_QC' ? 'Selesai Evaluasi (Menunggu QC)' : 'Draft (Proses Evaluasi)'}
                        </div>
                    </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', position: 'relative' }}>
                        {saveMessage && <span style={{ fontSize: '14px', color: '#047857', fontWeight: 600 }}>{saveMessage}</span>}
                        
                        {/* Tombol Unduh Semua Berkas (ZIP) */}
                        <button
                            type="button"
                            onClick={handleDownloadAllBundleZip}
                            disabled={isBundling}
                            style={{
                                background: isBundling ? '#F8FAFC' : '#FFFFFF',
                                color: isBundling ? '#94A3B8' : '#1E293B',
                                padding: '10px 16px',
                                borderRadius: '8px',
                                border: '1px solid #CBD5E1',
                                fontWeight: 600,
                                fontSize: '14px',
                                cursor: isBundling ? 'wait' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                                transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                                if (!isBundling) {
                                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                                    e.currentTarget.style.borderColor = '#94A3B8';
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (!isBundling) {
                                    e.currentTarget.style.backgroundColor = '#FFFFFF';
                                    e.currentTarget.style.borderColor = '#CBD5E1';
                                }
                            }}
                            title="Unduh 1 Paket Lengkap Berisi Psikogram (PDF & Word) serta Lembar Hasil Seluruh Subtes"
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                <line x1="12" y1="22.08" x2="12" y2="12" />
                            </svg>
                            <span>{isBundling ? 'Menyiapkan Paket ZIP...' : 'Unduh Semua Berkas (ZIP)'}</span>
                        </button>

                        {/* 1 Tombol Unduh Laporan dengan Opsi Bersih */}
                        <div style={{ position: 'relative' }}>
                            <button
                                type="button"
                                onClick={() => setShowDownloadMenu(prev => !prev)}
                                style={{
                                    background: '#0d9488',
                                    color: 'white',
                                    padding: '10px 18px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    fontWeight: 700,
                                    fontSize: '14px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px'
                                }}
                            >
                                <span>Unduh Psikogram</span>
                                <span style={{ fontSize: '10px' }}>▼</span>
                            </button>

                            {showDownloadMenu && (
                                <div style={{
                                    position: 'absolute',
                                    right: 0,
                                    bottom: '100%',
                                    marginBottom: '8px',
                                    width: '230px',
                                    background: 'white',
                                    border: '1px solid #CBD5E1',
                                    borderRadius: '10px',
                                    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                                    zIndex: 50,
                                    overflow: 'hidden'
                                }}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowDownloadMenu(false);
                                            handleDownloadAllBundleZip();
                                        }}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            width: '100%',
                                            padding: '11px 16px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            color: '#0F766E',
                                            background: '#F0FDFA',
                                            border: 'none',
                                            borderBottom: '1px solid #CCFBF1',
                                            cursor: 'pointer',
                                            textAlign: 'left'
                                        }}
                                        onMouseEnter={(e) => (e.currentTarget.style.background = '#E6FFFA')}
                                        onMouseLeave={(e) => (e.currentTarget.style.background = '#F0FDFA')}
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                            <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                            <line x1="12" y1="22.08" x2="12" y2="12" />
                                        </svg>
                                        <span>Unduh Semua Berkas (ZIP)</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowDownloadMenu(false);
                                            handleDownloadSinglePsychographPdf();
                                        }}
                                        disabled={generatingPsychographPdf}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            width: '100%',
                                            padding: '10px 16px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            color: '#1E293B',
                                            background: 'white',
                                            border: 'none',
                                            borderBottom: '1px solid #F1F5F9',
                                            cursor: 'pointer',
                                            textAlign: 'left'
                                        }}
                                        onMouseEnter={(e) => (e.currentTarget.style.background = '#F8FAFC')}
                                        onMouseLeave={(e) => (e.currentTarget.style.background = 'white')}
                                    >
                                        <span>📄</span>
                                        <span>{generatingPsychographPdf ? 'Memproses PDF...' : 'Unduh Psikogram PDF'}</span>
                                    </button>

                                    <a
                                        href={isClient ? `/api/client/reports/${id}/export-docx` : `/api/superadmin/reports/${id}/export-docx`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        download={`Laporan_Psikotes_${(participant.user?.name || 'Kandidat').replace(/\s+/g, '_')}.docx`}
                                        onClick={() => setShowDownloadMenu(false)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '10px 16px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            color: '#1E293B',
                                            textDecoration: 'none',
                                            borderBottom: '1px solid #F1F5F9'
                                        }}
                                        onMouseEnter={(e) => (e.currentTarget.style.background = '#F8FAFC')}
                                        onMouseLeave={(e) => (e.currentTarget.style.background = 'white')}
                                    >
                                        <span>📝</span>
                                        <span>Unduh Psikogram Word (.docx)</span>
                                    </a>

                                    <Link
                                        href={`/report-pdf/${id}`}
                                        target="_blank"
                                        onClick={() => setShowDownloadMenu(false)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '10px 16px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            color: '#64748B',
                                            textDecoration: 'none'
                                        }}
                                        onMouseEnter={(e) => (e.currentTarget.style.background = '#F8FAFC')}
                                        onMouseLeave={(e) => (e.currentTarget.style.background = 'white')}
                                    >
                                        <span>🖨️</span>
                                        <span>Buka Halaman Cetak (A4)</span>
                                    </Link>
                                </div>
                            )}
                        </div>
                        
                        {isClient && (
                          <button
                            type="button"
                            onClick={() => handleSaveReview(reviewStatus || 'DRAFT')}
                            disabled={savingReview}
                            style={{ background: '#0D9488', color: 'white', padding: '10px 20px', borderRadius: '8px', border: 'none', fontWeight: 700, cursor: savingReview ? 'wait' : 'pointer', fontSize: '14px' }}
                          >
                            {savingReview ? 'Menyimpan...' : 'Simpan Perubahan'}
                          </button>
                        )}

                        {!isClient && !isReadOnly && (
                          <>
                            {/* Tombol Simpan Draft */}
                            <button 
                                onClick={() => handleSaveReview('DRAFT')}
                                disabled={savingReview}
                                style={{ background: '#F8FAFC', color: '#334155', padding: '10px 18px', borderRadius: '8px', border: '1px solid #CBD5E1', fontWeight: 700, cursor: 'pointer', fontSize: '14px' }}>
                                {savingReview ? '...' : 'Simpan Draft'}
                            </button>

                            {/* Tombol Tandai Selesai */}
                            <button 
                                onClick={() => {
                                    if (confirm('Tandai evaluasi ini selesai? Status akan diteruskan untuk verifikasi.')) {
                                        handleSaveReview('WAITING_QC');
                                    }
                                }}
                                disabled={savingReview || reviewStatus === 'WAITING_QC' || reviewStatus === 'RELEASED'}
                                style={{ background: '#D97706', color: 'white', padding: '10px 18px', borderRadius: '8px', border: 'none', fontWeight: 700, cursor: (reviewStatus === 'WAITING_QC' || reviewStatus === 'RELEASED') ? 'not-allowed' : 'pointer', fontSize: '14px', opacity: (reviewStatus === 'WAITING_QC' || reviewStatus === 'RELEASED') ? 0.5 : 1 }}>
                                Tandai Selesai
                            </button>

                            {/* Tombol Tandai Telah Diperiksa (Khusus Superadmin) */}
                            {role !== 'psikolog' && (
                              <button 
                                  onClick={() => {
                                      if (confirm('Yakin ingin menandai laporan ini telah diperiksa dan siap dirilis?')) {
                                          handleSaveReview('RELEASED');
                                      }
                                  }}
                                  disabled={savingReview}
                                  style={{ background: '#0D9488', color: 'white', padding: '10px 18px', borderRadius: '8px', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: '14px' }}>
                                  Tandai Telah Diperiksa
                              </button>
                            )}
                          </>
                        )}
                    </div>
                </div>
            </div>

        </div>
      ) : selectedTest === 'Proctoring' ? (
        <div style={{ animation: 'fadeIn 0.3s ease-in-out', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', padding: '24px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>
              Log Pengawasan & Rekaman Layar (Proctoring)
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
              Rangkaian foto kamera peserta dan tangkapan layar desktop yang terekam selama ujian berlangsung.
            </p>
          </div>

          {groupedLogs.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748B', background: 'white', borderRadius: '12px', border: '1px dashed #CBD5E1' }}>
              Belum ada log pengawasan atau rekaman yang tersimpan untuk peserta ini.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {groupedLogs.map((group: any, idx: number) => {
                const proctorNoteLog = group.logs.find((l: any) => l.logType === 'proctor_note');
                if (proctorNoteLog) {
                  return (
                    <div key={idx} style={{
                      background: '#FFFBEB',
                      borderRadius: '16px',
                      border: '1.5px solid #FDE68A',
                      padding: '20px',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#92400E' }}>Catatan Khusus Pengawas • {group.time}</span>
                        <span style={{ background: '#FEF3C7', color: '#B45309', padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 700 }}>
                          Catatan Khusus
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: '13px', color: '#78350F', fontWeight: 500, paddingLeft: '8px', borderLeft: '3px solid #F59E0B' }}>
                        {proctorNoteLog.mediaUrl}
                      </p>
                    </div>
                  );
                }

                const cameraLog = group.logs.find((l: any) => l.logType.startsWith('camera'));
                const screenLog = group.logs.find((l: any) => l.logType.startsWith('screen'));
                const isViolation = group.logs.some((l: any) => 
                  l.logType.includes('tab_switch') || 
                  l.logType.includes('fullscreen') || 
                  l.logType.includes('forbidden')
                );

                const logLabels = group.logs.map((l: any) => {
                  const type = l.logType;
                  if (type.includes('tab_switch')) return 'Pindah Tab / Kehilangan Fokus';
                  if (type.includes('fullscreen')) return 'Keluar Fullscreen';
                  if (type.includes('forbidden_key')) return 'Kombinasi Tombol Terlarang';
                  return 'Tangkapan Berkala';
                });
                const uniqueLabels = Array.from(new Set(logLabels)).join(', ');

                return (
                  <div key={idx} style={{ 
                    background: 'white', 
                    borderRadius: '16px', 
                    border: isViolation ? '2.5px solid #F59E0B' : '1.5px solid #E2E8F0', 
                    padding: '24px', 
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '16px' 
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <span style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>{group.time}</span>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px', fontWeight: 600 }}>
                          Kategori: {uniqueLabels}
                        </div>
                      </div>
                      {isViolation ? (
                        <span style={{ background: '#FEF3C7', color: '#D97706', border: '1px solid #FDE68A', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: 800 }}>
                          Pelanggaran Keamanan
                        </span>
                      ) : (
                        <span style={{ background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: 800 }}>
                          Pengawasan Rutin
                        </span>
                      )}
                    </div>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '20px', minHeight: '200px' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>Kamera Peserta:</div>
                        {cameraLog ? (
                          <img 
                            src={cameraLog.mediaUrl.startsWith('/uploads/') ? cameraLog.mediaUrl.replace('/uploads/', '/api/uploads/') : cameraLog.mediaUrl} 
                            alt="Kamera" 
                            style={{ width: '100%', borderRadius: '12px', border: '1px solid #CBD5E1', objectFit: 'cover', height: '220px' }} 
                          />
                        ) : (
                          <div style={{ height: '220px', background: '#F8FAFC', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '12px', border: '1px dashed #CBD5E1' }}>
                            Kamera tidak terambil
                          </div>
                        )}
                      </div>
                      
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>Tangkapan Layar:</div>
                        {screenLog ? (
                          <img 
                            src={screenLog.mediaUrl.startsWith('/uploads/') ? screenLog.mediaUrl.replace('/uploads/', '/api/uploads/') : screenLog.mediaUrl} 
                            alt="Layar" 
                            style={{ width: '100%', borderRadius: '12px', border: '1px solid #CBD5E1', objectFit: 'contain', height: '220px', background: '#0F172A' }} 
                          />
                        ) : (
                          <div style={{ height: '220px', background: '#F8FAFC', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '12px', border: '1px dashed #CBD5E1' }}>
                            Layar tidak terambil
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      ) : (
<div className="card" style={{ background: '#fff', borderRadius: '12px', padding: '1.5rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
              Hasil & Lembar Ujian: {selectedTest}
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
              Ringkasan skor eksekutif dan lembar hasil resmi untuk modul {selectedTest}.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadTestResultPdf}
            disabled={generatingPdf}
            style={{
              background: generatingPdf ? '#94A3B8' : 'linear-gradient(135deg, #0f766e, #0d9488)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 20px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: generatingPdf ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 6px -1px rgba(13, 148, 136, 0.25)',
              transition: 'all 0.2s ease',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <polyline points="9 15 12 18 15 15" />
            </svg>
            <span>{generatingPdf ? 'Sedang Membuat PDF...' : `Download PDF Hasil ${selectedTest}`}</span>
          </button>
        </div>
        
        {selectedTest.toUpperCase().includes('KRAEPELIN') || selectedTest.toUpperCase().includes('KREAPELIN') ? (
          (() => {
            const rawObj = participant.rawResults?.find((r: any) => r.testType === 'KRAEPELIN' || r.testType === 'KREAPELIN');
            let data: any = null;
            if (rawObj && rawObj.rawData) {
              try { data = JSON.parse(rawObj.rawData); } catch(e){}
            }

            if (!data) {
              return (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748B', background: '#F8FAFC', borderRadius: '8px' }}>
                  Peserta belum memiliki rekam jawaban untuk modul ini.
                </div>
              );
            }

            const pankerRaw = data?.pankerRaw ?? 0;
            const tinkerRaw = data?.tinkerRaw ?? 0;
            const jankerRaw = data?.jankerRaw ?? 0;
            const pankerNorm = data?.pankerNorm ?? 1;
            const tinkerNorm = data?.tinkerNorm ?? 1;
            const jankerNorm = data?.jankerNorm ?? 1;
            const hankerNorm = data?.hankerNorm ?? 1;
            const columnScores: number[] = new Array(50).fill(0).map((_, i) => {
              if (data?.perKolomDetails?.[i]?.dikerjakan !== undefined) {
                return data.perKolomDetails[i].dikerjakan;
              }
              return data?.columnScores?.[i] ?? 0;
            });

            const maxScore = columnScores.length > 0 ? Math.max(...columnScores) : 0;
            const minScore = columnScores.length > 0 ? Math.min(...columnScores) : 0;
            const midScore = parseFloat(((maxScore + minScore) / 2).toFixed(2));

            const getKraepelinCatLabel = (norm: number) => {
              if (norm === 5) return { label: 'TS', text: 'Tinggi Sekali', color: '#047857', bg: '#D1FAE5' };
              if (norm === 4) return { label: 'T', text: 'Tinggi / Cukup Tinggi', color: '#0284C7', bg: '#E0F2FE' };
              if (norm === 3) return { label: 'S', text: 'Sedang / Cukup', color: '#D97706', bg: '#FEF3C7' };
              if (norm === 2) return { label: 'R', text: 'Agak Rendah / Rendah', color: '#DC2626', bg: '#FEE2E2' };
              return { label: 'RS', text: 'Rendah Sekali', color: '#991B1B', bg: '#FEE2E2' };
            };

            return (
              <div style={{ animation: 'fadeIn 0.3s ease-in-out', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                {/* Kraepelin Page 1: Metrik, Norma & Interpretasi */}
                <div id="printable-kraepelin-page-1" style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  {renderPrintableHeader('Halaman 1: Metrik & Interpretasi', 'Hal. 1 / 2')}

                  <div style={{ marginBottom: '1.25rem' }}>
                    <h3 style={{ margin: 0, color: '#0F172A', fontSize: '1.25rem', fontWeight: 800 }}>
                      Ringkasan Metrik Kerja Kraepelin
                    </h3>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', margin: '4px 0 0 0' }}>
                      Indikator kecepatan, ketelitian, kestabilan, dan ketahanan kerja hasil kalkulasi 50 kolom.
                    </p>
                  </div>

                  {/* Summary Cards: PANKER, TINKER, JANKER, HANKER */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                    {[
                      { title: 'PANKER (Kecepatan Kerja)', raw: pankerRaw, norm: pankerNorm },
                      { title: 'TINKER (Ketelitian Error)', raw: `${tinkerRaw} Error`, norm: tinkerNorm },
                      { title: 'JANKER (Keajegan Selisih)', raw: `Selisih ${jankerRaw}`, norm: jankerNorm },
                      { title: 'HANKER (Ketahanan Kerja)', raw: `Skala ${hankerNorm}`, norm: hankerNorm }
                    ].map((item, idx) => {
                      const cat = getKraepelinCatLabel(item.norm);
                      return (
                        <div key={idx} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '1.5rem', textAlign: 'center', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.03)' }}>
                          <div style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>{item.title}</div>
                          <div style={{ fontSize: '2rem', fontWeight: 900, color: '#0F172A', marginBottom: '0.5rem' }}>{item.raw}</div>
                          <div style={{ display: 'inline-block', background: cat.bg, color: cat.color, padding: '4px 12px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: 800 }}>
                            Skala {item.norm} &bull; {cat.label} ({cat.text})
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {renderPrintableFooter('Halaman 1')}
                </div>

                {/* Kraepelin Page 2: Kurva Kecepatan & Ketahanan Kerja 50 Kolom (Portrait Format) */}
                <div id="printable-kraepelin-page-2" style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  {renderPrintableHeader('Halaman 2: Kurva 50 Kolom', 'Hal. 2 / 2')}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ margin: 0, color: '#0F172A', fontSize: '1.25rem', fontWeight: 800 }}>
                        Grafik Hasil Tes Kraepelin (Kurva Kecepatan & Ketahanan Kerja 50 Kolom)
                      </h3>
                      <p style={{ color: '#64748B', fontSize: '0.85rem', margin: '4px 0 0 0' }}>
                        Grafik lembar kerja standar psikologi 50 kolom dengan garis nilai tengah (midpoint tertinggi & terendah).
                      </p>
                    </div>
                    
                    {/* Legend Badges */}
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center', fontSize: '12px', fontWeight: 700, flexWrap: 'wrap' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '22px', height: '3px', background: '#000000', borderRadius: '2px', display: 'inline-block' }} /> 
                        Kurva Hasil Kerja (Total Dijawab Per Kolom)
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#F0FDFA', padding: '4px 10px', borderRadius: '8px', border: '1px solid #99F6E4' }}>
                        <span style={{ width: '22px', borderBottom: '2.5px dashed #000000', display: 'inline-block' }} /> 
                        Garis Tengah: <strong style={{ color: '#0F766E' }}>{midScore}</strong> (Min: {minScore}, Max: {maxScore})
                      </span>
                    </div>
                  </div>

                  <div style={{ width: '100%', overflowX: 'auto', border: '1.5px solid #94A3B8', borderRadius: '12px', background: '#FFFFFF', padding: '10px 0' }}>
                    {(() => {
                      const totalCols = 50; // Always render all 50 columns
                      const maxScoreUnits = 30; // 0 to 30 Y-scale
                      const cellWidth = 22;
                      const cellHeight = 12;
                      
                      const padLeft = 65;
                      const padRight = 35;
                      const padTop = 30;
                      const padBottom = 40;

                      const gridWidth = totalCols * cellWidth; // 1100px
                      const gridHeight = maxScoreUnits * cellHeight; // 360px
                      const svgWidth = padLeft + gridWidth + padRight; // 1200px
                      const svgHeight = padTop + gridHeight + padBottom; // 430px

                      // Y Coordinate helper for any score (0 <= score <= 30)
                      const getYForScore = (s: number) => {
                        const clamped = Math.max(0, Math.min(30, s));
                        return padTop + gridHeight - (clamped * cellHeight);
                      };

                      // Midpoint Y coordinate for horizontal dashed line
                      const midY = getYForScore(midScore);

                      // Line points connecting each column
                      const linePoints: { x: number; y: number; col: number; score: number }[] = [];
                      for (let c = 0; c < totalCols; c++) {
                        const score = columnScores[c] || 0;
                        const x = padLeft + (c + 0.5) * cellWidth;
                        const y = getYForScore(score);
                        linePoints.push({ x, y, col: c + 1, score });
                      }

                      const polylineStr = linePoints.map(pt => `${pt.x},${pt.y}`).join(' ');

                      return (
                        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} style={{ width: `${svgWidth}px`, minWidth: '100%', height: `${svgHeight}px`, display: 'block' }}>
                          
                          {/* Outer Border Background */}
                          <rect
                            x={padLeft}
                            y={padTop}
                            width={gridWidth}
                            height={gridHeight}
                            fill="#FFFFFF"
                            stroke="#334155"
                            strokeWidth="1.5"
                          />

                          {/* Horizontal Grid Lines for every 1 unit from 0 to 30 */}
                          {new Array(maxScoreUnits + 1).fill(0).map((_, i) => {
                            const s = i; // 0 to 30
                            const y = getYForScore(s);
                            const isMajor = s % 5 === 0;
                            return (
                              <g key={`h-${s}`}>
                                <line
                                  x1={padLeft}
                                  y1={y}
                                  x2={padLeft + gridWidth}
                                  y2={y}
                                  stroke={isMajor ? '#94A3B8' : '#E2E8F0'}
                                  strokeWidth={isMajor ? 1.2 : 0.75}
                                />
                                {isMajor && (
                                  <text
                                    x={padLeft - 10}
                                    y={y + 4}
                                    textAnchor="end"
                                    fontSize="12"
                                    fontWeight="800"
                                    fill="#0F172A"
                                  >
                                    {s}
                                  </text>
                                )}
                              </g>
                            );
                          })}

                          {/* Vertical Grid Lines for each column 0 to 50 */}
                          {new Array(totalCols + 1).fill(0).map((_, c) => {
                            const x = padLeft + c * cellWidth;
                            const isMajor = c % 5 === 0;
                            return (
                              <line
                                key={`v-${c}`}
                                x1={x}
                                y1={padTop}
                                x2={x}
                                y2={padTop + gridHeight}
                                stroke={isMajor ? '#94A3B8' : '#E2E8F0'}
                                strokeWidth={isMajor ? 1.2 : 0.75}
                              />
                            );
                          })}

                          {/* X-Axis Column Numbers 1 to 50 */}
                          {new Array(totalCols).fill(0).map((_, c) => {
                            const cx = padLeft + (c + 0.5) * cellWidth;
                            return (
                              <text
                                key={`lbl-${c}`}
                                x={cx}
                                y={padTop + gridHeight + 18}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="700"
                                fill="#334155"
                              >
                                {c + 1}
                              </text>
                            );
                          })}

                          {/* Horizontal Dashed Midpoint Line: (Tertinggi + Terendah) / 2 */}
                          <line
                            x1={padLeft}
                            y1={midY}
                            x2={padLeft + gridWidth}
                            y2={midY}
                            stroke="#000000"
                            strokeWidth="2.5"
                            strokeDasharray="8 6"
                            strokeLinecap="round"
                          />

                          {/* Solid Black Trend Work Curve */}
                          <polyline
                            fill="none"
                            stroke="#000000"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polylineStr}
                          />

                          {/* Node Dots on Each Column Peak */}
                          {linePoints.map((pt, idx) => (
                            <circle
                              key={idx}
                              cx={pt.x}
                              cy={pt.y}
                              r="3"
                              fill="#000000"
                            >
                              <title>{`Kolom ${pt.col}: ${pt.score} Jawaban`}</title>
                            </circle>
                          ))}

                        </svg>
                      );
                    })()}
                  </div>

                {renderPrintableFooter('Halaman 2')}
              </div>

                {/* Column Details Table & Detailed Equation Inspector */}
                <div style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  <h3 style={{ margin: '0 0 1rem 0', color: '#0F172A', fontSize: '1.1rem', fontWeight: 700 }}>
                    Rekapitulasi Pengerjaan Per Kolom (1–50)
                  </h3>
                  <div style={{ overflowX: 'auto', marginBottom: '1.5rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'center' }}>
                      <thead>
                        <tr style={{ background: '#F1F5F9', color: '#475569', borderBottom: '2px solid #CBD5E1' }}>
                          <th style={{ padding: '6px', minWidth: '80px' }}>Kolom</th>
                          {new Array(data?.perKolomDetails?.length || columnScores.length || 50).fill(0).map((_, i) => (
                            <th key={i} style={{ padding: '6px', minWidth: '28px' }}>K{i + 1}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                          <td style={{ padding: '6px', fontWeight: 700, background: '#F8FAFC', textAlign: 'left' }}>Dikerjakan</td>
                          {columnScores.map((s, i) => (
                            <td key={i} style={{ padding: '6px', fontWeight: 700 }}>{s}</td>
                          ))}
                        </tr>
                        <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                          <td style={{ padding: '6px', fontWeight: 700, background: '#F8FAFC', color: '#047857', textAlign: 'left' }}>Benar</td>
                          {data?.perKolomDetails ? data.perKolomDetails.map((k: any, i: number) => (
                            <td key={i} style={{ padding: '6px', color: '#047857', fontWeight: 600 }}>{k.benar}</td>
                          )) : new Array(columnScores.length || 50).fill(0).map((_, i) => <td key={i}>-</td>)}
                        </tr>
                        <tr>
                          <td style={{ padding: '6px', fontWeight: 700, background: '#F8FAFC', color: '#DC2626', textAlign: 'left' }}>Salah</td>
                          {data?.perKolomDetails ? data.perKolomDetails.map((k: any, i: number) => (
                            <td key={i} style={{ padding: '6px', color: '#DC2626', fontWeight: 600 }}>{k.salah}</td>
                          )) : new Array(columnScores.length || 50).fill(0).map((_, i) => <td key={i}>-</td>)}
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Rincian Transparan Soal & Jawaban (All 50 Columns Centered & Displayed Directly) */}
                  {canViewAnswerKeys ? (
                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>Rincian Transparan Soal & Jawaban (50 Kolom Centered)</span>
                          <span style={{ fontSize: '10px', background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', padding: '2px 8px', borderRadius: '4px', fontWeight: 600, textTransform: 'none' }}>Mode Superadmin: Kunci Terbuka</span>
                        </div>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748B' }}>
                          Geser horizontal untuk mengecek seluruh 50 kolom
                        </span>
                      </div>

                    <div style={{ width: '100%', overflowX: 'auto', paddingBottom: '10px' }}>
                      <div style={{ display: 'flex', gap: '12px', minWidth: 'max-content' }}>
                        {new Array(50).fill(0).map((_, c) => {
                          const colIdx = c;
                          const details = data?.perKolomDetails?.[colIdx];
                          const colDigits: number[] = (Array.isArray(details?.digits) && details.digits.length > 0)
                            ? details.digits 
                            : (OFFICIAL_KRAEPELIN_MATRIX[colIdx] || []);
                          const userAnsList: (number | null)[] = Array.isArray(details?.userAnswers) ? details.userAnswers : [];
                          const dikerjakan = details?.dikerjakan || columnScores[c] || 0;
                          
                          let calculatedBenar = 0;
                          let calculatedSalah = 0;
                          if (dikerjakan > 0) {
                            for (let pi = 0; pi < dikerjakan; pi++) {
                              const ansVal = userAnsList[pi];
                              const exp = (colDigits[pi] !== undefined && colDigits[pi + 1] !== undefined)
                                ? (colDigits[pi] + colDigits[pi + 1]) % 10
                                : null;
                              if (ansVal !== null && ansVal !== undefined && exp !== null) {
                                if (ansVal === exp) calculatedBenar++;
                                else calculatedSalah++;
                              }
                            }
                          }
                          const benar = (details?.benar !== undefined && details?.benar !== null) ? details.benar : calculatedBenar;
                          const salah = (details?.salah !== undefined && details?.salah !== null) ? details.salah : calculatedSalah;

                          return (
                            <div
                              key={c}
                              style={{
                                width: '185px',
                                flexShrink: 0,
                                background: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                borderRadius: '10px',
                                padding: '10px 8px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                              }}
                            >
                              {/* Header Kolom Centered */}
                              <div style={{ fontSize: '13px', fontWeight: 900, color: '#0F172A', marginBottom: '2px' }}>
                                Kolom {c + 1}
                              </div>
                              <div style={{ fontSize: '10px', fontWeight: 700, marginBottom: '8px', display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                <span style={{ color: '#0F172A' }}>{dikerjakan} Jwb</span> •
                                <span style={{ color: '#047857' }}>{benar} B</span> •
                                <span style={{ color: '#DC2626' }}>{salah} S</span>
                              </div>

                              {/* Stack of Rows (Centered, bottom to top) */}
                              {dikerjakan === 0 ? (
                                <div style={{ padding: '14px 0', fontSize: '11px', color: '#94A3B8', fontStyle: 'italic' }}>
                                  Tidak dikerjakan
                                </div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', width: '100%' }}>
                                  {new Array(dikerjakan).fill(0).map((_, p) => {
                                    const uAns = userAnsList[p];
                                    const dBottom = colDigits[p];
                                    const dTop = colDigits[p + 1];
                                    const sum = (dBottom !== undefined && dTop !== undefined) ? dBottom + dTop : null;
                                    const expectedSum = sum !== null ? sum % 10 : null;
                                    const isCorrect = uAns !== null && uAns !== undefined && expectedSum !== null && uAns === expectedSum;

                                    return (
                                      <div
                                        key={p}
                                        style={{
                                          background: isCorrect ? '#ECFDF5' : '#FEF2F2',
                                          border: isCorrect ? '1px solid #A7F3D0' : '1px solid #FECACA',
                                          borderRadius: '6px',
                                          padding: '5px 4px',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          fontSize: '11px'
                                        }}
                                      >
                                        <div style={{ fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap' }}>
                                          {dTop} + {dBottom} = {sum} | Kunci: <strong style={{ color: '#0d9488' }}>{expectedSum}</strong>
                                        </div>
                                        <div style={{ marginTop: '2px', fontWeight: 900, color: isCorrect ? '#047857' : '#DC2626', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                                          <span>Jwb: <strong>{uAns !== null && uAns !== undefined ? uAns : '-'}</strong></span>
                                          <span>{isCorrect ? 'BENAR' : 'SALAH'}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : isClient ? null : (
                  <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                    <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                      🔒
                    </div>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
                        Rincian Kunci Penjumlahan Kraepelin Ditutup
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '2px', lineHeight: '1.4' }}>
                        Khusus role Tester dan Psikolog, rincian hitungan penjumlahan tiap digit ditutup demi kerahasiaan &amp; integritas alat tes. Ringkasan performa 50 kolom (kecepatan panker, ketelitian benar/salah, stabilitas grafik) di atas menampilkan evaluasi lengkap hasil tes.
                      </div>
                    </div>
                  </div>
                )}
                </div>

              </div>
            );
          })()
        ) : questions.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748B', background: '#F8FAFC', borderRadius: '8px' }}>
            {currentAnswers.length === 0 ? 'Peserta belum memiliki rekam jawaban untuk modul ini.' : 'Memuat susunan soal...'}
          </div>
        ) : selectedTest === 'MSDT' ? (
          <div>
            {/* MSDT 8x8 Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '0.5rem', marginBottom: '2rem' }}>
              {Array.from({ length: 64 }).map((_, i) => {
                const qNum = i + 1;
                const q = questions[i];
                const ans = currentAnswers.find((a: any) => a.questionId === q?.id);
                const answerLetter = ans ? ans.selectedOption : '-';
                return (
                  <div key={i} style={{ 
                    background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', 
                    padding: '0.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column' 
                  }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748B' }}>{qNum}</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1E293B' }}>{answerLetter}</div>
                  </div>
                );
              })}
            </div>

            {/* Rekapitulasi Tabel */}
            <div style={{ overflowX: 'auto', marginBottom: '2rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #E2E8F0', textAlign: 'center' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC' }}>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Baris</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 1 (A)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 2 (B)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 3 (C)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 4 (D)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 5 (E)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 6 (F)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 7 (G)</th>
                    <th style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>Col 8 (H)</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const ansMap: Record<number, string> = {};
                    currentAnswers.forEach((a: any) => {
                      const idx = questions.findIndex((q: any) => q.id === a.questionId);
                      if (idx !== -1) ansMap[idx + 1] = a.selectedOption;
                    });
                    
                    const dimA = [0, 0, 0, 0, 0, 0, 0, 0];
                    const dimB = [0, 0, 0, 0, 0, 0, 0, 0];
                    const koreksi = [1, 2, 1, 0, 3, -1, 0, -4];
                    const jumlah = [0, 0, 0, 0, 0, 0, 0, 0];

                    for (let x = 1; x <= 8; x++) {
                      // A horizontal (Row)
                      for (let col = 1; col <= 8; col++) {
                        if (ansMap[(x - 1) * 8 + col] === 'A') dimA[x - 1]++;
                      }
                      // B vertical (Column)
                      for (let row = 1; row <= 8; row++) {
                        if (ansMap[(row - 1) * 8 + x] === 'B') dimB[x - 1]++;
                      }
                      jumlah[x - 1] = dimA[x - 1] + dimB[x - 1] + koreksi[x - 1];
                    }

                    const toScore = jumlah[2] + jumlah[3] + jumlah[6] + jumlah[7];
                    const roScore = jumlah[1] + jumlah[3] + jumlah[5] + jumlah[7];
                    const eScore = jumlah[4] + jumlah[5] + jumlah[6] + jumlah[7];

                    const toHigh = toScore >= 34;
                    const roHigh = roScore >= 34;
                    const eHigh = eScore >= 34;

                    let managementStyle = "Deserter";
                    if (toHigh && roHigh && eHigh) managementStyle = "Executive";
                    else if (toHigh && roHigh && !eHigh) managementStyle = "Compromiser";
                    else if (toHigh && !roHigh && eHigh) managementStyle = "Benevolent Autocrat";
                    else if (toHigh && !roHigh && !eHigh) managementStyle = "Autocrat";
                    else if (!toHigh && roHigh && eHigh) managementStyle = "Developer";
                    else if (!toHigh && roHigh && !eHigh) managementStyle = "Missionary";
                    else if (!toHigh && !roHigh && eHigh) managementStyle = "Bureaucrat";
                    else if (!toHigh && !roHigh && !eHigh) managementStyle = "Deserter";
                                        return (
                                          <>
                        <tr>
                          <td style={{ border: '1px solid #E2E8F0', padding: '0.75rem', fontWeight: 600 }}>A</td>
                          {dimA.map((val, i) => <td key={i} style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>{val}</td>)}
                        </tr>
                        <tr>
                          <td style={{ border: '1px solid #E2E8F0', padding: '0.75rem', fontWeight: 600 }}>B</td>
                          {dimB.map((val, i) => <td key={i} style={{ border: '1px solid #E2E8F0', padding: '0.75rem' }}>{val}</td>)}
                        </tr>
                        <tr style={{ background: '#F8FAFC' }}>
                          <td style={{ border: '1px solid #E2E8F0', padding: '0.75rem', fontWeight: 600, color: '#64748B' }}>KOREKSI</td>
                          {koreksi.map((val, i) => <td key={i} style={{ border: '1px solid #E2E8F0', padding: '0.75rem', color: '#64748B' }}>{val > 0 ? `+${val}` : val}</td>)}
                        </tr>
                        <tr>
                          <td style={{ border: '1px solid #E2E8F0', padding: '0.75rem', fontWeight: 700, background: '#E2E8F0' }}>JUMLAH</td>
                          {jumlah.map((val, i) => <td key={i} style={{ border: '1px solid #E2E8F0', padding: '0.75rem', fontWeight: 700, background: '#E2E8F0' }}>{val}</td>)}
                        </tr>
                      </>
                    );
                  })()}
                </tbody>
              </table>
            </div>

            {/* Perhitungan TO, RO, E */}
            {(() => {
              const ansMap: Record<number, string> = {};
              currentAnswers.forEach((a: any) => {
                const idx = questions.findIndex((q: any) => q.id === a.questionId);
                if (idx !== -1) ansMap[idx + 1] = a.selectedOption;
              });
              
              const dimA = [0, 0, 0, 0, 0, 0, 0, 0];
              const dimB = [0, 0, 0, 0, 0, 0, 0, 0];
              const koreksi = [1, 2, 1, 0, 3, -1, 0, -4];
              const jumlah = [0, 0, 0, 0, 0, 0, 0, 0];

              for (let x = 1; x <= 8; x++) {
                // A horizontal (Row)
                for (let col = 1; col <= 8; col++) {
                  if (ansMap[(x - 1) * 8 + col] === 'A') dimA[x - 1]++;
                }
                // B vertical (Column)
                for (let row = 1; row <= 8; row++) {
                  if (ansMap[(row - 1) * 8 + x] === 'B') dimB[x - 1]++;
                }
                jumlah[x - 1] = dimA[x - 1] + dimB[x - 1] + koreksi[x - 1];
              }

              const toScore = jumlah[2] + jumlah[3] + jumlah[6] + jumlah[7];
              const roScore = jumlah[1] + jumlah[3] + jumlah[5] + jumlah[7];
              const eScore = jumlah[4] + jumlah[5] + jumlah[6] + jumlah[7];

              const toHigh = toScore >= 34;
              const roHigh = roScore >= 34;
              const eHigh = eScore >= 34;

              let managementStyle = "Deserter";
              if (toHigh && roHigh && eHigh) managementStyle = "Executive";
              else if (toHigh && roHigh && !eHigh) managementStyle = "Compromiser";
              else if (toHigh && !roHigh && eHigh) managementStyle = "Benevolent Autocrat";
              else if (toHigh && !roHigh && !eHigh) managementStyle = "Autocrat";
              else if (!toHigh && roHigh && eHigh) managementStyle = "Developer";
              else if (!toHigh && roHigh && !eHigh) managementStyle = "Missionary";
              else if (!toHigh && !roHigh && eHigh) managementStyle = "Bureaucrat";
              else if (!toHigh && !roHigh && !eHigh) managementStyle = "Deserter";
              return (
                <div id="printable-test-card" style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', marginBottom: '2rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  {renderPrintableHeader()}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '8px', padding: '1rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.85rem', color: '#1E3A8A', fontWeight: 600, marginBottom: '0.5rem' }}>TO (Task Orientation)</div>
                      <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1D4ED8' }}>{toScore}</div>
                      <div style={{ fontSize: '0.75rem', color: '#3B82F6', marginTop: '0.25rem' }}>Col 3 + 4 + 7 + 8</div>
                    </div>
                    <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '1rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.85rem', color: '#14532D', fontWeight: 600, marginBottom: '0.5rem' }}>RO (Relationship)</div>
                      <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#15803D' }}>{roScore}</div>
                      <div style={{ fontSize: '0.75rem', color: '#22C55E', marginTop: '0.25rem' }}>Col 2 + 4 + 6 + 8</div>
                    </div>
                    <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '1rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.85rem', color: '#7F1D1D', fontWeight: 600, marginBottom: '0.5rem' }}>E (Effectiveness)</div>
                      <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#B91C1C' }}>{eScore}</div>
                      <div style={{ fontSize: '0.75rem', color: '#EF4444', marginTop: '0.25rem' }}>Col 5 + 6 + 7 + 8</div>
                    </div>
                    <div style={{ background: '#F8FAFC', border: '2px dashed #94A3B8', borderRadius: '8px', padding: '1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <div style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 600, marginBottom: '0.5rem' }}>Kesimpulan Gaya Dominan</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A' }}>{managementStyle}</div>
                    </div>
                  </div>
                  {renderPrintableFooter()}
                </div>
              );
            })()}

          </div>
        ) : selectedTest === 'DISC' ? (
          (() => {
            let dM = 0, iM = 0, sM = 0, cM = 0;
            let dL = 0, iL = 0, sL = 0, cL = 0;

            questions.forEach((q, idx) => {
              const ans = currentAnswers.find((a: any) => a.questionId === q.id);
              if (ans) {
                try {
                  const parsed = JSON.parse(ans.selectedOption);
                  const qNum = idx + 1;
                  if (discScoringKeys[qNum]) {
                    const mappedMost = discScoringKeys[qNum].most[parsed.most];
                    if (mappedMost === 'D') dM++;
                    if (mappedMost === 'I') iM++;
                    if (mappedMost === 'S') sM++;
                    if (mappedMost === 'C') cM++;
                    
                    const mappedLeast = discScoringKeys[qNum].least[parsed.least];
                    if (mappedLeast === 'D') dL++;
                    if (mappedLeast === 'I') iL++;
                    if (mappedLeast === 'S') sL++;
                    if (mappedLeast === 'C') cL++;
                  }
                } catch(e) {}
              }
            });

            const diffD = dM - dL;
            const diffI = iM - iL;
            const diffS = sM - sL;
            const diffC = cM - cL;

            const scaleD = getDiscScale('D', diffD);
            const scaleI = getDiscScale('I', diffI);
            const scaleS = getDiscScale('S', diffS);
            const scaleC = getDiscScale('C', diffC);

            const getSvgY = (metric: string, score: number) => {
              return mapScoreToYPercent(metric, score);
            };

            const mostPoints = `12.5,${getSvgY('DM', dM)} 37.5,${getSvgY('IM', iM)} 62.5,${getSvgY('SM', sM)} 87.5,${getSvgY('CM', cM)}`;
            const leastPoints = `12.5,${getSvgY('DL', dL)} 37.5,${getSvgY('IL', iL)} 62.5,${getSvgY('SL', sL)} 87.5,${getSvgY('CL', cL)}`;
            const changePoints = `12.5,${getSvgY('DC', diffD)} 37.5,${getSvgY('IC', diffI)} 62.5,${getSvgY('SC', diffS)} 87.5,${getSvgY('CC', diffC)}`;

            const bgScores: Record<string, { m: string; s: (number | string)[] }[]> = {
              MOST: [
                { m: 'DM', s: [21, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 1, 0] },
                { m: 'IM', s: [19, 11, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] },
                { m: 'SM', s: [20, 14, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] },
                { m: 'CM', s: [17, 13, 11, 9, 8, 7, 6, 4, 3, 2, 1, 0] }
              ],
              LEAST: [
                { m: 'DL', s: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20] },
                { m: 'IL', s: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 19] },
                { m: 'SL', s: [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 19] },
                { m: 'CL', s: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17] }
              ],
              CHANGE: [
                { m: 'DC', s: ['+21', '+18', '+15', '+14', '+13', '+12', '+10', '+9', '+8', '+7', '+5', '+3', '+1', '0', '-2', '-3', '-4', '-6', '-7', '-9', '-10', '-11', '-12', '-16', '-20'] },
                { m: 'IC', s: ['+18', '+10', '+8', '+7', '+6', '+5', '+4', '+3', '+2', '+1', '0', '-1', '-2', '-3', '-4', '-5', '-6', '-7', '-8', '-9', '-10', '-18'] },
                { m: 'SC', s: ['+20', '+15', '+11', '+10', '+9', '+8', '+7', '+5', '+4', '+3', '+2', '+1', '0', '-1', '-2', '-3', '-4', '-6', '-7', '-8', '-9', '-10', '-15', '-18'] },
                { m: 'CC', s: ['+17', '+10', '+6', '+5', '+4', '+3', '+2', '+1', '0', '-1', '-2', '-3', '-4', '-5', '-6', '-7', '-8', '-9', '-10', '-13', '-15', '-19', '-22'] }
              ]
            };

            const graphMeta = {
              MOST: { num: 'Graph 1', badge: 'MOST', sub: 'Mask, Public Self', stroke: '#2563EB' },
              LEAST: { num: 'Graph 2', badge: 'LEAST', sub: 'Core, Private Self', stroke: '#DC2626' },
              CHANGE: { num: 'Graph 3', badge: 'CHANGE', sub: 'Mirror, Perceived Self', stroke: '#16A34A' }
            };

            const drawGraph = (points: string, graphType: 'MOST' | 'LEAST' | 'CHANGE', scales?: number[]) => {
              const meta = graphMeta[graphType];
              const color = meta.stroke;
              const parsedPoints = points ? points.split(' ').filter(Boolean).map(p => {
                const [x, y] = p.split(',').map(Number);
                return { x: isNaN(x) ? 0 : x, y: isNaN(y) ? 50 : y };
              }) : [];

              return (
                <div style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                  {/* Header */}
                  <div style={{ textAlign: 'center', marginBottom: '0.75rem' }}>
                    <div style={{ fontSize: '15px', color: '#0F172A', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 600 }}>{meta.num}</span>
                      <span style={{ background: '#000', color: '#fff', padding: '2px 8px', borderRadius: '3px', fontWeight: 800, fontSize: '13px', letterSpacing: '0.5px' }}>
                        {meta.badge}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px', fontStyle: 'italic' }}>
                      {meta.sub}
                    </div>
                    
                    {/* D I S C Black badges above columns - flex aligned with plot area */}
                    <div style={{ display: 'flex', width: '100%', margin: '10px 0 6px 0' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', flex: 1 }}>
                        {['D', 'I', 'S', 'C'].map((char) => (
                          <div key={char} style={{ display: 'flex', justifyContent: 'center' }}>
                            <span style={{ 
                              background: '#000', 
                              color: '#fff', 
                              width: '24px', 
                              height: '24px', 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center', 
                              fontWeight: 900, 
                              fontSize: '13px',
                              borderRadius: '3px'
                            }}>
                              {char}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div style={{ width: '26px', flexShrink: 0 }} />
                    </div>
                  </div>
                  
                  {/* The Grid Box: Flex container separating plot area and scale column */}
                  <div style={{ display: 'flex', width: '100%', height: '820px', border: '2px solid #000', background: '#FAFAFA' }}>
                     
                     {/* 1. Exactly 4 Equal Columns Plot Area (flex: 1) */}
                     <div style={{ position: 'relative', flex: 1, height: '100%', overflow: 'hidden' }}>

                       {/* Background Horizontal Grid Lines */}
                       <div style={{ position: 'absolute', top: '0%', left: 0, right: 0, borderTop: '2px solid #000' }}></div>
                       <div style={{ position: 'absolute', top: '12.5%', left: 0, right: 0, borderTop: '1px dotted #64748B' }}></div>
                       <div style={{ position: 'absolute', top: '25%', left: 0, right: 0, borderTop: '1.5px dashed #334155' }}></div>
                       <div style={{ position: 'absolute', top: '37.5%', left: 0, right: 0, borderTop: '1px dotted #64748B' }}></div>
                       <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, borderTop: '2.5px solid #000' }}></div>
                       <div style={{ position: 'absolute', top: '62.5%', left: 0, right: 0, borderTop: '1px dotted #64748B' }}></div>
                       <div style={{ position: 'absolute', top: '75%', left: 0, right: 0, borderTop: '1.5px dashed #334155' }}></div>
                       <div style={{ position: 'absolute', top: '87.5%', left: 0, right: 0, borderTop: '1px dotted #64748B' }}></div>
                       <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, borderTop: '2px solid #000' }}></div>

                       {/* Vertical column dividers */}
                       <div style={{ position: 'absolute', top: 0, bottom: 0, left: '25%', borderLeft: '1px solid #CBD5E1' }}></div>
                       <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', borderLeft: '1px solid #CBD5E1' }}></div>
                       <div style={{ position: 'absolute', top: 0, bottom: 0, left: '75%', borderLeft: '1px solid #CBD5E1' }}></div>

                       {/* Background Numbers */}
                       {bgScores[graphType].map((col, cIdx) => (
                         <div key={cIdx}>
                           {col.s.map((s, sIdx) => {
                              const numVal = typeof s === 'string' ? parseFloat(s.replace('+', '')) : s;
                              const yPerc = mapScoreToYPercent(col.m, numVal);
                              const xPerc = [12.5, 37.5, 62.5, 87.5][cIdx];
                              return (
                                <div key={sIdx} style={{
                                  position: 'absolute',
                                  left: `${xPerc}%`,
                                  top: `${yPerc}%`,
                                  transform: 'translate(-50%, -50%)',
                                  fontSize: '0.66rem',
                                  fontWeight: 600,
                                  color: '#64748B',
                                  pointerEvents: 'none',
                                  zIndex: 1
                                }}>
                                  {s}
                                </div>
                              );
                           })}
                         </div>
                       ))}

                       {/* The dynamic chart line and dots together in the exact same SVG */}
                       <svg
                         className="disc-trend-svg"
                         data-points={points}
                         data-color={color}
                         style={{
                           position: 'absolute',
                           top: 0,
                           left: 0,
                           width: '100%',
                           height: '100%',
                           overflow: 'visible',
                           zIndex: 10
                         }}
                       >
                         {/* Connecting Line Segments */}
                         {parsedPoints.slice(0, -1).map((pt, idx) => {
                           const nextPt = parsedPoints[idx + 1];
                           return (
                             <line
                               key={`line-${idx}`}
                               x1={`${pt.x}%`}
                               y1={`${pt.y}%`}
                               x2={`${nextPt.x}%`}
                               y2={`${nextPt.y}%`}
                               stroke={color}
                               strokeWidth="3"
                               strokeLinecap="round"
                             />
                           );
                         })}

                         {/* Circular Dots */}
                         {parsedPoints.map((pt, idx) => (
                           <circle
                             key={`circle-${idx}`}
                             cx={`${pt.x}%`}
                             cy={`${pt.y}%`}
                             r="6.5"
                             fill={color}
                             stroke="#FFFFFF"
                             strokeWidth="2.5"
                           />
                         ))}
                       </svg>
                     </div>

                     {/* 2. Dedicated Scale Column on the Right (26px) */}
                     <div style={{ position: 'relative', width: '26px', height: '100%', borderLeft: '1px solid #CBD5E1', background: '#F8FAFC', flexShrink: 0 }}>
                       {[
                         { top: '0%', text: '8', bold: 800, size: '0.75rem' },
                         { top: '12.5%', text: '6', bold: 700, size: '0.72rem' },
                         { top: '25%', text: '4', bold: 800, size: '0.75rem' },
                         { top: '37.5%', text: '2', bold: 700, size: '0.72rem' },
                         { top: '50%', text: '0', bold: 900, size: '0.8rem' },
                         { top: '62.5%', text: '-2', bold: 700, size: '0.72rem' },
                         { top: '75%', text: '-4', bold: 800, size: '0.75rem' },
                         { top: '87.5%', text: '-6', bold: 700, size: '0.72rem' },
                         { top: '100%', text: '-8', bold: 800, size: '0.75rem' },
                       ].map((item, idx) => (
                         <div key={idx} style={{
                           position: 'absolute',
                           top: item.top,
                           left: 0,
                           right: 0,
                           transform: 'translateY(-50%)',
                           textAlign: 'center',
                           fontSize: item.size,
                           color: '#0F172A',
                           fontWeight: item.bold
                         }}>
                           {item.text}
                         </div>
                       ))}
                     </div>
                  </div>
                  
                  {scales && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', marginTop: '16px', gap: '8px' }}>
                      <div style={{ textAlign: 'center', background: '#F8FAFC', padding: '6px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>SKALA D</div>
                        <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#0F172A' }}>{scales[0]}</div>
                      </div>
                      <div style={{ textAlign: 'center', background: '#F8FAFC', padding: '6px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>SKALA I</div>
                        <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#0F172A' }}>{scales[1]}</div>
                      </div>
                      <div style={{ textAlign: 'center', background: '#F8FAFC', padding: '6px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>SKALA S</div>
                        <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#0F172A' }}>{scales[2]}</div>
                      </div>
                      <div style={{ textAlign: 'center', background: '#F8FAFC', padding: '6px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>SKALA C</div>
                        <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#0F172A' }}>{scales[3]}</div>
                      </div>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div style={{ animation: 'fadeIn 0.3s ease-in-out', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {/* 1. PDF Container: Hanya 3 Grafik Saja (Landscape Single-Page, Tidak Terbelah) */}
                <div id="printable-disc-graphs" style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  {renderPrintableHeader('Grafik Kepribadian 3 Cermin')}

                  <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                    <h3 style={{ margin: 0, color: '#0F172A', fontSize: '1.25rem', fontWeight: 800 }}>
                      Grafik Kepribadian DISC
                    </h3>
                    <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '0.85rem' }}>
                      Perbandingan Graph 1 (Mask, Public Self), Graph 2 (Core, Private Self), dan Graph 3 (Mirror, Perceived Self).
                    </p>
                  </div>

                  {/* 3 Grafik Berdampingan 3 Kolom Sesuai Tampilan Website */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem', width: '100%' }}>
                    {drawGraph(mostPoints, 'MOST')}
                    {drawGraph(leastPoints, 'LEAST')}
                    {drawGraph(changePoints, 'CHANGE', [scaleD, scaleI, scaleS, scaleC])}
                  </div>

                  {renderPrintableFooter()}
                </div>

                {/* 2. Rekapitulasi Skor Mentah Table (Tampil di web screen saja, tidak masuk PDF download) */}
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem' }}>
                  <h3 style={{ margin: '0 0 1rem 0', color: '#1E293B', fontSize: '1.1rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Rekapitulasi Skor Mentah (Web Inspector)
                  </h3>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', background: 'white', borderRadius: '8px', overflow: 'hidden', minWidth: '400px' }}>
                      <thead>
                        <tr style={{ background: '#F1F5F9', color: '#475569', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
                          <th style={{ padding: '16px', border: '1px solid #E2E8F0' }}>Dimensi</th>
                          <th style={{ padding: '16px', border: '1px solid #E2E8F0' }}>Mask Publik (Most)</th>
                          <th style={{ padding: '16px', border: '1px solid #E2E8F0' }}>Inti Diri (Least)</th>
                          <th style={{ padding: '16px', border: '1px solid #E2E8F0' }}>Cermin Diri (Change)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '800', color: '#DC2626', fontSize: '1.1rem' }}>D</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{dM}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{dL}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{diffD}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '800', color: '#EAB308', fontSize: '1.1rem' }}>I</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{iM}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{iL}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{diffI}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '800', color: '#16A34A', fontSize: '1.1rem' }}>S</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{sM}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{sL}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{diffS}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '800', color: '#2563EB', fontSize: '1.1rem' }}>C</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{cM}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{cL}</td>
                          <td style={{ padding: '16px', border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '1.1rem' }}>{diffC}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 3. Lembar Jawaban Detail (Tampil di web screen saja) */}
                {renderQuestionAnswersGrid()}
              </div>
            );
          })()
        ) : selectedTest.startsWith('PAPI') ? (
          (() => {
            const scores: Record<string, number> = { N: 0, G: 0, A: 0, L: 0, P: 0, I: 0, T: 0, V: 0, X: 0, S: 0, B: 0, O: 0, R: 0, D: 0, C: 0, Z: 0, E: 0, K: 0, F: 0, W: 0 };
            
            questions.forEach((q, idx) => {
              const ans = currentAnswers.find((a: any) => a.questionId === q.id);
              if (ans) {
                try {
                  const parsed = JSON.parse(ans.selectedOption);
                  const qNum = idx + 1;
                  if (papiScoringKeys[qNum]) {
                    let choice = '';
                    if (parsed === 'A' || parsed === 'B') choice = parsed;
                    else if (parsed.answer) choice = parsed.answer;
                    else if (parsed.selectedOption) choice = parsed.selectedOption;
                    else if (typeof parsed === 'string') choice = parsed;

                    if (choice === 'A' && papiScoringKeys[qNum].A) {
                      scores[papiScoringKeys[qNum].A]++;
                    } else if (choice === 'B' && papiScoringKeys[qNum].B) {
                      scores[papiScoringKeys[qNum].B]++;
                    }
                  }
                } catch(e) {
                  const qNum = idx + 1;
                  const choice = ans.selectedOption;
                  if (papiScoringKeys[qNum]) {
                    if (choice === 'A' && papiScoringKeys[qNum].A) scores[papiScoringKeys[qNum].A]++;
                    else if (choice === 'B' && papiScoringKeys[qNum].B) scores[papiScoringKeys[qNum].B]++;
                  }
                }
              }
            });

            const papiClusters = [
              { name: 'Work Direction', traits: ['N', 'G', 'A'], color: '#0D9488' },
              { name: 'Leadership', traits: ['L', 'P', 'I'], color: '#DC2626' },
              { name: 'Activity', traits: ['T', 'V'], color: '#D97706' },
              { name: 'Social Nature', traits: ['X', 'S', 'B', 'O'], color: '#059669' },
              { name: 'Work Style', traits: ['R', 'D', 'C'], color: '#7C3AED' },
              { name: 'Temperament', traits: ['Z', 'E', 'K'], color: '#DB2777' },
              { name: 'Followership', traits: ['F', 'W'], color: '#4B5563' }
            ];

            const size = 800;
            const center = size / 2;
            const radarMax = 220; 
            
            const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
              const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
              return {
                x: cx + (r * Math.cos(angleInRadians)),
                y: cy + (r * Math.sin(angleInRadians))
              };
            };

            const describeArc = (cx: number, cy: number, innerRadius: number, outerRadius: number, startAngle: number, endAngle: number) => {
              const p1 = polarToCartesian(cx, cy, outerRadius, startAngle);
              const p2 = polarToCartesian(cx, cy, outerRadius, endAngle);
              const p3 = polarToCartesian(cx, cy, innerRadius, endAngle);
              const p4 = polarToCartesian(cx, cy, innerRadius, startAngle);
              const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
              return [
                "M", p1.x, p1.y,
                "A", outerRadius, outerRadius, 0, largeArcFlag, 1, p2.x, p2.y,
                "L", p3.x, p3.y,
                "A", innerRadius, innerRadius, 0, largeArcFlag, 0, p4.x, p4.y,
                "Z"
              ].join(" ");
            };
            
            const getTextPath = (cx: number, cy: number, radius: number, startAngle: number, endAngle: number) => {
              const midAngle = (startAngle + endAngle) / 2;
              const isBottom = midAngle > 90 && midAngle < 270;
              if (isBottom) {
                const p1 = polarToCartesian(cx, cy, radius, endAngle);
                const p2 = polarToCartesian(cx, cy, radius, startAngle);
                const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
                return `M ${p1.x} ${p1.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${p2.x} ${p2.y}`;
              } else {
                const p1 = polarToCartesian(cx, cy, radius, startAngle);
                const p2 = polarToCartesian(cx, cy, radius, endAngle);
                const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
                return `M ${p1.x} ${p1.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${p2.x} ${p2.y}`;
              }
            };

            const getCoordinatesForValue = (trait: string, value: number, index: number) => {
              const angle = index * 18 + 9;
              const isReverse = ['Z', 'E', 'K'].includes(trait);
              const r = isReverse ? ((9 - value) / 9) * radarMax : (value / 9) * radarMax;
              return polarToCartesian(center, center, r, angle);
            };

            const categories = [
              { name: 'ARAH KERJA', start: 0, end: 54, color: '#DC2626' },
              { name: 'KEPEMIMPINAN', start: 54, end: 108, color: '#C026D3' },
              { name: 'AKTIFITAS', start: 108, end: 144, color: '#0D9488' },
              { name: 'PERGAULAN', start: 144, end: 216, color: '#06B6D4' },
              { name: 'GAYA KERJA', start: 216, end: 270, color: '#10B981' },
              { name: 'SIFAT', start: 270, end: 324, color: '#EAB308' },
              { name: 'KETAATAN', start: 324, end: 360, color: '#F97316' },
            ];
            
            const papiWheel = [
              { trait: 'N', label: ['Menyelesaikan', 'Tugas Pribadi'] },
              { trait: 'G', label: ['Peranan Sbg', 'Pekerja Keras'] },
              { trait: 'A', label: ['Hasrat untuk', 'Berprestasi'] },
              { trait: 'L', label: ['Peranan Sbg', 'Pemimpin'] },
              { trait: 'P', label: ['Mengendalikan', 'Orang Lain'] },
              { trait: 'I', label: ['Mudah Membuat', 'Keputusan'] },
              { trait: 'T', label: ['Tempo Kerja'] },
              { trait: 'V', label: ['Stamina'] },
              { trait: 'S', label: ['Pergaulan', 'Luas'] },
              { trait: 'B', label: ['Kebutuhan', 'Terhadap', 'Kelompok'] },
              { trait: 'O', label: ['Kebutuhan utk', 'Mendekati', 'dan Menyayangi'] },
              { trait: 'X', label: ['Mendapatkan', 'Perhatian'] },
              { trait: 'C', label: ['Suka Pekerjaan', 'yang Teratur'] },
              { trait: 'D', label: ['Suka Pekerjaan', 'yang Terperinci'] },
              { trait: 'R', label: ['Tipe Teoritis'] },
              { trait: 'Z', label: ['Hasrat untuk', 'Berubah'] },
              { trait: 'E', label: ['Pengendalian', 'Emosi'] },
              { trait: 'K', label: ['Agresifitas'] },
              { trait: 'F', label: ['Dukungan', 'utk Atasan'] },
              { trait: 'W', label: ['Kebutuhan utk', 'Taat Aturan', 'dan Arahan'] },
            ];

            const polygonPoints = papiWheel.map((item, i) => {
              const pos = getCoordinatesForValue(item.trait, scores[item.trait] || 0, i);
              return `${pos.x},${pos.y}`;
            }).join(' ');

            return (
              <div style={{ animation: 'fadeIn 0.3s ease-in-out', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {/* Page 1: Cakram PAPI */}
                <div id="printable-papi-page-1" style={{ background: 'white', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  {renderPrintableHeader('Diagram Cakram Profil', 'Hal. 1 / 2')}

                  <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ margin: 0, color: '#0F172A', fontSize: '1.25rem', fontWeight: 800 }}>
                      Diagram Cakram Profil PAPI Kostick
                    </h3>
                    <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '0.85rem' }}>
                      Pemetaan 20 dimensi kebutuhan (needs) dan peran (roles) dalam 7 klaster dinamika kerja.
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', overflowX: 'auto', padding: '0.5rem 0' }}>
                    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible', fontFamily: 'sans-serif', maxWidth: '100%', height: 'auto' }}>
                      <defs>
                        {categories.map((cat, i) => (
                          <path key={`path-${i}`} id={`catPath-${i}`} d={getTextPath(center, center, 360, cat.start, cat.end)} fill="none" />
                        ))}
                      </defs>

                      {/* Categories Outer Band */}
                      {categories.map((cat, i) => (
                        <g key={`cat-${i}`}>
                          <path d={describeArc(center, center, 340, 380, cat.start, cat.end)} fill={cat.color} stroke="white" strokeWidth="2" />
                          <text fill="white" fontSize="18" fontWeight="800" letterSpacing="1">
                            <textPath href={`#catPath-${i}`} startOffset="50%" textAnchor="middle" dominantBaseline="middle">
                              {cat.name}
                            </textPath>
                          </text>
                        </g>
                      ))}

                      {/* Letter Band */}
                      {papiWheel.map((item, i) => {
                        const angle = i * 18;
                        let catIdx = 0;
                        categories.forEach((c, cidx) => { if (angle >= c.start && angle < c.end) catIdx = cidx; });
                        const isLightGreen = catIdx % 2 !== 0;
                        const greenColor = isLightGreen ? '#A3E635' : '#65A30D';
                        const textPos = polarToCartesian(center, center, 320, angle + 9);
                        
                        return (
                          <g key={`letter-${i}`}>
                            <path d={describeArc(center, center, 300, 340, angle, angle + 18)} fill={greenColor} stroke="white" strokeWidth="2" />
                            <text x={textPos.x} y={textPos.y} fill="white" fontSize="24" fontWeight="900" textAnchor="middle" dominantBaseline="middle">
                              {item.trait}
                            </text>
                          </g>
                        );
                      })}

                      {/* Description Band */}
                      {papiWheel.map((item, i) => {
                        const angle = i * 18;
                        const midAngle = angle + 9;
                        const textPos = polarToCartesian(center, center, 260, midAngle);
                        const isBottom = midAngle > 90 && midAngle < 270;
                        const rotAngle = isBottom ? midAngle - 180 : midAngle;
                        
                        return (
                          <g key={`desc-${i}`}>
                            <path d={describeArc(center, center, 220, 300, angle, angle + 18)} fill="#FEF9C3" stroke="white" strokeWidth="2" />
                            <g transform={`translate(${textPos.x}, ${textPos.y}) rotate(${rotAngle})`}>
                              {item.label.map((line, lidx) => (
                                <text key={lidx} y={(lidx - (item.label.length - 1)/2) * 12} fill="#475569" fontSize="9" fontWeight="700" textAnchor="middle" dominantBaseline="middle">
                                  {line}
                                </text>
                              ))}
                            </g>
                          </g>
                        );
                      })}

                      {/* Radar Area & Concentric Circles */}
                      <circle cx={center} cy={center} r={radarMax} fill="white" />
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((val) => {
                        return (
                          <circle key={`rad-${val}`} cx={center} cy={center} r={(val / 9) * radarMax} fill="none" stroke={val === 9 ? '#94A3B8' : '#E2E8F0'} strokeWidth={val === 9 ? 2 : 1} strokeDasharray={val === 9 ? '0' : '4 4'} />
                        );
                      })}

                      {/* Radar Spokes & Values */}
                      {papiWheel.map((item, i) => {
                        const angle = i * 18 + 9;
                        const edgePos = polarToCartesian(center, center, radarMax, angle);
                        const isReverse = ['Z', 'E', 'K'].includes(item.trait);
                        
                        return (
                          <g key={`spoke-${i}`}>
                            <line x1={center} y1={center} x2={edgePos.x} y2={edgePos.y} stroke="#E2E8F0" strokeWidth="1" />
                            
                            {/* Draw numbers 1-9 along the spoke */}
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(val => {
                              const scoreVal = isReverse ? (9 - val) : val;
                              const pos = polarToCartesian(center, center, (val / 9) * radarMax, angle);
                              const textRot = (angle > 90 && angle < 270) ? angle - 180 : angle;
                              return (
                                <g key={`val-${val}`} transform={`translate(${pos.x}, ${pos.y}) rotate(${textRot})`}>
                                  <rect x="-4" y="-6" width="8" height="12" fill="white" opacity="0.7" />
                                  <text fill="#64748B" fontSize="9" fontWeight="600" textAnchor="middle" dominantBaseline="middle">
                                    {scoreVal}
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })}
                      <circle cx={center} cy={center} r="2" fill="#1E293B" />

                      {/* Data Polygon with Teal accent */}
                      <polygon points={polygonPoints} fill="rgba(13, 148, 136, 0.2)" stroke="#0D9488" strokeWidth="2.5" />
                      
                      {/* Data Points */}
                      {papiWheel.map((item, i) => {
                        const pos = getCoordinatesForValue(item.trait, scores[item.trait] || 0, i);
                        return (
                          <circle key={`dot-${i}`} cx={pos.x} cy={pos.y} r="5" fill="#0D9488" stroke="white" strokeWidth="2" />
                        );
                      })}
                    </svg>
                  </div>

                  {renderPrintableFooter('Halaman 1')}
                </div>

                {/* Page 2: Detail Skor PAPI Kostick (7 Klaster) */}
                <div id="printable-papi-page-2" style={{ background: 'white', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                  {renderPrintableHeader('Detail Skor 7 Klaster', 'Hal. 2 / 2')}

                  <div style={{ marginBottom: '1.25rem' }}>
                    <h3 style={{ margin: 0, color: '#0F172A', fontSize: '1.25rem', fontWeight: 800 }}>
                      Detail Skor PAPI Kostick (7 Klaster Aspek Kerja)
                    </h3>
                    <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '0.85rem' }}>
                      Distribusi perolehan skor skala 0-9 untuk masing-masing dimensi peran dan kebutuhan kerja.
                    </p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                    {papiClusters.map(cluster => (
                      <div key={cluster.name} style={{ background: '#F8FAFC', border: `1px solid ${cluster.color}40`, borderRadius: '12px', overflow: 'hidden' }}>
                        <div style={{ background: cluster.color, color: 'white', padding: '0.75rem 1rem', fontWeight: 700, fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          {cluster.name}
                        </div>
                        <div style={{ padding: '1rem' }}>
                          {cluster.traits.map(trait => (
                             <div key={trait} style={{ display: 'flex', alignItems: 'center', marginBottom: '0.75rem' }}>
                              <div style={{ width: '25px', fontWeight: 800, color: cluster.color }}>{trait}</div>
                              <div style={{ flex: 1, background: '#E2E8F0', height: '8px', borderRadius: '4px', margin: '0 1rem', position: 'relative' }}>
                                <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: `${(scores[trait] / 9) * 100}%`, background: cluster.color, borderRadius: '4px' }}></div>
                              </div>
                              <div style={{ width: '25px', textAlign: 'right', fontWeight: 700, color: '#334155' }}>{scores[trait]}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {renderPrintableFooter('Halaman 2')}
                </div>

                {/* Tabel Norma PAPI Kostick (Outside PDF, displayed on screen) */}
                {renderPapiNormTable()}

                {/* Rincian Lembar Jawaban (Outside PDF, displayed on screen) */}
                {renderQuestionAnswersGrid()}
              </div>
            );
          })()
        ) : (
          <div>
            {/* Executive Result Section (Captured into PDF) */}
            <div id="printable-test-card" style={{ background: '#FFFFFF', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E2E8F0', marginBottom: '2rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              {renderPrintableHeader()}

              {(() => {
                let rawScore = 0;
                questions.forEach(q => {
                  const ans = currentAnswers.find((a: any) => a.questionId === q.id);
                  let isCorrect = false;

                  if (ans) {
                    const selOpt = ans.selectedOption !== undefined && ans.selectedOption !== null ? String(ans.selectedOption) : '';
                    const corKey = (ans.question?.correct || q.correct) ? String(ans.question?.correct || q.correct) : '';
                    if (corKey) {
                      isCorrect = checkAnswerMatch(selOpt, corKey, selectedTest);
                    }
                  }
                  
                  if (isCorrect) rawScore++;
                });

                if (selectedTest.startsWith('TIKI')) {
                    let stdScore = 0;
                    if (selectedTest === 'TIKI 1') stdScore = getTiki1Norm(rawScore);
                    else if (selectedTest === 'TIKI 2') stdScore = getTiki2Norm(rawScore);
                    else if (selectedTest === 'TIKI 3') stdScore = getTiki3Norm(rawScore);
                    else if (selectedTest === 'TIKI 4') stdScore = getTiki4Norm(rawScore);
                    else if (selectedTest === 'TIKI 6') stdScore = getTiki6Norm(rawScore);
                    
                    const cls = getTikiClassification(stdScore);
                    const tikiIqSummary = calculateTikiIQ(participant.answers || []);
                    
                    return (
                      <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                          <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Mentah</div>
                            <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{rawScore} <span style={{fontSize:'1.2rem', color:'#94A3B8', fontWeight: 500}}>/ {questions.length}</span></div>
                            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
                              <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 700, background: '#D1FAE5', padding: '4px 10px', borderRadius: '12px' }}>BENAR: {rawScore}</span>
                              <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 700, background: '#FEE2E2', padding: '4px 10px', borderRadius: '12px' }}>SALAH: {questions.length - rawScore}</span>
                            </div>
                          </div>
                          <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Standar</div>
                            <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{stdScore}</div>
                          </div>
                          <div style={{ flex: '1 1 200px', background: cls.bg, border: `1px solid ${cls.color}40`, borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.85rem', color: cls.color, fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Klasifikasi</div>
                            <div style={{ fontSize: '2.5rem', fontWeight: 800, color: cls.color }}>{cls.label}</div>
                            <div style={{ fontSize: '0.95rem', color: cls.color, marginTop: '0.25rem', fontWeight: 600 }}>{cls.full}</div>
                          </div>
                        </div>

                        {tikiIqSummary && (
                          <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '12px', padding: '1.25rem 1.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                            <div>
                              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0D9488', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Konversi IQ TIKI Tinggi (Gabungan 4 Subtes: 1, 2, 3, 4)
                              </div>
                              <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: '4px' }}>
                                TIKI 1 ({tikiIqSummary.tiki1Std}) + TIKI 2 ({tikiIqSummary.tiki2Std}) + TIKI 3 ({tikiIqSummary.tiki3Std}) + TIKI 4 ({tikiIqSummary.tiki4Std}) = <strong style={{ color: '#0F172A' }}>Total Skor {tikiIqSummary.totalStdScore}</strong>
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                              <div style={{ textAlign: 'center', background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '8px 16px' }}>
                                <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Skor IQ</div>
                                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A' }}>{tikiIqSummary.iq}</div>
                              </div>
                              <div style={{ textAlign: 'center', background: tikiIqSummary.classification.bg, border: `1px solid ${tikiIqSummary.classification.color}40`, borderRadius: '10px', padding: '8px 16px' }}>
                                <div style={{ fontSize: '0.72rem', color: tikiIqSummary.classification.color, fontWeight: 700, textTransform: 'uppercase' }}>Klasifikasi</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: tikiIqSummary.classification.color }}>{tikiIqSummary.classification.label}</div>
                              </div>
                              <div style={{ textAlign: 'center', background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: '10px', padding: '8px 16px' }}>
                                <div style={{ fontSize: '0.72rem', color: '#0F766E', fontWeight: 700, textTransform: 'uppercase' }}>Skala Psikogram</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F766E' }}>{tikiIqSummary.scale} / 5</div>
                              </div>
                              {!isClient && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!certNumberOverride) {
                                      setCertNumberOverride(formatCertificateNumber('HRP-IQ', participant.id, participant.startTime || participant.createdAt));
                                    }
                                    setShowCertModal(true);
                                  }}
                                  style={{
                                    padding: '10px 16px',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: '#0F172A',
                                    color: '#FFFFFF',
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    cursor: 'pointer',
                                  }}
                                >
                                  Buka Sertifikat PDF
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  } else if (selectedTest.startsWith('CFIT')) {
                    const cfitIqSummary = calculateCfitIQ(participant.answers || []);
                    return (
                      <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                          <div style={{ flex: '1 1 220px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Mentah ({selectedTest})</div>
                            <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{rawScore} <span style={{fontSize:'1.2rem', color:'#94A3B8', fontWeight: 500}}>/ {questions.length}</span></div>
                            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
                              <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 700, background: '#D1FAE5', padding: '4px 10px', borderRadius: '12px' }}>BENAR: {rawScore}</span>
                              <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 700, background: '#FEE2E2', padding: '4px 10px', borderRadius: '12px' }}>SALAH: {questions.length - rawScore}</span>
                            </div>
                          </div>
                        </div>

                        {cfitIqSummary && (
                          <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '12px', padding: '1.25rem 1.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                            <div>
                              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0D9488', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Konversi IQ CFIT 3A (Gabungan 4 Subtes: 1, 2, 3, 4)
                              </div>
                              <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: '4px' }}>
                                CFIT 1 ({cfitIqSummary.cfit1Raw}) + CFIT 2 ({cfitIqSummary.cfit2Raw}) + CFIT 3 ({cfitIqSummary.cfit3Raw}) + CFIT 4 ({cfitIqSummary.cfit4Raw}) = <strong style={{ color: '#0F172A' }}>Total RS {cfitIqSummary.totalRawScore} / 50</strong>
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                              <div style={{ textAlign: 'center', background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '8px 16px' }}>
                                <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Skor IQ</div>
                                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A' }}>{cfitIqSummary.iq}</div>
                              </div>
                              <div style={{ textAlign: 'center', background: cfitIqSummary.classification.bg, border: `1px solid ${cfitIqSummary.classification.color}40`, borderRadius: '10px', padding: '8px 16px' }}>
                                <div style={{ fontSize: '0.72rem', color: cfitIqSummary.classification.color, fontWeight: 700, textTransform: 'uppercase' }}>Klasifikasi</div>
                                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: cfitIqSummary.classification.color }}>{cfitIqSummary.classification.label}</div>
                              </div>
                              <div style={{ textAlign: 'center', background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: '10px', padding: '8px 16px' }}>
                                <div style={{ fontSize: '0.72rem', color: '#0F766E', fontWeight: 700, textTransform: 'uppercase' }}>Skala Psikogram</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F766E' }}>{cfitIqSummary.scale} / 5</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  } else if (selectedTest === 'WPT') {
                    // Cek umur dari TestResultRaw WPT_AGE
                    const ageRaw = participant.rawResults?.find((r: any) => r.testType === 'WPT_AGE');
                    const age = ageRaw ? parseInt(ageRaw.rawData, 10) : null;
                    
                    let ageBonus = 0;
                    if (age !== null && !isNaN(age)) {
                      if (age >= 30 && age <= 39) ageBonus = 1;
                      else if (age >= 40 && age <= 49) ageBonus = 2;
                      else if (age >= 50 && age <= 59) ageBonus = 3;
                      else if (age >= 60) ageBonus = 4;
                    }
                    
                    const adjustedRawScore = Math.min(50, rawScore + ageBonus);
                    const iq = getWPTIQ(adjustedRawScore);
                    const cls = getWPTClassification(iq);
                    return (
                                        <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center', position: 'relative' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Mentah {ageBonus > 0 && '(Disesuaikan)'}</div>
                          
                          {ageBonus > 0 && (
                            <div style={{ position: 'absolute', top: '10px', right: '10px', background: '#FEF3C7', color: '#92400E', padding: '4px 8px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 700, border: '1px solid #FDE68A' }} title={`Usia: ${age} tahun`}>
                              Bonus Usia +{ageBonus}
                            </div>
                          )}
                          
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>
                            {adjustedRawScore} <span style={{fontSize:'1.2rem', color:'#94A3B8', fontWeight: 500}}>/ {questions.length}</span>
                          </div>
                          
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 700, background: '#D1FAE5', padding: '4px 10px', borderRadius: '12px' }}>BENAR ASLI: {rawScore}</span>
                            <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 700, background: '#FEE2E2', padding: '4px 10px', borderRadius: '12px' }}>SALAH: {questions.length - rawScore}</span>
                          </div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>IQ WPT</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{iq}</div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: cls.bg, border: `1px solid ${cls.color}40`, borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: cls.color, fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Klasifikasi</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: cls.color }}>{cls.label}</div>
                          <div style={{ fontSize: '0.95rem', color: cls.color, marginTop: '0.25rem', fontWeight: 600 }}>{cls.full}</div>
                        </div>
                      </div>
                    );
                  } else if (selectedTest.startsWith('IST')) {
                    const wp = getISTWP(selectedTest, rawScore);
                    const cls = getISTClassification(selectedTest, rawScore);
                                        return (
                                        <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Mentah</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{rawScore} <span style={{fontSize:'1.2rem', color:'#94A3B8', fontWeight: 500}}>/ {questions.length}</span></div>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 700, background: '#D1FAE5', padding: '4px 10px', borderRadius: '12px' }}>BENAR: {rawScore}</span>
                            <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 700, background: '#FEE2E2', padding: '4px 10px', borderRadius: '12px' }}>SALAH: {questions.length - rawScore}</span>
                          </div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>WP IST</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{wp}</div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: cls.bg, border: `1px solid ${cls.color}40`, borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: cls.color, fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Klasifikasi</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: cls.color }}>{cls.label}</div>
                          <div style={{ fontSize: '0.95rem', color: cls.color, marginTop: '0.25rem', fontWeight: 600 }}>{cls.full}</div>
                        </div>
                      </div>
                    );
                  } else if (selectedTest.startsWith('CFIT')) {
                    const pct = questions.length > 0 ? (rawScore / questions.length) : 0;
                    let cls = { label: 'C', full: 'Cukup / Rata-rata', color: '#3B82F6', bg: '#EFF6FF' };
                    if (pct >= 0.85) cls = { label: 'BS', full: 'Baik Sekali / Superior', color: '#22C55E', bg: '#F0FDF4' };
                    else if (pct >= 0.70) cls = { label: 'B', full: 'Baik / Di Atas Rata-rata', color: '#10B981', bg: '#ECFDF5' };
                    else if (pct >= 0.50) cls = { label: 'C', full: 'Cukup / Rata-rata', color: '#3B82F6', bg: '#EFF6FF' };
                    else if (pct >= 0.35) cls = { label: 'K', full: 'Kurang / Rendah', color: '#F59E0B', bg: '#FFFBEB' };
                    else cls = { label: 'KS', full: 'Kurang Sekali / Sangat Rendah', color: '#EF4444', bg: '#FEF2F2' };

                    return (
                      <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Mentah</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{rawScore} <span style={{fontSize:'1.2rem', color:'#94A3B8', fontWeight: 500}}>/ {questions.length}</span></div>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 700, background: '#D1FAE5', padding: '4px 10px', borderRadius: '12px' }}>BENAR: {rawScore}</span>
                            <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 700, background: '#FEE2E2', padding: '4px 10px', borderRadius: '12px' }}>SALAH: {questions.length - rawScore}</span>
                          </div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Akurasi Subtes</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{Math.round(pct * 100)}%</div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: cls.bg, border: `1px solid ${cls.color}40`, borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: cls.color, fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Klasifikasi</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: cls.color }}>{cls.label}</div>
                          <div style={{ fontSize: '0.95rem', color: cls.color, marginTop: '0.25rem', fontWeight: 600 }}>{cls.full}</div>
                        </div>
                      </div>
                    );
                  } else {
                    const pct = questions.length > 0 ? Math.round((rawScore / questions.length) * 100) : 0;
                    return (
                      <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Skor Mentah</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{rawScore} <span style={{fontSize:'1.2rem', color:'#94A3B8', fontWeight: 500}}>/ {questions.length}</span></div>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 700, background: '#D1FAE5', padding: '4px 10px', borderRadius: '12px' }}>BENAR: {rawScore}</span>
                            <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 700, background: '#FEE2E2', padding: '4px 10px', borderRadius: '12px' }}>SALAH: {questions.length - rawScore}</span>
                          </div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Akurasi</div>
                          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0F172A' }}>{pct}%</div>
                        </div>
                        <div style={{ flex: '1 1 200px', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.85rem', color: '#166534', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase' }}>Status</div>
                          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#166534' }}>Selesai</div>
                          <div style={{ fontSize: '0.85rem', color: '#15803D', marginTop: '0.25rem', fontWeight: 600 }}>Tercatat di Sistem</div>
                        </div>
                      </div>
                    );
                  }
                })()}

              {renderPrintableFooter()}
            </div>


            {/* Rincian Lembar Jawaban (Outside PDF, displayed on screen) */}
            {renderQuestionAnswersGrid()}
          </div>
        )}
        </div>
      )}

      {/* Hidden Psychograph Mount for Direct PDF Capture */}
      <div
        id="printable-psychograph-hidden-mount"
        style={{
          position: 'fixed',
          left: (isBundling || generatingPsychographPdf) ? 0 : -99999,
          top: 0,
          width: '210mm',
          zIndex: isBundling ? 10 : -100,
          opacity: (isBundling || generatingPsychographPdf) ? 1 : 0,
          pointerEvents: 'none',
          background: '#FFFFFF',
        }}
      >
        <PsychographPrintableDocument
          participant={participant}
          modifiedScoresOverride={modifiedScores}
          dinamikaOverride={reviewDinamika}
          recommendationOverride={reviewRekomendasi}
          kelebihanOverride={reviewKelebihan}
          kelemahanOverride={reviewKelemahan}
          psychologistNameOverride={psychologistName}
          psychologistSippOverride={psychologistSipp}
          signatureUrlOverride={signatureUrl}
          idPrefix="printable-psychograph"
        />
      </div>

      {/* 1-Click All-Bundle Progress Modal */}
      {isBundling && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: 'rgba(15, 23, 42, 0.55)',
          backdropFilter: 'blur(3px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}>
          <div style={{
            background: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            padding: '24px 28px',
            maxWidth: '460px',
            width: '100%',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.04)',
            textAlign: 'left',
            animation: 'fadeIn 0.2s ease-out',
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', marginBottom: '16px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: '#F0FDFA',
                border: '1px solid #CCFBF1',
                color: '#0D9488',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                  <line x1="12" y1="22.08" x2="12" y2="12" />
                </svg>
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>
                  Mengemas Seluruh Berkas Psikotes
                </h3>
                <p style={{ margin: 0, fontSize: '12.5px', color: '#64748B', lineHeight: '1.4' }}>
                  Menyiapkan Psikogram (PDF &amp; Word) serta lembar hasil subtes untuk <strong>{participant.user?.name || 'Kandidat'}</strong>
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div style={{ background: '#F1F5F9', borderRadius: '9999px', height: '7px', overflow: 'hidden', marginBottom: '10px' }}>
              <div style={{
                height: '100%',
                width: `${Math.round(((bundlingStep) / (bundlingTotal || 1)) * 100)}%`,
                background: '#0D9488',
                transition: 'width 0.25s ease',
                borderRadius: '9999px'
              }}></div>
            </div>

            {/* Status Label */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', marginBottom: '14px' }}>
              <span style={{ fontWeight: 600, color: '#475569' }}>{bundlingMessage}</span>
              <span style={{ fontWeight: 700, color: '#0D9488' }}>
                {Math.min(bundlingStep, bundlingTotal)} / {bundlingTotal} Berkas
              </span>
            </div>

            {/* Checklist items */}
            <div style={{
              maxHeight: '170px',
              overflowY: 'auto',
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
              padding: '10px 14px',
              fontSize: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px'
            }}>
              {bundlingDetails.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{
                    color: item.status === 'done' ? '#0F766E' : item.status === 'loading' ? '#0D9488' : item.status === 'error' ? '#DC2626' : '#94A3B8',
                    fontWeight: item.status === 'loading' || item.status === 'done' ? 600 : 500
                  }}>
                    {item.name}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', fontSize: '12px' }}>
                    {item.status === 'done' && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                    {item.status === 'loading' && (
                      <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0D9488" strokeWidth="2.5">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" strokeOpacity="0.25" />
                        <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                      </svg>
                    )}
                    {item.status === 'pending' && (
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#CBD5E1', display: 'inline-block' }} />
                    )}
                    {item.status === 'error' && (
                      <span style={{ color: '#DC2626', fontWeight: 700 }}>!</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Superadmin-Only Modal: Sertifikat Hasil Tes Kecerdasan (IQ TIKI-T) */}
      {!isClient && showCertModal && (() => {
        const tikiIq = calculateTikiIQ(participant.answers || []);
        const rawTestDate = participant.startTime || participant.test?.startDate || participant.createdAt;
        const formattedTestDate = rawTestDate
          ? new Date(rawTestDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
          : '-';
        const formattedIssueDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
        const finalCertNum = certNumberOverride || formatCertificateNumber('HRP-IQ', participant.id, rawTestDate);

        const handlePrintCert = () => {
          const el = document.getElementById('participant-tiki-certificate');
          if (!el) return;
          const printWin = window.open('', '_blank', 'width=1120,height=800');
          if (!printWin) return;
          printWin.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>Sertifikat IQ TIKI - ${participant.user?.name || 'Peserta'}</title>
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
          <div
            onClick={() => setShowCertModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(3px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              overflowY: 'auto',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: '#FFFFFF',
                borderRadius: '16px',
                border: '1px solid #CBD5E1',
                maxWidth: '1120px',
                width: '100%',
                overflow: 'hidden',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              }}
            >
              {/* Modal Controls Header */}
              <div
                style={{
                  padding: '14px 20px',
                  background: '#F8FAFC',
                  borderBottom: '1px solid #E2E8F0',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>
                    Sertifikat Hasil Tes Kecerdasan (IQ TIKI-T)
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>
                    {tikiIq
                      ? `Terisi otomatis • IQ ${tikiIq.iq} (${tikiIq.classification.full})`
                      : 'Peserta belum menyelesaikan keempat subtes TIKI (1–4).'}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="text"
                    value={finalCertNum}
                    onChange={(e) => setCertNumberOverride(e.target.value)}
                    placeholder="Nomor Sertifikat"
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '12px',
                      fontWeight: 600,
                      width: '195px',
                      background: '#FFFFFF',
                    }}
                  />
                  <label
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      background: '#FFFFFF',
                      color: '#334155',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {certPhotoUrl ? 'Ganti Foto' : 'Pasang Foto'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setCertPhotoUrl(String(reader.result || ''));
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handlePrintCert}
                    style={{
                      padding: '7px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#0F172A',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Cetak / Simpan PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCertModal(false)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      background: '#FFFFFF',
                      color: '#475569',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Tutup
                  </button>
                </div>
              </div>

              {/* Certificate Preview Canvas */}
              <div style={{ padding: '24px', background: '#E2E8F0', overflowX: 'auto', display: 'flex', justifyContent: 'center' }}>
                <div style={{ boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)', background: '#FFFFFF', flexShrink: 0 }}>
                  <TikiCertificateDocument
                    id="participant-tiki-certificate"
                    participantName={participant.user?.name || ''}
                    certificateNumber={finalCertNum}
                    testDate={formattedTestDate}
                    issueDate={formattedIssueDate}
                    iqScore={tikiIq ? tikiIq.iq : null}
                    categoryLabel={tikiIq ? tikiIq.classification.full : null}
                    abilities={
                      tikiIq
                        ? {
                            berhitung: getTikiClassification(tikiIq.tiki1Std).full,
                            visual: getTikiClassification(tikiIq.tiki2Std).full,
                            bahasa: getTikiClassification(tikiIq.tiki3Std).full,
                            logika: getTikiClassification(tikiIq.tiki4Std).full,
                          }
                        : {}
                    }
                    psychologistName={psychologistName || null}
                    psychologistSipp={psychologistSipp || null}
                    signatureUrl={signatureUrl || null}
                    photoUrl={certPhotoUrl}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
