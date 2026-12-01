'use client';
import React, { useEffect, useState, useRef } from 'react';

interface TestTimerProps {
  durationSeconds: number;
  onTimeUp?: () => void;
  autoSubmit?: boolean;
  isActive?: boolean;
  testName?: string;
}

export default function TestTimer({
  durationSeconds,
  onTimeUp,
  autoSubmit = true,
  isActive = true,
  testName
}: TestTimerProps) {
  const timerStorageKey = testName
    ? `test_timer_left_${testName.toLowerCase().replace(/[\s\-_]+/g, '')}`
    : null;

  const [timeLeft, setTimeLeft] = useState<number>(() => {
    if (typeof window !== 'undefined' && timerStorageKey) {
      const saved = localStorage.getItem(timerStorageKey);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed > 0 && parsed <= durationSeconds) {
          return parsed;
        }
      }
    }
    return durationSeconds;
  });

  const isExpiredRef = useRef(false);
  const onTimeUpRef = useRef(onTimeUp);
  onTimeUpRef.current = onTimeUp;

  // Initialize timeLeft when testName / durationSeconds changes
  useEffect(() => {
    let initialLeft = durationSeconds;
    if (timerStorageKey && typeof window !== 'undefined') {
      const saved = localStorage.getItem(timerStorageKey);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed > 0 && parsed <= durationSeconds) {
          initialLeft = parsed;
        }
      }
    }
    setTimeLeft(initialLeft);
    isExpiredRef.current = false;

    if (typeof window !== 'undefined') {
      if (isActive) {
        localStorage.setItem('cbt_active_timer_left', String(initialLeft));
        if (testName) localStorage.setItem('cbt_active_test', testName);
      } else {
        localStorage.removeItem('cbt_active_timer_left');
      }
    }
  }, [durationSeconds, timerStorageKey, testName, isActive]);

  // Clean up active timer indicator when unmounting this test
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cbt_active_timer_left');
        localStorage.removeItem('cbt_active_test');
      }
    };
  }, []);

  // Stable 1-second interval (never recreated on every tick)
  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      // Freeze countdown if test is paused or stopped by proctor
      if (typeof window !== 'undefined') {
        const isPaused = Boolean((window as any).__CBT_IS_PAUSED__);
        const isStopped = Boolean((window as any).__CBT_IS_STOPPED__);
        if (isPaused || isStopped) {
          return;
        }
      }

      setTimeLeft(prev => {
        if (prev <= 0) {
          clearInterval(interval);
          return 0;
        }

        const next = prev - 1;
        if (typeof window !== 'undefined') {
          if (next > 0) {
            if (timerStorageKey) localStorage.setItem(timerStorageKey, String(next));
            localStorage.setItem('cbt_active_timer_left', String(next));
            if (testName) localStorage.setItem('cbt_active_test', testName);
          } else {
            if (timerStorageKey) localStorage.removeItem(timerStorageKey);
            localStorage.removeItem('cbt_active_timer_left');
            localStorage.removeItem('cbt_active_test');
          }
        }

        if (next <= 0) {
          clearInterval(interval);
          if (!isExpiredRef.current) {
            isExpiredRef.current = true;
            if (autoSubmit && onTimeUpRef.current) {
              setTimeout(() => onTimeUpRef.current?.(), 0);
            }
          }
          return 0;
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, autoSubmit, timerStorageKey, testName]);

  // Timer runs silently in background (UI hidden per requirement)
  return null;
}
