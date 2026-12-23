import { AlertTriangle, Check, Coffee, Pause, Play, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { StudySession, Subject, TimerState } from '../types';
import {
  formatDuration,
  formatStopwatch,
  getCurrentTimeString,
  getEndTime,
  getTodayString,
  hexToRgba,
  timeToMinutes,
} from '../utils/dateUtils';
import {
  evaluateRestAlerts,
  getMoodLabel,
  getRecentWindowWarningForManual,
  MOOD_TAGS,
  SUBTASK_TYPE_META,
} from '../utils/studyUtils';
import { RatingScale } from './RatingScale';

interface StudyClockModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  sessions: StudySession[];
  timer: TimerState;
  liveElapsedMs: number;
  onTimerChange: (next: TimerState) => void;
  onSaveSession: (session: Omit<StudySession, 'id' | 'createdAt'>, existingId?: string) => void;
  onDeleteSession?: (id: string) => void;
  editingSession?: StudySession | null;
  defaultDate?: string;
  initialMode?: 'cronometro' | 'manual';
  onGoToSubjects: () => void;
}

export function StudyClockModal({
  open,
  onClose,
  subjects,
  sessions,
  timer,
  liveElapsedMs,
  onTimerChange,
  onSaveSession,
  onDeleteSession,
  editingSession,
  defaultDate,
  initialMode = 'cronometro',
  onGoToSubjects,
}: StudyClockModalProps) {
  const [mode, setMode] = useState<'cronometro' | 'manual'>(initialMode);
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [manualInputMode, setManualInputMode] = useState<'duracion' | 'horario'>('duracion');

  const [finishMoodEnd, setFinishMoodEnd] = useState(7);
  const [finishProductivity, setFinishProductivity] = useState(7);

  const [manualSubjectId, setManualSubjectId] = useState(subjects[0]?.id ?? '');
  const [manualSubtaskId, setManualSubtaskId] = useState<string>('');
  const [manualDate, setManualDate] = useState(defaultDate || getTodayString());
  const [manualStartTime, setManualStartTime] = useState('10:00');
  const [manualEndTime, setManualEndTime] = useState('11:00');
  const [manualDuration, setManualDuration] = useState(60);
  const [manualMoodStart, setManualMoodStart] = useState(6);
  const [manualMoodTag, setManualMoodTag] = useState<string>('enfocado');
  const [manualMoodEnd, setManualMoodEnd] = useState(7);
  const [manualProductivity, setManualProductivity] = useState(7);
  const [manualNote, setManualNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmingFinish(false);
    if (editingSession) {
      setMode('manual');
      setManualInputMode('horario');
      setManualSubjectId(editingSession.subjectId);
      setManualSubtaskId(editingSession.subtaskId ?? '');
      setManualDate(editingSession.date);
      setManualStartTime(editingSession.startTime);
      setManualEndTime(getEndTime(editingSession.startTime, editingSession.durationMinutes));
      setManualDuration(editingSession.durationMinutes);
      setManualMoodStart(editingSession.moodStart ?? 6);
      setManualMoodTag(editingSession.moodTag ?? 'neutral');
      setManualMoodEnd(editingSession.moodEnd ?? 7);
      setManualProductivity(editingSession.productivity ?? 7);
      setManualNote(editingSession.note ?? '');
    } else {
      setMode(initialMode);
      const fallbackSubj =
        timer.subjectId && subjects.some((s) => s.id === timer.subjectId)
          ? timer.subjectId
          : subjects[0]?.id ?? '';
      setManualSubjectId(fallbackSubj);
      setManualSubtaskId(timer.subtaskId ?? '');
      setManualDate(defaultDate || getTodayString());
      const nowTime = getCurrentTimeString();
      setManualStartTime(nowTime);
      setManualEndTime(getEndTime(nowTime, 60));
      setManualDuration(60);
      setManualMoodStart(timer.moodStart || 6);
      setManualMoodTag(timer.moodTag ?? 'enfocado');
      setManualMoodEnd(7);
      setManualProductivity(7);
      setManualNote('');
      setManualInputMode('duracion');
      setFinishMoodEnd(Math.min(10, timer.moodStart || 7));
      setFinishProductivity(7);
    }
  }, [open, editingSession, defaultDate, initialMode, subjects, timer.subjectId, timer.subtaskId, timer.moodStart, timer.moodTag]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const isRunning = timer.startedAt !== null;
  const activeTimerSubject = subjects.find((s) => s.id === timer.subjectId) ?? subjects[0];
  const timerSubtasks = activeTimerSubject?.useSubtasks ? activeTimerSubject.subtasks : [];

  const manualSubject = subjects.find((s) => s.id === manualSubjectId) ?? subjects[0];
  const manualSubtasks = manualSubject?.useSubtasks ? manualSubject.subtasks : [];

  const restAlerts = useMemo(
    () => evaluateRestAlerts(sessions, liveElapsedMs, isRunning),
    [sessions, liveElapsedMs, isRunning]
  );

  const manualBreakWarning = useMemo(() => {
    if (editingSession) return false;
    const duration =
      manualInputMode === 'horario'
        ? Math.max(0, timeToMinutes(manualEndTime) - timeToMinutes(manualStartTime))
        : manualDuration;
    if (duration <= 0) return false;
    return getRecentWindowWarningForManual(sessions, manualDate, manualStartTime, duration);
  }, [editingSession, sessions, manualDate, manualStartTime, manualEndTime, manualDuration, manualInputMode]);

  if (!open) return null;

  const hasElapsed = liveElapsedMs >= 1000;
  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500';

  const handleTimerSubjectChange = (subjectId: string) => {
    const subj = subjects.find((s) => s.id === subjectId);
    const firstSubtaskId =
      subj?.useSubtasks && subj.subtasks.length > 0 ? subj.subtasks[0].id : undefined;
    onTimerChange({
      ...timer,
      subjectId,
      subtaskId: firstSubtaskId,
    });
  };

  const handleManualSubjectChange = (subjectId: string) => {
    setManualSubjectId(subjectId);
    const subj = subjects.find((s) => s.id === subjectId);
    setManualSubtaskId(subj?.useSubtasks && subj.subtasks.length > 0 ? subj.subtasks[0].id : '');
  };

  const handleStartPause = () => {
    if (!activeTimerSubject) return;
    if (isRunning) {
      onTimerChange({
        ...timer,
        subjectId: activeTimerSubject.id,
        elapsedMs: liveElapsedMs,
        startedAt: null,
      });
    } else {
      onTimerChange({
        ...timer,
        subjectId: activeTimerSubject.id,
        startedAt: Date.now(),
      });
    }
  };

  const handleResetTimer = () => {
    setConfirmingFinish(false);
    onTimerChange({
      ...timer,
      elapsedMs: 0,
      startedAt: null,
      note: '',
    });
  };

  const openFinishStep = () => {
    if (!activeTimerSubject) {
      setError('Selecciona una asignatura antes de guardar.');
      return;
    }
    if (isRunning) {
      onTimerChange({
        ...timer,
        elapsedMs: liveElapsedMs,
        startedAt: null,
      });
    }
    setFinishMoodEnd(timer.moodStart || 7);
    setConfirmingFinish(true);
  };

  const handleConfirmSaveTimer = () => {
    if (!activeTimerSubject) return;
    const elapsedMinutes = Math.max(1, Math.round(liveElapsedMs / 60000));
    const endMinutes = timeToMinutes(getCurrentTimeString());
    const startTotal = endMinutes - elapsedMinutes;
    const startH = String(Math.floor((((startTotal % 1440) + 1440) % 1440) / 60)).padStart(2, '0');
    const startM = String((((startTotal % 1440) + 1440) % 1440) % 60).padStart(2, '0');

    const selectedSubtask = activeTimerSubject.useSubtasks
      ? activeTimerSubject.subtasks.find((st) => st.id === timer.subtaskId)
      : undefined;

    onSaveSession({
      subjectId: activeTimerSubject.id,
      subtaskId: selectedSubtask?.id,
      subtaskType: selectedSubtask?.type,
      date: getTodayString(),
      startTime: `${startH}:${startM}`,
      durationMinutes: elapsedMinutes,
      note: timer.note.trim() || undefined,
      moodStart: timer.moodStart || 6,
      moodTag: timer.moodTag,
      moodEnd: finishMoodEnd,
      productivity: finishProductivity,
    });

    onTimerChange({
      subjectId: activeTimerSubject.id,
      subtaskId: timer.subtaskId,
      elapsedMs: 0,
      startedAt: null,
      note: '',
      moodStart: finishMoodEnd,
      moodTag: timer.moodTag,
    });
    setConfirmingFinish(false);
    onClose();
  };

  const handleStartTimeChange = (val: string) => {
    setManualStartTime(val);
    if (manualInputMode === 'horario') {
      const diff = timeToMinutes(manualEndTime) - timeToMinutes(val);
      if (diff > 0) setManualDuration(diff);
    } else {
      setManualEndTime(getEndTime(val, manualDuration));
    }
  };

  const handleEndTimeChange = (val: string) => {
    setManualEndTime(val);
    const diff = timeToMinutes(val) - timeToMinutes(manualStartTime);
    if (diff > 0) {
      setManualDuration(diff);
      setError('');
    }
  };

  const handleDurationChange = (val: number) => {
    const clean = Math.max(1, Math.min(720, val || 0));
    setManualDuration(clean);
    setManualEndTime(getEndTime(manualStartTime, clean));
    setError('');
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualSubjectId) {
      setError('Selecciona una asignatura.');
      return;
    }
    if (!manualDate) {
      setError('Indica una fecha válida.');
      return;
    }

    let duration = manualDuration;
    if (manualInputMode === 'horario') {
      const diff = timeToMinutes(manualEndTime) - timeToMinutes(manualStartTime);
      if (diff <= 0) {
        setError('La hora de fin debe ser posterior a la hora de inicio.');
        return;
      }
      duration = diff;
    } else if (duration < 1 || duration > 720) {
      setError('Introduce una duración entre 1 y 720 minutos.');
      return;
    }

    const subj = subjects.find((s) => s.id === manualSubjectId);
    const selectedSubtask = subj?.useSubtasks
      ? subj.subtasks.find((st) => st.id === manualSubtaskId)
      : undefined;

    onSaveSession(
      {
        subjectId: manualSubjectId,
        subtaskId: selectedSubtask?.id,
        subtaskType: selectedSubtask?.type,
        date: manualDate,
        startTime: manualStartTime || '10:00',
        durationMinutes: Math.round(duration),
        note: manualNote.trim() || undefined,
        moodStart: manualMoodStart,
        moodTag: manualMoodTag,
        moodEnd: manualMoodEnd,
        productivity: manualProductivity,
      },
      editingSession?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#151C2C] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 max-h-[92dvh] flex flex-col overflow-hidden animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h2 id="study-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
            {editingSession
              ? 'Editar sesión'
              : confirmingFinish
                ? 'Finalizar y valorar sesión'
                : 'Estudiar'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 sm:px-6 py-5 space-y-5 overscroll-contain">
          {subjects.length === 0 ? (
            <div className="text-center py-8 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Crea primero una asignatura para registrar sesiones de estudio.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToSubjects();
                }}
                className="min-h-[44px] px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-500 transition-colors cursor-pointer"
              >
                Crear asignatura
              </button>
            </div>
          ) : confirmingFinish ? (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Duración registrada</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {formatStopwatch(liveElapsedMs)}
                  </p>
                </div>
                <div className="text-right min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {activeTimerSubject?.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Ánimo inicial: {timer.moodStart}/10 ({getMoodLabel(timer.moodStart)})
                  </p>
                </div>
              </div>

              <RatingScale
                label="Estado de ánimo final"
                value={finishMoodEnd}
                onChange={setFinishMoodEnd}
                variant="mood"
              />

              <RatingScale
                label="Productividad percibida"
                value={finishProductivity}
                onChange={setFinishProductivity}
                variant="productivity"
              />

              <div>
                <label htmlFor="finish-note" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Nota breve (opcional)
                </label>
                <input
                  id="finish-note"
                  type="text"
                  value={timer.note}
                  onChange={(e) => onTimerChange({ ...timer, note: e.target.value })}
                  placeholder="¿Qué has avanzado en esta sesión?"
                  className={inputClass}
                />
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmingFinish(false)}
                  className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSaveTimer}
                  className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Guardar sesión
                </button>
              </div>
            </div>
          ) : (
            <>
              {!editingSession && (
                <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('cronometro');
                      setError('');
                    }}
                    className={`min-h-[40px] px-3 text-sm font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      mode === 'cronometro'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Cronómetro
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('manual');
                      setError('');
                    }}
                    className={`min-h-[40px] px-3 text-sm font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      mode === 'manual'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Manual
                  </button>
                </div>
              )}

              {mode === 'cronometro' && (restAlerts.continuousAlert || restAlerts.windowAlert) && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    {restAlerts.continuousAlert ? (
                      <Coffee className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
                    <p className="font-semibold">
                      {restAlerts.continuousAlert
                        ? '¡Hora de hacer un descanso!'
                        : 'Acumulado elevado en las últimas 3 h'}
                    </p>
                    <p className="mt-0.5 text-amber-800 dark:text-amber-200/90">
                      {restAlerts.continuousAlert
                        ? `Llevas ${formatDuration(restAlerts.continuousMinutes)} seguidos. Descansa al menos 15–30 min.`
                        : `Sumas ${formatDuration(restAlerts.windowStudyMinutes)} en las últimas 3 horas con pausas menores de 30 min.`}
                    </p>
                  </div>
                </div>
              )}

              {mode === 'cronometro' && !editingSession ? (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Asignatura</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {subjects.map((subject) => {
                        const selected = subject.id === activeTimerSubject?.id;
                        return (
                          <button
                            key={subject.id}
                            type="button"
                            onClick={() => handleTimerSubjectChange(subject.id)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                              selected
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                            style={
                              selected
                                ? {
                                    borderColor: subject.color,
                                    backgroundColor: hexToRgba(subject.color, 0.14),
                                  }
                                : undefined
                            }
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: subject.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{subject.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="timer-subtask" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Subtarea / elemento
                    </label>
                    {timerSubtasks.length > 0 ? (
                      <select
                        id="timer-subtask"
                        value={timer.subtaskId ?? ''}
                        onChange={(e) =>
                          onTimerChange({
                            ...timer,
                            subtaskId: e.target.value || undefined,
                          })
                        }
                        className={inputClass}
                      >
                        <option value="">Sin subtarea específica</option>
                        {timerSubtasks.map((st) => (
                          <option key={st.id} value={st.id}>
                            {SUBTASK_TYPE_META[st.type].label}: {st.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                        {activeTimerSubject?.useSubtasks
                          ? 'Esta asignatura no tiene subtareas aún. Puedes estudiar sin subtarea.'
                          : 'Esta asignatura no usa subtareas.'}
                      </p>
                    )}
                  </div>

                  <div className="py-6 px-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex flex-col items-center justify-center">
                    <div
                      className="font-mono text-[44px] sm:text-[54px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums leading-none"
                      aria-live="off"
                    >
                      {formatStopwatch(liveElapsedMs)}
                    </div>
                    <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 text-center">
                      {isRunning
                        ? `En curso · ${activeTimerSubject?.name ?? ''}`
                        : hasElapsed
                          ? 'En pausa · Pulsa guardar para valorar tu sesión'
                          : 'Selecciona tu ánimo inicial y pulsa iniciar'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <RatingScale
                      label="Estado de ánimo inicial"
                      value={timer.moodStart || 7}
                      onChange={(val) => onTimerChange({ ...timer, moodStart: val })}
                      variant="mood"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_TAGS.map((tag) => {
                        const selected = timer.moodTag === tag.id;
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() =>
                              onTimerChange({
                                ...timer,
                                moodTag: selected ? undefined : tag.id,
                              })
                            }
                            className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-lg border flex items-center gap-1 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            <span aria-hidden="true">{tag.emoji}</span>
                            <span>{tag.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="timer-note" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Nota breve (opcional)
                    </label>
                    <input
                      id="timer-note"
                      type="text"
                      value={timer.note}
                      onChange={(e) => onTimerChange({ ...timer, note: e.target.value })}
                      placeholder="Ej. Ejercicios del tema 4..."
                      className={inputClass}
                    />
                  </div>

                  {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

                  <div className="flex items-center gap-2.5 pt-1">
                    {hasElapsed && (
                      <button
                        type="button"
                        onClick={handleResetTimer}
                        aria-label="Reiniciar cronómetro"
                        className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-5 h-5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleStartPause}
                      className={`flex-1 min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                        isRunning
                          ? 'bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                          : 'bg-blue-600 hover:bg-blue-500'
                      }`}
                    >
                      {isRunning ? (
                        <>
                          <Pause className="w-4 h-4 fill-current" />
                          Pausar
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          {hasElapsed ? 'Reanudar' : 'Iniciar'}
                        </>
                      )}
                    </button>

                    {hasElapsed && (
                      <button
                        type="button"
                        onClick={openFinishStep}
                        className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Check className="w-4 h-4" />
                        Guardar
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveManual} className="space-y-4">
                  {manualBreakWarning && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-100"
                    >
                      <Coffee className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        Sesión intensa detectada (≥ 1h 30m seguidos o con poco descanso en 3 h). Recuerda hacer pausas de 30 min.
                      </span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="manual-subject" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Asignatura
                    </label>
                    <select
                      id="manual-subject"
                      value={manualSubjectId}
                      onChange={(e) => handleManualSubjectChange(e.target.value)}
                      className={inputClass}
                    >
                      {subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {manualSubtasks.length > 0 && (
                    <div>
                      <label htmlFor="manual-subtask" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Subtarea / elemento
                      </label>
                      <select
                        id="manual-subtask"
                        value={manualSubtaskId}
                        onChange={(e) => setManualSubtaskId(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Sin subtarea específica</option>
                        {manualSubtasks.map((st) => (
                          <option key={st.id} value={st.id}>
                            {SUBTASK_TYPE_META[st.type].label}: {st.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="manual-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Fecha
                      </label>
                      <input
                        id="manual-date"
                        type="date"
                        value={manualDate}
                        onChange={(e) => setManualDate(e.target.value)}
                        className={`${inputClass} px-3 tabular-nums`}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="manual-start" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Inicio
                      </label>
                      <input
                        id="manual-start"
                        type="time"
                        value={manualStartTime}
                        onChange={(e) => handleStartTimeChange(e.target.value)}
                        className={`${inputClass} px-3 tabular-nums`}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {manualInputMode === 'duracion' ? 'Duración (minutos)' : 'Hora de fin'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setManualInputMode((prev) => (prev === 'duracion' ? 'horario' : 'duracion'))
                        }
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {manualInputMode === 'duracion' ? 'Usar hora de fin' : 'Usar duración'}
                      </button>
                    </div>

                    {manualInputMode === 'duracion' ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <input
                            type="number"
                            min={1}
                            max={720}
                            value={manualDuration}
                            onChange={(e) => handleDurationChange(Number(e.target.value))}
                            className="w-24 min-h-[44px] px-3 py-2.5 text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 tabular-nums"
                            required
                          />
                          <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatDuration(manualDuration)} · fin {getEndTime(manualStartTime, manualDuration)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[30, 45, 60, 90, 120].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => handleDurationChange(preset)}
                              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer tabular-nums ${
                                manualDuration === preset
                                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {preset} min
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <input
                          type="time"
                          value={manualEndTime}
                          onChange={(e) => handleEndTimeChange(e.target.value)}
                          className="w-32 min-h-[44px] px-3 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 tabular-nums"
                          required
                        />
                        <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                          {timeToMinutes(manualEndTime) - timeToMinutes(manualStartTime) > 0
                            ? `Total: ${formatDuration(timeToMinutes(manualEndTime) - timeToMinutes(manualStartTime))}`
                            : 'Ajusta la hora'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <div className="space-y-2.5">
                      <RatingScale
                        label="Estado de ánimo inicial"
                        value={manualMoodStart}
                        onChange={setManualMoodStart}
                        variant="mood"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {MOOD_TAGS.map((tag) => {
                          const selected = manualMoodTag === tag.id;
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => setManualMoodTag(selected ? '' : tag.id)}
                              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg border flex items-center gap-1 transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <span aria-hidden="true">{tag.emoji}</span>
                              <span>{tag.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <RatingScale
                      label="Estado de ánimo final"
                      value={manualMoodEnd}
                      onChange={setManualMoodEnd}
                      variant="mood"
                    />

                    <RatingScale
                      label="Productividad"
                      value={manualProductivity}
                      onChange={setManualProductivity}
                      variant="productivity"
                    />
                  </div>

                  <div>
                    <label htmlFor="manual-note" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Nota breve (opcional)
                    </label>
                    <input
                      id="manual-note"
                      type="text"
                      value={manualNote}
                      onChange={(e) => setManualNote(e.target.value)}
                      placeholder="Ej. Repaso para el parcial..."
                      className={inputClass}
                    />
                  </div>

                  {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

                  <div className="flex items-center gap-2.5 pt-1">
                    {editingSession && onDeleteSession && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSession(editingSession.id);
                          onClose();
                        }}
                        aria-label="Eliminar sesión"
                        className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 min-h-[48px] px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      {editingSession ? 'Guardar cambios' : 'Guardar sesión'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
