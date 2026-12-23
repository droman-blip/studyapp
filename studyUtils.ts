import type { EventType, StudySession, SubtaskType } from '../types';
import { getCurrentTimeString, getTodayString, parseLocalDate, timeToMinutes } from './dateUtils';

export const SUBTASK_TYPE_META: Record<
  SubtaskType,
  { label: string; plural: string; shortLabel: string; color: string }
> = {
  tema: { label: 'Tema', plural: 'Temas / Teoría', shortLabel: 'Teoría', color: '#2563EB' },
  practica: { label: 'Práctica', plural: 'Prácticas', shortLabel: 'Prácticas', color: '#0D9488' },
  problema: { label: 'Problema', plural: 'Problemas', shortLabel: 'Problemas', color: '#D97706' },
  examen_resuelto: {
    label: 'Examen resuelto',
    plural: 'Exámenes resueltos',
    shortLabel: 'Exámenes',
    color: '#7C3AED',
  },
  otro: { label: 'Otro', plural: 'Otros', shortLabel: 'Otros', color: '#64748B' },
};

export const EVENT_TYPE_META: Record<
  EventType,
  { label: string; plural: string }
> = {
  entrega: { label: 'Entrega', plural: 'Entregas' },
  practica: { label: 'Práctica', plural: 'Prácticas' },
  examen: { label: 'Examen', plural: 'Exámenes' },
};

export const MOOD_TAGS = [
  { id: 'cansado', emoji: '😴', label: 'Cansado' },
  { id: 'distraido', emoji: '😵‍💫', label: 'Distraído' },
  { id: 'neutral', emoji: '🙂', label: 'Tranquilo' },
  { id: 'enfocado', emoji: '🎯', label: 'Enfocado' },
  { id: 'motivado', emoji: '🔥', label: 'Motivado' },
];

export function getMoodLabel(score: number): string {
  if (score <= 2) return 'Agotado';
  if (score <= 4) return 'Bajo';
  if (score <= 6) return 'Normal';
  if (score <= 8) return 'Bien';
  return 'Excelente';
}

export function getMoodColor(score: number): string {
  if (score <= 0) return '#E2E8F0';
  if (score <= 2) return '#F43F5E'; // rose-500
  if (score <= 4) return '#FB923C'; // orange-400
  if (score <= 6) return '#FBBF24'; // amber-400
  if (score <= 8) return '#34D399'; // emerald-400
  return '#059669'; // emerald-600
}

export function getMoodTextColor(score: number): string {
  if (score <= 2) return '#BE123C';
  if (score <= 4) return '#C2410C';
  if (score <= 6) return '#B45309';
  if (score <= 8) return '#047857';
  return '#065F46';
}

export function getProductivityLabel(score: number): string {
  if (score <= 3) return 'Baja';
  if (score <= 6) return 'Media';
  if (score <= 8) return 'Alta';
  return 'Máxima';
}

/** Converts a session's local date+startTime to epoch ms */
function toSessionInterval(date: string, startTime: string, durationMinutes: number) {
  const d = parseLocalDate(date);
  const mins = timeToMinutes(startTime);
  const start = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    Math.floor(mins / 60),
    mins % 60,
    0,
    0
  ).getTime();
  return {
    start,
    end: start + Math.max(1, durationMinutes) * 60000,
  };
}

export interface BreakAlertResult {
  continuousAlert: boolean;
  continuousMinutes: number;
  windowAlert: boolean;
  windowStudyMinutes: number;
  longestRestInWindow: number;
}

/**
 * Evaluates smart rest recommendations:
 * 1) Continuous live session >= 90 minutes (1h 30m)
 * 2) Recent 3-hour window (180 min) where user studied with < 30 min break between sessions
 */
export function evaluateRestAlerts(
  sessions: StudySession[],
  liveElapsedMs: number,
  isLiveActive: boolean
): BreakAlertResult {
  const now = Date.now();
  const continuousMinutes = Math.floor(liveElapsedMs / 60000);
  const continuousAlert = continuousMinutes >= 90;

  const windowStart = now - 180 * 60000;
  const windowEnd = now;

  // Gather intervals overlapping the last 3 hours
  const intervals: Array<{ start: number; end: number }> = [];

  for (const s of sessions) {
    const iv = toSessionInterval(s.date, s.startTime, s.durationMinutes);
    if (iv.end > windowStart && iv.start < windowEnd) {
      intervals.push({
        start: Math.max(iv.start, windowStart),
        end: Math.min(iv.end, windowEnd),
      });
    }
  }

  if (isLiveActive || liveElapsedMs >= 60000) {
    const liveStart = Math.max(windowStart, now - liveElapsedMs);
    intervals.push({ start: liveStart, end: now });
  }

  if (intervals.length === 0) {
    return {
      continuousAlert,
      continuousMinutes,
      windowAlert: false,
      windowStudyMinutes: 0,
      longestRestInWindow: 180,
    };
  }

  // Sort and merge overlapping intervals
  intervals.sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const last = merged[merged.length - 1];
    if (intervals[i].start <= last.end) {
      last.end = Math.max(last.end, intervals[i].end);
    } else {
      merged.push(intervals[i]);
    }
  }

  const windowStudyMinutes = Math.round(
    merged.reduce((sum, iv) => sum + (iv.end - iv.start), 0) / 60000
  );

  let longestRestInWindow = 0;
  let hasShortBreakBetweenSessions = false;

  if (merged.length >= 2) {
    for (let i = 1; i < merged.length; i++) {
      const gapMins = Math.round((merged[i].start - merged[i - 1].end) / 60000);
      if (gapMins > longestRestInWindow) longestRestInWindow = gapMins;
      if (gapMins < 30) {
        hasShortBreakBetweenSessions = true;
      }
    }
  }

  // Trigger window alert if >= 90 min studied within last 3h with no break >= 30 min (either continuous or short breaks)
  const windowAlert =
    windowStudyMinutes >= 90 &&
    ((merged.length >= 2 && longestRestInWindow < 30) ||
      (merged.length >= 2 && hasShortBreakBetweenSessions && windowStudyMinutes >= 105));

  return {
    continuousAlert,
    continuousMinutes,
    windowAlert,
    windowStudyMinutes,
    longestRestInWindow,
  };
}

/** Checks if adding a manual session overlaps a heavy 3h window */
export function getRecentWindowWarningForManual(
  sessions: StudySession[],
  date: string,
  startTime: string,
  durationMinutes: number
): boolean {
  const target = toSessionInterval(date, startTime, durationMinutes);
  const windowStart = target.end - 180 * 60000;
  const intervals: Array<{ start: number; end: number }> = [target];

  for (const s of sessions) {
    const iv = toSessionInterval(s.date, s.startTime, s.durationMinutes);
    if (iv.end > windowStart && iv.start < target.end) {
      intervals.push({
        start: Math.max(iv.start, windowStart),
        end: Math.min(iv.end, target.end),
      });
    }
  }

  intervals.sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const last = merged[merged.length - 1];
    if (intervals[i].start <= last.end) {
      last.end = Math.max(last.end, intervals[i].end);
    } else {
      merged.push(intervals[i]);
    }
  }

  const totalMins = merged.reduce((sum, iv) => sum + (iv.end - iv.start), 0) / 60000;
  if (totalMins < 90) return false;
  if (durationMinutes >= 90) return true;

  let maxGap = 0;
  for (let i = 1; i < merged.length; i++) {
    const gap = (merged[i].start - merged[i - 1].end) / 60000;
    if (gap > maxGap) maxGap = gap;
  }
  return merged.length >= 2 && maxGap < 30;
}

export function getEstimatedStartTime(durationMinutes: number): string {
  const nowMins = timeToMinutes(getCurrentTimeString());
  const start = ((nowMins - Math.max(1, durationMinutes)) % 1440 + 1440) % 1440;
  return `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`;
}

export function getMonthDaysGrid(year: number, month: number): Array<{ date: string; inMonth: boolean }> {
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
  const lastOfMonth = new Date(year, month + 1, 0, 12, 0, 0, 0);
  const startOffset = firstOfMonth.getDay() === 0 ? 6 : firstOfMonth.getDay() - 1;
  const totalDays = lastOfMonth.getDate();

  const cells: Array<{ date: string; inMonth: boolean }> = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const d = new Date(year, month, -i, 12, 0, 0, 0);
    cells.push({
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      inMonth: false,
    });
  }

  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      date: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      inMonth: true,
    });
  }

  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - startOffset - totalDays + 1;
    const d = new Date(year, month + 1, nextDay, 12, 0, 0, 0);
    cells.push({
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      inMonth: false,
    });
  }

  return cells;
}

export function getSpanishMonthYear(year: number, month: number): string {
  const months = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];
  return `${months[month]} ${year}`;
}

export function getHeatmapDays(weeks = 5): string[] {
  const today = parseLocalDate(getTodayString());
  const dayOfWeek = today.getDay() === 0 ? 6 : today.getDay() - 1; // 0 = Mon, 6 = Sun
  const totalDays = weeks * 7;
  // End on Sunday of the current week so columns always align L - D
  const end = new Date(today);
  end.setDate(today.getDate() + (6 - dayOfWeek));

  const days: string[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    days.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  }
  return days;
}
