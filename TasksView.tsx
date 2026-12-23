import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CalendarEvent, EventType, Subject } from '../types';
import { formatFullDate, getTodayString } from '../utils/dateUtils';
import { EVENT_TYPE_META } from '../utils/studyUtils';

interface TasksViewProps {
  subjects: Subject[];
  events: CalendarEvent[];
  onToggleComplete: (id: string) => void;
  onAddEvent: () => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (event: CalendarEvent) => void;
}

type FilterMode = 'todo' | EventType;

const TYPE_ICONS: Record<EventType, typeof FileText> = {
  entrega: FileText,
  practica: FlaskConical,
  examen: GraduationCap,
};

export function TasksView({
  subjects,
  events,
  onToggleComplete,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
}: TasksViewProps) {
  const [filter, setFilter] = useState<FilterMode>('todo');
  const [showCompleted, setShowCompleted] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const today = getTodayString();

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const counts = useMemo(() => {
    const entregas = events.filter((e) => e.type === 'entrega' && !e.completed).length;
    const practicas = events.filter((e) => e.type === 'practica' && !e.completed).length;
    const examenes = events.filter((e) => e.type === 'examen' && !e.completed).length;
    const completed = events.filter((e) => e.completed).length;
    return { entregas, practicas, examenes, completed };
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events
      .filter((e) => {
        if (filter !== 'todo' && e.type !== filter) return false;
        if (!showCompleted && e.completed) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const cmpDate = a.date.localeCompare(b.date);
        if (cmpDate !== 0) return cmpDate;
        return a.time.localeCompare(b.time);
      });
  }, [events, filter, showCompleted]);

  const pendingItems = filteredEvents.filter((e) => !e.completed);
  const completedItems = filteredEvents.filter((e) => e.completed);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const renderRow = (event: CalendarEvent) => {
    const subject = subjectMap.get(event.subjectId);
    const color = subject?.color ?? '#64748B';
    const IconComp = TYPE_ICONS[event.type];
    const isExpanded = expandedId === event.id;
    const isOverdue = !event.completed && event.date < today;
    const linkedSubtask = event.subtaskId
      ? subject?.subtasks.find((st) => st.id === event.subtaskId)
      : undefined;

    return (
      <div
        key={event.id}
        className={`transition-colors ${
          event.completed ? 'bg-slate-50/45 dark:bg-slate-900/35' : 'bg-white dark:bg-[#131A2B]'
        }`}
      >
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
          <button
            type="button"
            onClick={() => onToggleComplete(event.id)}
            aria-label={
              event.completed
                ? `Marcar "${event.title}" como pendiente`
                : `Marcar "${event.title}" como completado`
            }
            className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer bg-white dark:bg-slate-900"
            style={
              event.completed
                ? { backgroundColor: color, borderColor: color }
                : { borderColor: color }
            }
          >
            {event.completed && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
          </button>

          <button
            type="button"
            onClick={() => toggleExpand(event.id)}
            aria-expanded={isExpanded}
            className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left min-h-[36px] cursor-pointer"
          >
            <div className="min-w-0">
              <h3
                className={`text-sm sm:text-[15px] font-medium leading-snug truncate ${
                  event.completed
                    ? 'line-through text-slate-400 dark:text-slate-500'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {event.title}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span className="truncate">{subject?.name ?? 'Sin asignatura'}</span>
              </div>
            </div>

            <ChevronDown
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                isExpanded ? 'rotate-180 text-slate-700 dark:text-slate-200' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {isExpanded && (
          <div className="px-4 sm:px-5 pb-4 pt-2.5 pl-[52px] sm:pl-[56px] space-y-3 bg-slate-50/60 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 font-semibold" style={{ color }}>
                <IconComp className="w-3.5 h-3.5" />
                {EVENT_TYPE_META[event.type].label}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`tabular-nums ${isOverdue ? 'text-red-500 dark:text-red-400 font-medium' : 'text-slate-600 dark:text-slate-300'}`}>
                {formatFullDate(event.date)} · {event.time}
                {isOverdue ? ' (pasada)' : ''}
              </span>
            </div>

            {linkedSubtask && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Subtarea vinculada:{' '}
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  {linkedSubtask.title}
                </span>
              </p>
            )}

            {event.notes ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {event.notes}
              </p>
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500">Sin descripción adicional.</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onEditEvent(event)}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => onDeleteEvent(event)}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">Tareas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {counts.entregas} ent. · {counts.practicas} prác. · {counts.examenes} exám. pendientes
          </p>
        </div>

        <button
          type="button"
          onClick={onAddEvent}
          className="min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Nuevo evento
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="grid grid-cols-4 sm:inline-flex p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl gap-0.5 w-full sm:w-auto">
          {(
            [
              { id: 'todo', label: 'Todo' },
              { id: 'entrega', label: 'Entregas' },
              { id: 'practica', label: 'Prácticas' },
              { id: 'examen', label: 'Exámenes' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[38px] px-2 sm:px-3.5 text-[11px] sm:text-xs font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer text-center ${
                filter === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCompleted((p) => !p)}
          className="self-start sm:self-auto min-h-[38px] px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-[#131A2B] border border-slate-200/80 dark:border-slate-800 rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          {showCompleted ? (
            <>
              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
              Ocultar completadas
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              Ver completadas ({counts.completed})
            </>
          )}
        </button>
      </div>

      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {filteredEvents.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No hay{' '}
              {filter === 'todo'
                ? 'entregas, prácticas ni exámenes'
                : EVENT_TYPE_META[filter].plural.toLowerCase()}{' '}
              para mostrar
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Todo lo que añadas aquí aparecerá automáticamente en el calendario superior de Inicio.
            </p>
            <button
              type="button"
              onClick={onAddEvent}
              className="mt-2 min-h-[42px] px-4 py-2 text-sm font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 rounded-xl transition-colors cursor-pointer"
            >
              Crear evento
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pendingItems.map(renderRow)}
            {showCompleted && completedItems.length > 0 && (
              <>
                <div className="px-4 sm:px-5 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Completadas ({completedItems.length})
                </div>
                {completedItems.map(renderRow)}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
