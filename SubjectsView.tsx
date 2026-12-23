import {
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  Check,
  ChevronRight,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SUBJECT_COLORS } from '../data/seedData';
import type {
  CalendarEvent,
  EventType,
  StudySession,
  SubGrade,
  Subject,
  Subtask,
  SubtaskType,
} from '../types';
import { formatDuration, generateId, getTodayString, hexToRgba } from '../utils/dateUtils';
import { EVENT_TYPE_META, SUBTASK_TYPE_META } from '../utils/studyUtils';

interface SubjectsViewProps {
  subjects: Subject[];
  sessions: StudySession[];
  events: CalendarEvent[];
  selectedSubjectId: string | null;
  onSelectSubject: (id: string | null) => void;
  onSaveSubject: (subject: Pick<Subject, 'name' | 'color'>, existingId?: string) => void;
  onUpdateSubjectDetails: (subjectId: string, updater: (prev: Subject) => Subject) => void;
  onSyncSubtaskEvent: (subjectId: string, subtask: Subtask) => void;
  onRemoveSubtaskEvent: (subjectId: string, subtaskId: string) => void;
  onRequestDeleteSubject: (subject: Subject) => void;
}

const SUBTASK_TYPES: SubtaskType[] = ['tema', 'practica', 'problema', 'examen_resuelto', 'otro'];

export function SubjectsView({
  subjects,
  sessions,
  events,
  selectedSubjectId,
  onSelectSubject,
  onSaveSubject,
  onUpdateSubjectDetails,
  onSyncSubtaskEvent,
  onRemoveSubtaskEvent,
  onRequestDeleteSubject,
}: SubjectsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(SUBJECT_COLORS[0].value);
  const [subjectError, setSubjectError] = useState('');

  const [subtaskModalOpen, setSubtaskModalOpen] = useState(false);
  const [editingSubtask, setEditingSubtask] = useState<Subtask | null>(null);
  const [stTitle, setStTitle] = useState('');
  const [stType, setStType] = useState<SubtaskType>('tema');
  const [stLinkToCal, setStLinkToCal] = useState(false);
  const [stEventType, setStEventType] = useState<EventType>('entrega');
  const [stDate, setStDate] = useState(getTodayString());
  const [stTime, setStTime] = useState('23:59');
  const [stError, setStError] = useState('');

  const [gradeLabel, setGradeLabel] = useState('');
  const [gradeValue, setGradeValue] = useState('');
  const [gradeDate, setGradeDate] = useState('');
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const statsMap = useMemo(() => {
    const map = new Map<
      string,
      { minutes: number; sessionCount: number; pendingDeliveriesOrLabs: number }
    >();
    subjects.forEach((s) =>
      map.set(s.id, { minutes: 0, sessionCount: 0, pendingDeliveriesOrLabs: 0 })
    );
    sessions.forEach((s) => {
      const entry = map.get(s.subjectId);
      if (entry) {
        entry.minutes += s.durationMinutes;
        entry.sessionCount += 1;
      }
    });
    events.forEach((e) => {
      if (!e.completed && (e.type === 'entrega' || e.type === 'practica')) {
        const entry = map.get(e.subjectId);
        if (entry) entry.pendingDeliveriesOrLabs += 1;
      }
    });
    return map;
  }, [subjects, sessions, events]);

  const subtaskMinutesMap = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((s) => {
      if (s.subtaskId) {
        map.set(s.subtaskId, (map.get(s.subtaskId) ?? 0) + s.durationMinutes);
      }
    });
    return map;
  }, [sessions]);

  const totalMinutesAll = useMemo(
    () => sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [sessions]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subtaskModalOpen) setSubtaskModalOpen(false);
        else if (modalOpen) setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, subtaskModalOpen]);

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500';

  const openCreateModal = () => {
    setEditingSubject(null);
    setName('');
    const usedColors = new Set(subjects.map((s) => s.color));
    const available = SUBJECT_COLORS.find((c) => !usedColors.has(c.value)) ?? SUBJECT_COLORS[0];
    setColor(available.value);
    setSubjectError('');
    setModalOpen(true);
  };

  const openEditModal = (subject: Subject) => {
    setEditingSubject(subject);
    setName(subject.name);
    setColor(subject.color);
    setSubjectError('');
    setModalOpen(true);
  };

  const handleSaveSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setSubjectError('Introduce el nombre de la asignatura.');
      return;
    }
    onSaveSubject({ name: trimmed, color }, editingSubject?.id);
    setModalOpen(false);
  };

  const openCreateSubtask = () => {
    setEditingSubtask(null);
    setStTitle('');
    setStType('tema');
    setStLinkToCal(false);
    setStEventType('entrega');
    setStDate(getTodayString());
    setStTime('23:59');
    setStError('');
    setSubtaskModalOpen(true);
  };

  const openEditSubtask = (st: Subtask) => {
    setEditingSubtask(st);
    setStTitle(st.title);
    setStType(st.type);
    setStLinkToCal(Boolean(st.linkedToCalendar));
    setStEventType(st.linkedEventType ?? 'entrega');
    setStDate(st.linkedDate ?? getTodayString());
    setStTime(st.linkedTime ?? '23:59');
    setStError('');
    setSubtaskModalOpen(true);
  };

  const handleSaveSubtaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) return;
    if (!stTitle.trim()) {
      setStError('Escribe un título para el elemento.');
      return;
    }

    const updatedSubtask: Subtask = {
      id: editingSubtask?.id ?? generateId('st'),
      title: stTitle.trim(),
      type: stType,
      completed: editingSubtask?.completed ?? false,
      linkedToCalendar: stLinkToCal,
      linkedEventType: stLinkToCal ? stEventType : undefined,
      linkedDate: stLinkToCal ? stDate : undefined,
      linkedTime: stLinkToCal ? stTime || '23:59' : undefined,
    };

    onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
      ...prev,
      subtasks: editingSubtask
        ? prev.subtasks.map((item) => (item.id === editingSubtask.id ? updatedSubtask : item))
        : [...prev.subtasks, updatedSubtask],
    }));

    if (stLinkToCal && stDate) {
      onSyncSubtaskEvent(selectedSubject.id, updatedSubtask);
    } else if (editingSubtask?.linkedToCalendar) {
      onRemoveSubtaskEvent(selectedSubject.id, updatedSubtask.id);
    }

    setSubtaskModalOpen(false);
  };

  const handleToggleSubtask = (st: Subtask) => {
    if (!selectedSubject) return;
    onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
      ...prev,
      subtasks: prev.subtasks.map((item) =>
        item.id === st.id ? { ...item, completed: !item.completed } : item
      ),
    }));
  };

  const handleDeleteSubtask = (st: Subtask) => {
    if (!selectedSubject) return;
    onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
      ...prev,
      subtasks: prev.subtasks.filter((item) => item.id !== st.id),
    }));
    onRemoveSubtaskEvent(selectedSubject.id, st.id);
  };

  const handleAddOrUpdateGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) return;
    const label = gradeLabel.trim();
    const value = gradeValue.trim();
    if (!label || !value) return;

    const newGrade: SubGrade = {
      id: editingGradeId ?? generateId('sg'),
      label,
      value,
      date: gradeDate || undefined,
    };

    onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
      ...prev,
      subGrades: editingGradeId
        ? prev.subGrades.map((g) => (g.id === editingGradeId ? newGrade : g))
        : [...prev.subGrades, newGrade],
    }));

    setGradeLabel('');
    setGradeValue('');
    setGradeDate('');
    setEditingGradeId(null);
  };

  const startEditGrade = (g: SubGrade) => {
    setEditingGradeId(g.id);
    setGradeLabel(g.label);
    setGradeValue(g.value);
    setGradeDate(g.date ?? '');
  };

  const deleteGrade = (gradeId: string) => {
    if (!selectedSubject) return;
    onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
      ...prev,
      subGrades: prev.subGrades.filter((g) => g.id !== gradeId),
    }));
    if (editingGradeId === gradeId) {
      setEditingGradeId(null);
      setGradeLabel('');
      setGradeValue('');
      setGradeDate('');
    }
  };

  const subjectModal = modalOpen && (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
      onClick={() => setModalOpen(false)}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#151C2C] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-sheet-up max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h3 id="subject-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingSubject ? 'Editar asignatura' : 'Nueva asignatura'}
          </h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Cerrar"
            className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveSubjectSubmit} className="px-5 sm:px-6 py-5 space-y-5 overflow-y-auto">
          <div>
            <label htmlFor="subject-name" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Nombre de la asignatura
            </label>
            <input
              id="subject-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSubjectError('');
              }}
              placeholder="Ej. Álgebra Lineal, Historia..."
              className={inputClass}
              required
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Color identificativo</span>
            <div className="grid grid-cols-5 gap-2.5">
              {SUBJECT_COLORS.map((swatch) => {
                const selected = swatch.value === color;
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => setColor(swatch.value)}
                    aria-label={`Color ${swatch.name}`}
                    aria-pressed={selected}
                    className={`h-11 rounded-xl flex items-center justify-center transition-transform cursor-pointer ${
                      selected ? 'scale-105 ring-2 ring-offset-2 ring-offset-white dark:ring-offset-[#151C2C] ring-slate-900 dark:ring-slate-100' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  >
                    {selected && <span className="w-2.5 h-2.5 rounded-full bg-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {subjectError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{subjectError}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-xl cursor-pointer"
            >
              {editingSubject ? 'Guardar cambios' : 'Crear asignatura'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (selectedSubject) {
    const stats = statsMap.get(selectedSubject.id) ?? {
      minutes: 0,
      sessionCount: 0,
      pendingDeliveriesOrLabs: 0,
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectSubject(null)}
            className="min-h-[42px] px-3 -ml-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#131A2B] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Asignaturas
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openEditModal(selectedSubject)}
              aria-label="Editar asignatura"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-[#131A2B] border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteSubject(selectedSubject)}
              aria-label="Eliminar asignatura"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-[#131A2B] border border-rose-200/80 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: hexToRgba(selectedSubject.color, 0.16),
                  color: selectedSubject.color,
                }}
              >
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 break-words">
                  {selectedSubject.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {formatDuration(stats.minutes)} · {stats.sessionCount}{' '}
                  {stats.sessionCount === 1 ? 'sesión' : 'sesiones'} ·{' '}
                  {selectedSubject.completed ? 'Completada' : 'En curso'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
                  ...prev,
                  completed: !prev.completed,
                }))
              }
              className={`min-h-[42px] px-4 py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedSubject.completed
                  ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Check className="w-4 h-4" />
              {selectedSubject.completed ? 'Completada' : 'Marcar completada'}
            </button>
          </div>
        </section>

        <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Elementos internos (Subtareas)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Temas, prácticas, problemas y exámenes resueltos para estudiar
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={selectedSubject.useSubtasks}
                onChange={(e) =>
                  onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
                    ...prev,
                    useSubtasks: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
              />
              Usar subtareas
            </label>
          </div>

          {!selectedSubject.useSubtasks ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Esta asignatura no utiliza subtareas. Al pulsar «Estudiar» podrás registrar el tiempo directamente sobre la asignatura.
            </div>
          ) : (
            <div>
              {selectedSubject.subtasks.length === 0 ? (
                <div className="p-6 text-center space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300">No hay elementos creados todavía.</p>
                  <button
                    type="button"
                    onClick={openCreateSubtask}
                    className="min-h-[42px] px-4 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 rounded-xl cursor-pointer"
                  >
                    Añadir primer elemento
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedSubject.subtasks.map((st) => {
                    const meta = SUBTASK_TYPE_META[st.type];
                    const spent = subtaskMinutesMap.get(st.id) ?? 0;

                    return (
                      <div
                        key={st.id}
                        className="flex items-start gap-3 px-4 sm:px-6 py-3.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleSubtask(st)}
                          aria-label={st.completed ? `Marcar "${st.title}" como pendiente` : `Marcar "${st.title}" como completado`}
                          className="mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          style={
                            st.completed
                              ? { backgroundColor: selectedSubject.color, borderColor: selectedSubject.color }
                              : { borderColor: meta.color }
                          }
                        >
                          {st.completed && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold" style={{ color: meta.color }}>
                              {meta.label}
                            </span>
                            {spent > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums font-mono">{formatDuration(spent)}</span>
                              </>
                            )}
                            {st.linkedToCalendar && st.linkedDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
                                  <CalendarPlus className="w-3 h-3" />
                                  {EVENT_TYPE_META[st.linkedEventType ?? 'entrega'].label} ({st.linkedDate})
                                </span>
                              </>
                            )}
                          </div>
                          <p
                            className={`text-sm font-medium mt-0.5 break-words ${
                              st.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {st.title}
                          </p>
                        </div>

                        <div className="flex items-center shrink-0 -mr-1">
                          <button
                            type="button"
                            onClick={() => openEditSubtask(st)}
                            aria-label={`Editar ${st.title}`}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubtask(st)}
                            aria-label={`Eliminar ${st.title}`}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="px-4 sm:px-6 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <button
                  type="button"
                  onClick={openCreateSubtask}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-500/40 hover:bg-blue-50 dark:hover:bg-blue-500/15 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Añadir elemento
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <NotebookPen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Registro de notas</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Agenda personal de calificaciones (sin cálculo de medias ni ponderaciones)
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="main-grade-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Nota principal de la asignatura
            </label>
            <input
              id="main-grade-input"
              type="text"
              value={selectedSubject.mainGrade}
              onChange={(e) =>
                onUpdateSubjectDetails(selectedSubject.id, (prev) => ({
                  ...prev,
                  mainGrade: e.target.value,
                }))
              }
              placeholder="Ej. 8,5 · Notable · Aprobado"
              className="w-full sm:max-w-xs min-h-[44px] px-3.5 py-2.5 text-sm font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 tabular-nums"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Subnotas guardadas</h4>
            {selectedSubject.subGrades.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-2">
                Aún no has anotado parciales, prácticas ni trabajos.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-hidden">
                {selectedSubject.subGrades.map((sg) => (
                  <div key={sg.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-slate-900/60">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{sg.label}</p>
                      {sg.date && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">{sg.date}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {sg.value}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditGrade(sg)}
                        aria-label={`Editar nota ${sg.label}`}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGrade(sg.id)}
                        aria-label={`Eliminar nota ${sg.label}`}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddOrUpdateGrade} className="pt-2 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={gradeLabel}
                  onChange={(e) => setGradeLabel(e.target.value)}
                  placeholder="Concepto (ej. Parcial 1)"
                  className="sm:col-span-6 min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  required
                />
                <input
                  type="text"
                  value={gradeValue}
                  onChange={(e) => setGradeValue(e.target.value)}
                  placeholder="Nota (ej. 8,5)"
                  className="sm:col-span-3 min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 tabular-nums"
                  required
                />
                <input
                  type="date"
                  value={gradeDate}
                  onChange={(e) => setGradeDate(e.target.value)}
                  aria-label="Fecha de la nota (opcional)"
                  className="sm:col-span-3 min-h-[42px] px-2.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-xl cursor-pointer"
                >
                  {editingGradeId ? 'Guardar subnota' : 'Añadir subnota'}
                </button>
                {editingGradeId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGradeId(null);
                      setGradeLabel('');
                      setGradeValue('');
                      setGradeDate('');
                    }}
                    className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </div>
        </section>

        {subtaskModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-[2px] animate-fade-in"
            role="dialog"
            aria-modal="true"
            onClick={() => setSubtaskModalOpen(false)}
          >
            <div
              className="w-full sm:max-w-md bg-white dark:bg-[#151C2C] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-sheet-up max-h-[90dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mt-3 shrink-0" />
              <div className="flex items-center justify-between px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {editingSubtask ? 'Editar elemento' : 'Nuevo elemento'}
                </h3>
                <button
                  type="button"
                  onClick={() => setSubtaskModalOpen(false)}
                  aria-label="Cerrar"
                  className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveSubtaskSubmit} className="px-5 sm:px-6 py-5 space-y-4 overflow-y-auto">
                <div>
                  <label htmlFor="st-title" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Título
                  </label>
                  <input
                    id="st-title"
                    type="text"
                    value={stTitle}
                    onChange={(e) => {
                      setStTitle(e.target.value);
                      setStError('');
                    }}
                    placeholder="Ej. Tema 5: Grafos dirigidos"
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="st-type" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Tipo de elemento
                  </label>
                  <select
                    id="st-type"
                    value={stType}
                    onChange={(e) => setStType(e.target.value as SubtaskType)}
                    className={inputClass}
                  >
                    {SUBTASK_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {SUBTASK_TYPE_META[t].label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stLinkToCal}
                    onChange={(e) => setStLinkToCal(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                      Mostrar en Tareas y calendario de Inicio
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Añade una fecha límite para que aparezca como entrega, práctica o examen.
                    </span>
                  </div>
                </label>

                {stLinkToCal && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label htmlFor="st-ev-type" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Mostrar como
                      </label>
                      <select
                        id="st-ev-type"
                        value={stEventType}
                        onChange={(e) => setStEventType(e.target.value as EventType)}
                        className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                      >
                        <option value="entrega">Entrega</option>
                        <option value="practica">Práctica</option>
                        <option value="examen">Examen</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="st-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Fecha
                        </label>
                        <input
                          id="st-date"
                          type="date"
                          value={stDate}
                          onChange={(e) => setStDate(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 tabular-nums"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="st-time" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Hora
                        </label>
                        <input
                          id="st-time"
                          type="time"
                          value={stTime}
                          onChange={(e) => setStTime(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {stError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{stError}</p>}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubtaskModalOpen(false)}
                    className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-xl cursor-pointer"
                  >
                    {editingSubtask ? 'Guardar' : 'Añadir'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {subjectModal}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">Asignaturas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {subjects.length} {subjects.length === 1 ? 'asignatura' : 'asignaturas'} ·{' '}
            {formatDuration(totalMinutesAll)} acumulados
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Nueva asignatura
        </button>
      </div>

      {subjects.length === 0 ? (
        <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-6 py-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Todavía no has añadido asignaturas</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
            Empieza añadiendo las asignaturas del curso para registrar tiempo, subtareas, entregas y notas.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-2 min-h-[42px] px-4 py-2 text-sm font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 rounded-xl cursor-pointer"
          >
            Añadir asignatura
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          {subjects.map((subject) => {
            const stats = statsMap.get(subject.id) ?? {
              minutes: 0,
              sessionCount: 0,
              pendingDeliveriesOrLabs: 0,
            };
            const hasPendingAlert = stats.pendingDeliveriesOrLabs > 0;

            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => onSelectSubject(subject.id)}
                className="w-full text-left bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: hexToRgba(subject.color, 0.16),
                        color: subject.color,
                      }}
                    >
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {subject.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                        {subject.completed ? 'Completada' : 'En curso'} ·{' '}
                        {subject.useSubtasks
                          ? `${subject.subtasks.length} subtareas`
                          : 'Sin subtareas'}
                        {subject.mainGrade ? ` · Nota: ${subject.mainGrade}` : ''}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                    {formatDuration(stats.minutes)}
                  </span>

                  {hasPendingAlert && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 shrink-0">
                      <span className="w-2 h-2 rounded-full bg-red-600 dark:bg-red-500" aria-hidden="true" />
                      {stats.pendingDeliveriesOrLabs === 1
                        ? 'Entrega/práctica pendiente'
                        : `${stats.pendingDeliveriesOrLabs} pendientes`}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {subjectModal}
    </div>
  );
}
