import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  FlaskConical,
  GraduationCap,
  Plus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CalendarEvent, EventType, StudySession, Subject, SubtaskType } from '../types';
import {
  addDays,
  formatDuration,
  formatDurationCompact,
  formatFullDate,
  formatWeekRange,
  getEndTime,
  getTodayString,
  getWeekDays,
  getWeekStart,
  hexToRgba,
  parseLocalDate,
  WEEKDAYS_LETTER,
  WEEKDAYS_SHORT,
} from '../utils/dateUtils';
import {
  EVENT_TYPE_META,
  getMonthDaysGrid,
  getMoodColor,
  getSpanishMonthYear,
  SUBTASK_TYPE_META,
} from '../utils/studyUtils';

interface HomeViewProps {
  subjects: Subject[];
  sessions: StudySession[];
  events: CalendarEvent[];
  weeklyGoalHours: number;
  selectedWeekStart: string;
  isDark: boolean;
  onWeekChange: (weekStart: string) => void;
  onToggleEventComplete: (id: string) => void;
  onEditSession: (session: StudySession) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onCreateEventOnDate: (date: string) => void;
  onLogStudyOnDate: (date: string) => void;
  onOpenTasks: () => void;
}

const EVENT_TYPE_ICON: Record<EventType, typeof FileText> = {
  entrega: FileText,
  practica: FlaskConical,
  examen: GraduationCap,
};

export function HomeView({
  subjects,
  sessions,
  events,
  weeklyGoalHours,
  selectedWeekStart,
  isDark,
  onWeekChange,
  onToggleEventComplete,
  onEditSession,
  onEditEvent,
  onCreateEventOnDate,
  onLogStudyOnDate,
  onOpenTasks,
}: HomeViewProps) {
  const today = getTodayString();
  const currentWeekStart = getWeekStart(today);
  const isCurrentWeek = selectedWeekStart === currentWeekStart;
  const weekDays = useMemo(() => getWeekDays(selectedWeekStart), [selectedWeekStart]);

  const [mobileSelectedEventDay, setMobileSelectedEventDay] = useState<string>(today);
  const [mobileShowFullEventWeek, setMobileShowFullEventWeek] = useState(false);

  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const [studyCalView, setStudyCalView] = useState<'semana' | 'mes'>('semana');
  const [studyWeekStart, setStudyWeekStart] = useState<string>(currentWeekStart);
  const todayDateObj = useMemo(() => parseLocalDate(today), [today]);
  const [studyMonthYear, setStudyMonthYear] = useState<{ year: number; month: number }>({
    year: todayDateObj.getFullYear(),
    month: todayDateObj.getMonth(),
  });
  const [selectedStudyDay, setSelectedStudyDay] = useState<string>(today);

  const effectiveMobileEventDay = weekDays.includes(mobileSelectedEventDay)
    ? mobileSelectedEventDay
    : weekDays.includes(today)
      ? today
      : weekDays[0];

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const eventWeekData = useMemo(() => {
    return weekDays.map((dayStr) => {
      const dayEvents = events
        .filter((e) => e.date === dayStr)
        .sort((a, b) => {
          const order: Record<EventType, number> = { examen: 0, entrega: 1, practica: 2 };
          if (a.type !== b.type) return order[a.type] - order[b.type];
          return a.time.localeCompare(b.time);
        });
      return {
        date: dayStr,
        dayNumber: parseLocalDate(dayStr).getDate(),
        events: dayEvents,
      };
    });
  }, [weekDays, events]);

  const weeklyEventCount = useMemo(
    () => eventWeekData.reduce((sum, d) => sum + d.events.length, 0),
    [eventWeekData]
  );

  const summaryWeekData = useMemo(() => {
    return weekDays.map((dayStr) => {
      const daySessions = sessions.filter((s) => s.date === dayStr);
      const totalMinutes = daySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
      const bySubject = new Map<string, number>();
      daySessions.forEach((s) => {
        bySubject.set(s.subjectId, (bySubject.get(s.subjectId) ?? 0) + s.durationMinutes);
      });
      return {
        date: dayStr,
        dayNumber: parseLocalDate(dayStr).getDate(),
        sessionCount: daySessions.length,
        totalMinutes,
        segments: Array.from(bySubject.entries()).map(([subjectId, minutes]) => ({
          subjectId,
          minutes,
          color: subjectMap.get(subjectId)?.color ?? '#64748B',
        })),
      };
    });
  }, [weekDays, sessions, subjectMap]);

  const weeklyTotalMinutes = useMemo(
    () => summaryWeekData.reduce((sum, d) => sum + d.totalMinutes, 0),
    [summaryWeekData]
  );
  const weeklyGoalMinutes = Math.max(60, weeklyGoalHours * 60);
  const goalPercentage = Math.min(100, Math.round((weeklyTotalMinutes / weeklyGoalMinutes) * 100));
  const weeklyMaxDayMinutes = useMemo(
    () => Math.max(60, ...summaryWeekData.map((d) => d.totalMinutes)),
    [summaryWeekData]
  );
  const activeDaySummary = hoveredDayIndex !== null ? summaryWeekData[hoveredDayIndex] : null;

  const globalSummary = useMemo(() => {
    type BreakdownKey = SubtaskType | 'general';
    const totals = new Map<
      string,
      { minutes: number; sessionCount: number; breakdown: Map<BreakdownKey, number> }
    >();
    subjects.forEach((s) =>
      totals.set(s.id, { minutes: 0, sessionCount: 0, breakdown: new Map<BreakdownKey, number>() })
    );

    let totalMinutes = 0;
    sessions.forEach((s) => {
      totalMinutes += s.durationMinutes;
      const entry = totals.get(s.subjectId);
      if (!entry) return;
      entry.minutes += s.durationMinutes;
      entry.sessionCount += 1;

      let resolvedType: BreakdownKey = s.subtaskType ?? 'general';
      if (!s.subtaskType && s.subtaskId) {
        const subj = subjectMap.get(s.subjectId);
        const st = subj?.subtasks.find((item) => item.id === s.subtaskId);
        if (st) resolvedType = st.type;
      }
      entry.breakdown.set(resolvedType, (entry.breakdown.get(resolvedType) ?? 0) + s.durationMinutes);
    });

    const rows = subjects
      .map((subject) => {
        const entry = totals.get(subject.id) ?? {
          minutes: 0,
          sessionCount: 0,
          breakdown: new Map<BreakdownKey, number>(),
        };
        const share = totalMinutes > 0 ? Math.round((entry.minutes / totalMinutes) * 100) : 0;
        const breakdownList = Array.from(entry.breakdown.entries())
          .map(([key, mins]: [BreakdownKey, number]) => {
            const meta =
              key === 'general'
                ? { label: 'General', color: '#94A3B8' }
                : {
                    label: SUBTASK_TYPE_META[key].shortLabel,
                    color: SUBTASK_TYPE_META[key].color,
                  };
            return {
              key,
              label: meta.label,
              color: meta.color,
              minutes: mins,
              pct: entry.minutes > 0 ? Math.round((mins / entry.minutes) * 100) : 0,
            };
          })
          .sort((a, b) => b.minutes - a.minutes);

        return {
          subject,
          minutes: entry.minutes,
          sessionCount: entry.sessionCount,
          share,
          breakdownList,
        };
      })
      .sort((a, b) => b.minutes - a.minutes);

    return { totalMinutes, rows };
  }, [subjects, sessions, subjectMap]);

  const studyWeekDays = useMemo(() => getWeekDays(studyWeekStart), [studyWeekStart]);
  const studyWeekData = useMemo(() => {
    return studyWeekDays.map((dayStr) => {
      const daySessions = sessions
        .filter((s) => s.date === dayStr)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      return {
        date: dayStr,
        dayNumber: parseLocalDate(dayStr).getDate(),
        sessions: daySessions,
        totalMinutes: daySessions.reduce((sum, s) => sum + s.durationMinutes, 0),
      };
    });
  }, [studyWeekDays, sessions]);

  const effectiveMobileStudyDay = studyWeekDays.includes(selectedStudyDay)
    ? selectedStudyDay
    : studyWeekDays.includes(today)
      ? today
      : studyWeekDays[0];

  const studyMonthGrid = useMemo(
    () => getMonthDaysGrid(studyMonthYear.year, studyMonthYear.month),
    [studyMonthYear]
  );

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, { sessions: StudySession[]; totalMinutes: number }>();
    sessions.forEach((s) => {
      const entry = map.get(s.date) ?? { sessions: [], totalMinutes: 0 };
      entry.sessions.push(s);
      entry.totalMinutes += s.durationMinutes;
      map.set(s.date, entry);
    });
    map.forEach((entry) => entry.sessions.sort((a, b) => a.startTime.localeCompare(b.startTime)));
    return map;
  }, [sessions]);

  const selectedMonthDaySessions = sessionsByDate.get(selectedStudyDay)?.sessions ?? [];
  const selectedMonthDayMinutes = sessionsByDate.get(selectedStudyDay)?.totalMinutes ?? 0;

  const shiftStudyMonth = (delta: number) => {
    setStudyMonthYear((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const renderEventCard = (event: CalendarEvent) => {
    const subject = subjectMap.get(event.subjectId);
    const color = subject?.color ?? '#64748B';
    const isExam = event.type === 'examen';
    const IconComp = EVENT_TYPE_ICON[event.type];

    return (
      <div
        key={event.id}
        className={`rounded-xl border transition-colors ${
          isExam
            ? ''
            : event.completed
              ? 'border-slate-200/60 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
        }`}
        style={
          isExam
            ? {
                backgroundColor: hexToRgba(color, event.completed ? 0.06 : isDark ? 0.16 : 0.12),
                borderColor: hexToRgba(color, event.completed ? 0.2 : 0.4),
              }
            : undefined
        }
      >
        <div className="flex items-start gap-2 p-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleEventComplete(event.id);
            }}
            aria-label={
              event.completed
                ? `Marcar "${event.title}" como pendiente`
                : `Marcar "${event.title}" como completada`
            }
            className="mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            style={
              event.completed
                ? { backgroundColor: color, borderColor: color }
                : {
                    borderColor: color,
                    backgroundColor: isExam
                      ? hexToRgba(color, 0.14)
                      : isDark
                        ? 'rgba(15, 23, 42, 0.6)'
                        : '#FFFFFF',
                  }
            }
          >
            {event.completed ? (
              <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
            ) : (
              <IconComp className="w-3.5 h-3.5" style={{ color }} />
            )}
          </button>

          <button
            type="button"
            onClick={() => onEditEvent(event)}
            className="flex-1 min-w-0 text-left cursor-pointer"
          >
            <div className="flex items-center flex-wrap gap-x-1.5 text-[11px] leading-tight text-slate-600 dark:text-slate-400 mb-0.5">
              <span className="font-semibold" style={{ color }}>
                {EVENT_TYPE_META[event.type].label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{event.time}</span>
            </div>
            <p
              className={`text-xs font-semibold leading-snug break-words ${
                event.completed
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {event.title}
            </p>
            {subject && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {subject.name}
              </p>
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderStudySessionCard = (session: StudySession) => {
    const subject = subjectMap.get(session.subjectId);
    const color = subject?.color ?? '#64748B';
    const endTime = getEndTime(session.startTime, session.durationMinutes);
    const subtask = session.subtaskId
      ? subject?.subtasks.find((st) => st.id === session.subtaskId)
      : undefined;
    const typeLabel = session.subtaskType
      ? SUBTASK_TYPE_META[session.subtaskType].shortLabel
      : subtask
        ? SUBTASK_TYPE_META[subtask.type].shortLabel
        : null;

    return (
      <button
        key={session.id}
        type="button"
        onClick={() => onEditSession(session)}
        className="w-full text-left rounded-xl p-2.5 transition-transform duration-150 hover:opacity-95 active:scale-[0.985] cursor-pointer"
        style={{
          backgroundColor: hexToRgba(color, isDark ? 0.14 : 0.09),
          border: `1px solid ${hexToRgba(color, isDark ? 0.3 : 0.22)}`,
        }}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] leading-tight tabular-nums">
          <span className="font-mono font-semibold" style={{ color }}>
            {formatDurationCompact(session.durationMinutes)}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {session.startTime}–{endTime}
          </span>
        </div>
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-snug truncate">
          {subject?.name ?? 'Asignatura'}
        </p>
        {(subtask || typeLabel) && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
            {subtask ? subtask.title : typeLabel}
          </p>
        )}
        {(session.moodEnd || session.productivity) && (
          <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
            {session.moodEnd && (
              <span className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: getMoodColor(session.moodEnd) }}
                />
                Ánimo {session.moodStart ?? '–'}→{session.moodEnd}
              </span>
            )}
            {session.productivity && (
              <>
                <span aria-hidden="true">·</span>
                <span>Prod. {session.productivity}/10</span>
              </>
            )}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* 1. UPPER CALENDAR: ONLY Entregas, Prácticas y Exámenes */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              Entregas, prácticas y exámenes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize truncate tabular-nums">
              {formatWeekRange(selectedWeekStart)} · {weeklyEventCount}{' '}
              {weeklyEventCount === 1 ? 'evento' : 'eventos'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={() => {
                  onWeekChange(currentWeekStart);
                  setMobileSelectedEventDay(today);
                }}
                className="min-h-[38px] px-3 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Hoy
              </button>
            )}
            <button
              type="button"
              onClick={() => onWeekChange(addDays(selectedWeekStart, -7))}
              aria-label="Semana anterior"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onWeekChange(addDays(selectedWeekStart, 7))}
              aria-label="Semana siguiente"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-2 bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3 h-3" />
              Entrega
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FlaskConical className="w-3 h-3" />
              Práctica
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="w-3 h-3" />
              Examen
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenTasks}
            className="text-blue-600 dark:text-blue-400 hover:underline font-medium cursor-pointer"
          >
            Gestionar en Tareas
          </button>
        </div>

        {/* Desktop 7-column grid */}
        <div className="hidden md:grid md:grid-cols-7 divide-x divide-slate-100 dark:divide-slate-800">
          {eventWeekData.map((day, index) => {
            const isToday = day.date === today;
            const isEmpty = day.events.length === 0;
            return (
              <div
                key={day.date}
                className={`min-h-[168px] flex flex-col p-2.5 ${isToday ? 'bg-blue-50/35 dark:bg-blue-500/5' : ''}`}
              >
                <div className="flex items-center justify-between mb-2 px-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs font-medium ${isToday ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`}>
                      {WEEKDAYS_SHORT[index]}
                    </span>
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums ${
                        isToday ? 'bg-blue-600 text-white' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                  </div>
                </div>
                <div className="space-y-2 flex-1">
                  {day.events.map(renderEventCard)}
                  {isEmpty && (
                    <button
                      type="button"
                      onClick={() => onCreateEventOnDate(day.date)}
                      className="w-full h-12 rounded-xl border border-dashed border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-500/50 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Añadir
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile 7-day strip */}
        <div className="md:hidden">
          <div className="grid grid-cols-7 gap-1 px-2.5 py-3 border-b border-slate-100 dark:border-slate-800">
            {eventWeekData.map((day, index) => {
              const isToday = day.date === today;
              const isSelected = !mobileShowFullEventWeek && day.date === effectiveMobileEventDay;
              const hasExam = day.events.some((e) => e.type === 'examen' && !e.completed);
              const pendingCount = day.events.filter((e) => !e.completed).length;

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => {
                    setMobileShowFullEventWeek(false);
                    setMobileSelectedEventDay(day.date);
                  }}
                  className={`flex flex-col items-center justify-between py-2 px-1 rounded-xl min-h-[68px] transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isToday
                        ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {WEEKDAYS_LETTER[index]}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{day.dayNumber}</span>
                  <div className="h-3 flex items-center justify-center gap-0.5">
                    {hasExam ? (
                      <GraduationCap className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-slate-800 dark:text-slate-200'}`} />
                    ) : pendingCount > 0 ? (
                      Array.from({ length: Math.min(3, pendingCount) }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-blue-100' : 'bg-blue-500'
                          }`}
                        />
                      ))
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full opacity-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
              {mobileShowFullEventWeek
                ? 'Toda la semana'
                : formatFullDate(effectiveMobileEventDay)}
            </span>
            <button
              type="button"
              onClick={() => setMobileShowFullEventWeek((p) => !p)}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {mobileShowFullEventWeek ? 'Solo día' : 'Ver semana'}
            </button>
          </div>

          <div className="p-4 space-y-3">
            {(mobileShowFullEventWeek
              ? eventWeekData
              : eventWeekData.filter((d) => d.date === effectiveMobileEventDay)
            ).map((day) => {
              if (mobileShowFullEventWeek && day.events.length === 0) return null;
              return (
                <div key={day.date} className="space-y-2">
                  {mobileShowFullEventWeek && (
                    <p
                      className={`text-xs font-semibold ${
                        day.date === today ? 'text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {formatFullDate(day.date)}
                    </p>
                  )}
                  {day.events.length === 0 ? (
                    <div className="py-6 text-center border border-dashed border-slate-200 dark:border-slate-700/80 rounded-2xl">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Sin entregas, prácticas ni exámenes.</p>
                      <button
                        type="button"
                        onClick={() => onCreateEventOnDate(day.date)}
                        className="mt-2.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 rounded-xl transition-colors cursor-pointer"
                      >
                        Añadir evento
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">{day.events.map(renderEventCard)}</div>
                  )}
                </div>
              );
            })}
            {mobileShowFullEventWeek && weeklyEventCount === 0 && (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No hay entregas, prácticas ni exámenes en esta semana.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 2. SUMMARIES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Resumen semanal</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {activeDaySummary
                  ? formatFullDate(activeDaySummary.date)
                  : isCurrentWeek
                    ? 'Progreso de la semana actual'
                    : formatWeekRange(selectedWeekStart)}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums leading-none">
                {activeDaySummary
                  ? formatDuration(activeDaySummary.totalMinutes)
                  : formatDuration(weeklyTotalMinutes)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {activeDaySummary
                  ? `${activeDaySummary.sessionCount} ${activeDaySummary.sessionCount === 1 ? 'sesión' : 'sesiones'}`
                  : `de ${weeklyGoalHours} h · ${goalPercentage}%`}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  goalPercentage >= 100 ? 'bg-emerald-500' : 'bg-blue-500'
                }`}
                style={{ width: `${goalPercentage}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                {goalPercentage >= 100
                  ? 'Objetivo semanal completado'
                  : `Faltan ${formatDuration(Math.max(0, weeklyGoalMinutes - weeklyTotalMinutes))}`}
              </span>
              <span>Objetivo: {weeklyGoalHours} h</span>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex-1 flex flex-col justify-end">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-36">
              {summaryWeekData.map((day, index) => {
                const heightPct = Math.round((day.totalMinutes / weeklyMaxDayMinutes) * 100);
                const isToday = day.date === today;
                const isHovered = hoveredDayIndex === index;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setHoveredDayIndex(index)}
                    onMouseLeave={() => setHoveredDayIndex(null)}
                    onClick={() => setHoveredDayIndex((p) => (p === index ? null : index))}
                    aria-label={`${WEEKDAYS_SHORT[index]}: ${formatDuration(day.totalMinutes)}`}
                    className="flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer"
                  >
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums leading-none h-3">
                      {day.totalMinutes > 0 ? formatDurationCompact(day.totalMinutes) : ''}
                    </span>
                    <div className="w-full max-w-[32px] flex-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg overflow-hidden flex flex-col-reverse">
                      {day.totalMinutes > 0 && (
                        <div
                          className={`w-full flex flex-col-reverse overflow-hidden rounded-t-md transition-opacity ${
                            hoveredDayIndex !== null && !isHovered ? 'opacity-45' : 'opacity-100'
                          }`}
                          style={{ height: `${Math.max(10, heightPct)}%` }}
                        >
                          {day.segments.map((seg) => (
                            <div
                              key={seg.subjectId}
                              style={{
                                height: `${(seg.minutes / day.totalMinutes) * 100}%`,
                                backgroundColor: seg.color,
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-[11px] sm:text-xs font-medium leading-none ${
                        isToday || isHovered
                          ? 'text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {WEEKDAYS_SHORT[index]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Resumen por asignaturas</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Total acumulado y desglose por tipo de subtarea
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums leading-none">
                {formatDuration(globalSummary.totalMinutes)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {sessions.length} {sessions.length === 1 ? 'sesión' : 'sesiones'}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-5 flex-1">
            {globalSummary.rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Crea tu primera asignatura para ver aquí el desglose de tiempo.
              </p>
            ) : (
              globalSummary.rows.map(({ subject, minutes, share, breakdownList }) => (
                <div key={subject.id} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subject.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {subject.name}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatDuration(minutes)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">({share}%)</span>
                    </div>
                  </div>

                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                    {minutes > 0 &&
                      breakdownList.map((item) => (
                        <div
                          key={item.key}
                          title={`${item.label}: ${formatDuration(item.minutes)} (${item.pct}%)`}
                          style={{
                            width: `${(item.minutes / minutes) * 100}%`,
                            backgroundColor:
                              breakdownList.length === 1 && item.key === 'general'
                                ? subject.color
                                : item.color,
                          }}
                        />
                      ))}
                  </div>

                  {breakdownList.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {breakdownList.map((item) => (
                        <span key={item.key} className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                breakdownList.length === 1 && item.key === 'general'
                                  ? subject.color
                                  : item.color,
                            }}
                          />
                          <span>{item.label}</span>
                          <span className="text-slate-700 dark:text-slate-200 font-medium">{item.pct}%</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">Sin sesiones todavía</p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 3. BOTTOM STUDY CALENDAR */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">Calendario de estudio</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize truncate">
              {studyCalView === 'semana'
                ? formatWeekRange(studyWeekStart)
                : getSpanishMonthYear(studyMonthYear.year, studyMonthYear.month)}{' '}
              · Solo sesiones registradas
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg">
              <button
                type="button"
                onClick={() => setStudyCalView('semana')}
                className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  studyCalView === 'semana'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Semana
              </button>
              <button
                type="button"
                onClick={() => setStudyCalView('mes')}
                className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  studyCalView === 'mes'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Mes
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  studyCalView === 'semana'
                    ? setStudyWeekStart(addDays(studyWeekStart, -7))
                    : shiftStudyMonth(-1)
                }
                aria-label={studyCalView === 'semana' ? 'Semana anterior' : 'Mes anterior'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  studyCalView === 'semana'
                    ? setStudyWeekStart(addDays(studyWeekStart, 7))
                    : shiftStudyMonth(1)
                }
                aria-label={studyCalView === 'semana' ? 'Semana siguiente' : 'Mes siguiente'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {studyCalView === 'semana' ? (
          <>
            <div className="hidden md:grid md:grid-cols-7 divide-x divide-slate-100 dark:divide-slate-800">
              {studyWeekData.map((day, index) => {
                const isToday = day.date === today;
                return (
                  <div
                    key={day.date}
                    className={`min-h-[180px] flex flex-col p-2.5 ${isToday ? 'bg-blue-50/30 dark:bg-blue-500/5' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-2 px-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-medium ${isToday ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`}>
                          {WEEKDAYS_SHORT[index]}
                        </span>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums ${
                            isToday ? 'bg-blue-600 text-white' : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {day.dayNumber}
                        </span>
                      </div>
                      {day.totalMinutes > 0 && (
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDurationCompact(day.totalMinutes)}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2 flex-1">
                      {day.sessions.map(renderStudySessionCard)}
                      {day.sessions.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onLogStudyOnDate(day.date)}
                          className="w-full h-12 rounded-xl border border-dashed border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-500/50 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Registrar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="md:hidden">
              <div className="grid grid-cols-7 gap-1 px-2.5 py-3 border-b border-slate-100 dark:border-slate-800">
                {studyWeekData.map((day, index) => {
                  const isToday = day.date === today;
                  const isSelected = day.date === effectiveMobileStudyDay;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedStudyDay(day.date)}
                      className={`flex flex-col items-center py-2 px-1 rounded-xl min-h-[66px] justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : isToday
                            ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className={`text-[11px] ${isSelected ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'}`}>
                        {WEEKDAYS_LETTER[index]}
                      </span>
                      <span className="text-sm font-semibold tabular-nums">{day.dayNumber}</span>
                      <span
                        className={`text-[9px] font-mono tabular-nums ${
                          isSelected ? 'text-blue-200 dark:text-blue-700' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {day.totalMinutes > 0 ? formatDurationCompact(day.totalMinutes) : '–'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="p-4 space-y-2.5">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {formatFullDate(effectiveMobileStudyDay)}
                </p>
                {studyWeekData.find((d) => d.date === effectiveMobileStudyDay)?.sessions.length ? (
                  <div className="space-y-2">
                    {studyWeekData
                      .find((d) => d.date === effectiveMobileStudyDay)
                      ?.sessions.map(renderStudySessionCard)}
                  </div>
                ) : (
                  <div className="py-5 text-center border border-dashed border-slate-200 dark:border-slate-700/80 rounded-xl">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Sin sesiones este día.</p>
                    <button
                      type="button"
                      onClick={() => onLogStudyOnDate(effectiveMobileStudyDay)}
                      className="mt-2 min-h-[38px] px-3.5 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 rounded-xl cursor-pointer"
                    >
                      Registrar sesión
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
              {WEEKDAYS_LETTER.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {studyMonthGrid.map((cell) => {
                const dayInfo = sessionsByDate.get(cell.date);
                const mins = dayInfo?.totalMinutes ?? 0;
                const isSelected = cell.date === selectedStudyDay;
                const isToday = cell.date === today;
                const dayNum = parseLocalDate(cell.date).getDate();
                const intensity = isDark
                  ? mins === 0
                    ? '#1A2235'
                    : mins < 60
                      ? '#1E3A8A'
                      : mins < 120
                        ? '#1D4ED8'
                        : mins < 180
                          ? '#2563EB'
                          : '#3B82F6'
                  : mins === 0
                    ? '#F8FAFC'
                    : mins < 60
                      ? '#DBEAFE'
                      : mins < 120
                        ? '#93C5FD'
                        : mins < 180
                          ? '#3B82F6'
                          : '#1D4ED8';

                const lightTextOnCell = isDark ? mins > 0 : mins >= 120;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedStudyDay(cell.date)}
                    className={`min-h-[46px] sm:min-h-[54px] rounded-xl flex flex-col items-center justify-center p-1 border transition-all cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-slate-900 dark:ring-slate-100 border-transparent'
                        : isToday
                          ? 'border-blue-400'
                          : 'border-slate-100 dark:border-slate-800'
                    } ${!cell.inMonth ? 'opacity-35' : ''}`}
                    style={{ backgroundColor: intensity }}
                  >
                    <span
                      className={`text-xs font-semibold tabular-nums leading-none ${
                        lightTextOnCell ? 'text-white' : 'text-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span
                      className={`text-[9px] sm:text-[10px] font-mono tabular-nums mt-1 leading-none ${
                        lightTextOnCell ? 'text-blue-50' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {mins > 0 ? formatDurationCompact(mins) : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {formatFullDate(selectedStudyDay)}
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {selectedMonthDayMinutes > 0 ? formatDuration(selectedMonthDayMinutes) : 'Sin sesiones'}
                </span>
              </div>
              {selectedMonthDaySessions.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedMonthDaySessions.map(renderStudySessionCard)}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onLogStudyOnDate(selectedStudyDay)}
                  className="w-full min-h-[42px] rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-500/50 transition-colors cursor-pointer"
                >
                  + Registrar estudio en este día
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
