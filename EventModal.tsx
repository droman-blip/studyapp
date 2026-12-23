import { FileText, FlaskConical, GraduationCap, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CalendarEvent, EventType, Subject } from '../types';
import { getTodayString, hexToRgba } from '../utils/dateUtils';
import { SUBTASK_TYPE_META } from '../utils/studyUtils';

interface EventModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  editingEvent?: CalendarEvent | null;
  defaultDate?: string;
  defaultType?: EventType;
  onSave: (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'completed'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
  onGoToSubjects: () => void;
}

export function EventModal({
  open,
  onClose,
  subjects,
  editingEvent,
  defaultDate,
  defaultType = 'entrega',
  onSave,
  onDelete,
  onGoToSubjects,
}: EventModalProps) {
  const [type, setType] = useState<EventType>(defaultType);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [subtaskId, setSubtaskId] = useState<string>('');
  const [date, setDate] = useState(defaultDate || getTodayString());
  const [time, setTime] = useState('18:00');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingEvent) {
      setType(editingEvent.type);
      setTitle(editingEvent.title);
      setSubjectId(editingEvent.subjectId);
      setSubtaskId(editingEvent.subtaskId ?? '');
      setDate(editingEvent.date);
      setTime(editingEvent.time);
      setNotes(editingEvent.notes ?? '');
    } else {
      setType(defaultType);
      setTitle('');
      setSubjectId(subjects[0]?.id ?? '');
      setSubtaskId('');
      setDate(defaultDate || getTodayString());
      setTime(defaultType === 'examen' ? '09:30' : '23:59');
      setNotes('');
    }
  }, [open, editingEvent, defaultDate, defaultType, subjects]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedSubject = subjects.find((s) => s.id === subjectId);
  const availableSubtasks = selectedSubject?.useSubtasks ? selectedSubject.subtasks : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Escribe un título.');
      return;
    }
    if (!subjectId) {
      setError('Selecciona una asignatura.');
      return;
    }
    if (!date) {
      setError('Selecciona una fecha válida.');
      return;
    }

    onSave(
      {
        type,
        title: title.trim(),
        subjectId,
        subtaskId: subtaskId || undefined,
        date,
        time: time || '18:00',
        notes: notes.trim() || undefined,
      },
      editingEvent?.id
    );
    onClose();
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#151C2C] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 max-h-[92dvh] flex flex-col overflow-hidden animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h2 id="event-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingEvent ? 'Editar evento' : 'Nuevo evento'}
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

        <div className="overflow-y-auto px-5 sm:px-6 py-5 overscroll-contain">
          {subjects.length === 0 ? (
            <div className="text-center py-8 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Crea primero una asignatura para poder añadir entregas, prácticas o exámenes.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToSubjects();
                }}
                className="min-h-[44px] px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-500 cursor-pointer"
              >
                Ir a Asignaturas
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Tipo</span>
                <div className="grid grid-cols-3 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                  {(
                    [
                      { id: 'entrega', label: 'Entrega', Icon: FileText },
                      { id: 'practica', label: 'Práctica', Icon: FlaskConical },
                      { id: 'examen', label: 'Examen', Icon: GraduationCap },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setType(id)}
                      className={`min-h-[42px] px-2 text-xs sm:text-sm font-medium rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        type === id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="event-title" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Título
                </label>
                <input
                  id="event-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setError('');
                  }}
                  placeholder={
                    type === 'examen'
                      ? 'Ej. Parcial de Estructuras'
                      : type === 'practica'
                        ? 'Ej. Práctica de laboratorio 3'
                        : 'Ej. Entrega de ejercicios Tema 4'
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Asignatura</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {subjects.map((subject) => {
                    const selected = subject.id === subjectId;
                    return (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => {
                          setSubjectId(subject.id);
                          setSubtaskId('');
                        }}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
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
                        />
                        <span className="truncate">{subject.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {availableSubtasks.length > 0 && (
                <div>
                  <label htmlFor="event-subtask" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Vincular con subtarea (opcional)
                  </label>
                  <select
                    id="event-subtask"
                    value={subtaskId}
                    onChange={(e) => setSubtaskId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Sin subtarea vinculada</option>
                    {availableSubtasks.map((st) => (
                      <option key={st.id} value={st.id}>
                        {SUBTASK_TYPE_META[st.type].label}: {st.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="event-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Fecha
                  </label>
                  <input
                    id="event-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`${inputClass} tabular-nums px-3`}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="event-time" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Hora
                  </label>
                  <input
                    id="event-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className={`${inputClass} tabular-nums px-3`}
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="event-notes" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Notas (opcional)
                </label>
                <textarea
                  id="event-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Aula, requisitos de entrega, materiales..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none"
                />
              </div>

              {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

              <div className="flex items-center gap-2.5 pt-1">
                {editingEvent && onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingEvent.id);
                      onClose();
                    }}
                    aria-label="Eliminar evento"
                    className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {editingEvent
                    ? 'Guardar cambios'
                    : type === 'examen'
                      ? 'Añadir examen'
                      : type === 'practica'
                        ? 'Añadir práctica'
                        : 'Añadir entrega'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
