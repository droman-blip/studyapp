import { useCallback, useEffect, useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EventModal } from './components/EventModal';
import { HomeView } from './components/HomeView';
import { ProfileView } from './components/ProfileView';
import { StudyClockModal } from './components/StudyClockModal';
import { SubjectsView } from './components/SubjectsView';
import { TasksView } from './components/TasksView';
import { createEmptyData, loadAppData, saveAppData } from './data/seedData';
import type {
  AppData,
  CalendarEvent,
  StudySession,
  Subject,
  Subtask,
  TabId,
  ThemeMode,
  TimerState,
  UserProfile,
} from './types';
import {
  formatDuration,
  formatFullDate,
  generateId,
  getInitials,
  getTodayString,
  getWeekStart,
} from './utils/dateUtils';
import { evaluateRestAlerts } from './utils/studyUtils';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() =>
    getWeekStart(getTodayString())
  );

  const [clockModalOpen, setClockModalOpen] = useState(false);
  const [clockInitialMode, setClockInitialMode] = useState<'cronometro' | 'manual'>('cronometro');
  const [clockDefaultDate, setClockDefaultDate] = useState<string | undefined>(undefined);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventDefaultDate, setEventDefaultDate] = useState<string | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [nowTick, setNowTick] = useState(() => Date.now());

  const isDark = data.theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  useEffect(() => {
    if (data.timer.startedAt === null) return;
    setNowTick(Date.now());
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [data.timer.startedAt]);

  const liveElapsedMs = useMemo(() => {
    if (data.timer.startedAt === null) return data.timer.elapsedMs;
    return data.timer.elapsedMs + Math.max(0, nowTick - data.timer.startedAt);
  }, [data.timer.elapsedMs, data.timer.startedAt, nowTick]);

  const isTimerRunning = data.timer.startedAt !== null;

  const restAlerts = useMemo(
    () => evaluateRestAlerts(data.sessions, liveElapsedMs, isTimerRunning),
    [data.sessions, liveElapsedMs, isTimerRunning]
  );
  const hasRestAlert = restAlerts.continuousAlert || restAlerts.windowAlert;

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const totalMinutesAll = useMemo(
    () => data.sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [data.sessions]
  );

  const handleChangeTheme = useCallback((theme: ThemeMode) => {
    setData((prev) => ({ ...prev, theme }));
  }, []);

  const handleSaveSession = useCallback(
    (payload: Omit<StudySession, 'id' | 'createdAt'>, existingId?: string) => {
      setData((prev) => {
        if (existingId) {
          return {
            ...prev,
            sessions: prev.sessions.map((s) =>
              s.id === existingId ? { ...s, ...payload } : s
            ),
          };
        }
        const newSession: StudySession = {
          ...payload,
          id: generateId('sess'),
          createdAt: Date.now(),
        };
        return {
          ...prev,
          sessions: [...prev.sessions, newSession],
        };
      });
      setSelectedWeekStart(getWeekStart(payload.date));
      showToast(
        existingId
          ? 'Sesión actualizada'
          : `Sesión guardada · ${formatDuration(payload.durationMinutes)}`
      );
    },
    [showToast]
  );

  const handleDeleteSession = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== id),
      }));
      showToast('Sesión eliminada');
    },
    [showToast]
  );

  const handleTimerChange = useCallback((next: TimerState) => {
    setNowTick(Date.now());
    setData((prev) => ({ ...prev, timer: next }));
  }, []);

  const handleSaveEvent = useCallback(
    (payload: Omit<CalendarEvent, 'id' | 'createdAt' | 'completed'>, existingId?: string) => {
      setData((prev) => {
        if (existingId) {
          return {
            ...prev,
            events: prev.events.map((e) =>
              e.id === existingId ? { ...e, ...payload } : e
            ),
          };
        }
        const newEvent: CalendarEvent = {
          ...payload,
          id: generateId('evt'),
          completed: false,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          events: [...prev.events, newEvent],
        };
      });
      showToast(
        existingId
          ? 'Evento actualizado'
          : payload.type === 'examen'
            ? 'Examen añadido'
            : payload.type === 'practica'
              ? 'Práctica añadida'
              : 'Entrega añadida'
      );
    },
    [showToast]
  );

  const handleToggleEventComplete = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === id ? { ...e, completed: !e.completed } : e
      ),
    }));
  }, []);

  const handleRequestDeleteEvent = useCallback(
    (event: CalendarEvent) => {
      setConfirmState({
        title:
          event.type === 'examen'
            ? 'Eliminar examen'
            : event.type === 'practica'
              ? 'Eliminar práctica'
              : 'Eliminar entrega',
        description: `Se eliminará "${event.title}" de la lista y del calendario de Inicio.`,
        confirmLabel: 'Eliminar',
        destructive: true,
        onConfirm: () => {
          setData((prev) => ({
            ...prev,
            events: prev.events.filter((e) => e.id !== event.id),
          }));
          setConfirmState(null);
          showToast('Evento eliminado');
        },
      });
    },
    [showToast]
  );

  const handleDeleteEventById = useCallback(
    (id: string) => {
      const target = data.events.find((e) => e.id === id);
      if (target) handleRequestDeleteEvent(target);
    },
    [data.events, handleRequestDeleteEvent]
  );

  const handleSaveSubject = useCallback(
    (payload: Pick<Subject, 'name' | 'color'>, existingId?: string) => {
      setData((prev) => {
        if (existingId) {
          return {
            ...prev,
            subjects: prev.subjects.map((s) =>
              s.id === existingId ? { ...s, ...payload } : s
            ),
          };
        }
        const newSubject: Subject = {
          ...payload,
          id: generateId('subj'),
          completed: false,
          useSubtasks: true,
          subtasks: [],
          mainGrade: '',
          subGrades: [],
        };
        const updatedTimer = !prev.timer.subjectId
          ? { ...prev.timer, subjectId: newSubject.id }
          : prev.timer;
        return {
          ...prev,
          subjects: [...prev.subjects, newSubject],
          timer: updatedTimer,
        };
      });
      showToast(existingId ? 'Asignatura actualizada' : 'Asignatura creada');
    },
    [showToast]
  );

  const handleUpdateSubjectDetails = useCallback(
    (subjectId: string, updater: (prev: Subject) => Subject) => {
      setData((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === subjectId ? updater(s) : s)),
      }));
    },
    []
  );

  const handleSyncSubtaskEvent = useCallback(
    (subjectId: string, subtask: Subtask) => {
      if (!subtask.linkedToCalendar || !subtask.linkedDate) return;
      setData((prev) => {
        const existing = prev.events.find(
          (e) => e.subjectId === subjectId && e.subtaskId === subtask.id
        );
        if (existing) {
          return {
            ...prev,
            events: prev.events.map((e) =>
              e.id === existing.id
                ? {
                    ...e,
                    title: subtask.title,
                    type: subtask.linkedEventType ?? 'entrega',
                    date: subtask.linkedDate!,
                    time: subtask.linkedTime ?? '23:59',
                  }
                : e
            ),
          };
        }
        const newEvent: CalendarEvent = {
          id: generateId('evt'),
          type: subtask.linkedEventType ?? 'entrega',
          title: subtask.title,
          subjectId,
          subtaskId: subtask.id,
          date: subtask.linkedDate!,
          time: subtask.linkedTime ?? '23:59',
          completed: subtask.completed,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          events: [...prev.events, newEvent],
        };
      });
      showToast('Vinculado al calendario de Inicio');
    },
    [showToast]
  );

  const handleRemoveSubtaskEvent = useCallback((subjectId: string, subtaskId: string) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.filter(
        (e) => !(e.subjectId === subjectId && e.subtaskId === subtaskId)
      ),
    }));
  }, []);

  const handleRequestDeleteSubject = useCallback(
    (subject: Subject) => {
      const linkedSessions = data.sessions.filter((s) => s.subjectId === subject.id).length;
      const linkedEvents = data.events.filter((e) => e.subjectId === subject.id).length;
      const extraWarning =
        linkedSessions > 0 || linkedEvents > 0
          ? ` También se borrarán ${linkedSessions} ${linkedSessions === 1 ? 'sesión' : 'sesiones'} y ${linkedEvents} ${linkedEvents === 1 ? 'evento' : 'eventos'} asociados.`
          : '';

      setConfirmState({
        title: `Eliminar ${subject.name}`,
        description: `¿Seguro que quieres eliminar esta asignatura?${extraWarning}`,
        confirmLabel: 'Eliminar',
        destructive: true,
        onConfirm: () => {
          setData((prev) => {
            const remainingSubjects = prev.subjects.filter((s) => s.id !== subject.id);
            const nextSubjectId =
              prev.timer.subjectId === subject.id
                ? remainingSubjects[0]?.id ?? ''
                : prev.timer.subjectId;
            return {
              ...prev,
              subjects: remainingSubjects,
              sessions: prev.sessions.filter((s) => s.subjectId !== subject.id),
              events: prev.events.filter((e) => e.subjectId !== subject.id),
              timer: {
                ...prev.timer,
                subjectId: nextSubjectId,
                subtaskId: undefined,
                startedAt: prev.timer.subjectId === subject.id ? null : prev.timer.startedAt,
                elapsedMs: prev.timer.subjectId === subject.id ? 0 : prev.timer.elapsedMs,
              },
            };
          });
          if (selectedSubjectId === subject.id) setSelectedSubjectId(null);
          setConfirmState(null);
          showToast('Asignatura eliminada');
        },
      });
    },
    [data.sessions, data.events, selectedSubjectId, showToast]
  );

  const handleUpdateProfile = useCallback((patch: Partial<UserProfile>) => {
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
  }, []);

  const handleExportData = useCallback(() => {
    try {
      const payload = JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `estudioapp-respaldo-${getTodayString()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast('Copia de seguridad descargada');
    } catch {
      showToast('No se pudo exportar el archivo');
    }
  }, [data, showToast]);

  const handleRequestClearData = useCallback(() => {
    setConfirmState({
      title: 'Borrar todos los datos',
      description:
        'Se eliminarán todas tus asignaturas, sesiones de estudio, tareas, exámenes y notas guardadas en este navegador. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar todo',
      destructive: true,
      onConfirm: () => {
        const empty = createEmptyData();
        setData({ ...empty, theme: data.theme });
        setSelectedSubjectId(null);
        setSelectedWeekStart(getWeekStart(getTodayString()));
        setConfirmState(null);
        showToast('Todos los datos han sido borrados');
      },
    });
  }, [data.theme, showToast]);

  const openClockCenter = () => {
    setEditingSession(null);
    setClockDefaultDate(undefined);
    setClockInitialMode('cronometro');
    setClockModalOpen(true);
  };

  const openLogStudyOnDate = (date: string) => {
    setEditingSession(null);
    setClockDefaultDate(date);
    setClockInitialMode('manual');
    setClockModalOpen(true);
  };

  const openEditSession = (session: StudySession) => {
    setEditingSession(session);
    setClockDefaultDate(session.date);
    setClockInitialMode('manual');
    setClockModalOpen(true);
  };

  const openCreateEvent = (date?: string) => {
    setEditingEvent(null);
    setEventDefaultDate(date);
    setEventModalOpen(true);
  };

  const openEditEvent = (event: CalendarEvent) => {
    setEditingEvent(event);
    setEventDefaultDate(event.date);
    setEventModalOpen(true);
  };

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (tab !== 'asignaturas') setSelectedSubjectId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh bg-[#F4F6F9] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex flex-col overflow-x-hidden transition-colors duration-150">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-3 sm:pb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            EstudioApp
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {formatFullDate(getTodayString())}
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleSelectTab('usuario')}
          aria-label="Abrir perfil de usuario"
          className="flex items-center gap-2 min-h-[42px] pl-1.5 pr-2.5 sm:pr-3 py-1 rounded-full bg-white dark:bg-[#131A2B] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <span className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 bg-blue-600">
            {getInitials(data.profile.name)}
          </span>
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[120px] truncate hidden sm:inline">
            {data.profile.name || 'Usuario'}
          </span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 min-w-0">
        {activeTab === 'inicio' && (
          <HomeView
            subjects={data.subjects}
            sessions={data.sessions}
            events={data.events}
            weeklyGoalHours={data.profile.weeklyGoalHours}
            selectedWeekStart={selectedWeekStart}
            isDark={isDark}
            onWeekChange={setSelectedWeekStart}
            onToggleEventComplete={handleToggleEventComplete}
            onEditSession={openEditSession}
            onEditEvent={openEditEvent}
            onCreateEventOnDate={openCreateEvent}
            onLogStudyOnDate={openLogStudyOnDate}
            onOpenTasks={() => handleSelectTab('tareas')}
          />
        )}

        {activeTab === 'tareas' && (
          <TasksView
            subjects={data.subjects}
            events={data.events}
            onToggleComplete={handleToggleEventComplete}
            onAddEvent={() => openCreateEvent()}
            onEditEvent={openEditEvent}
            onDeleteEvent={handleRequestDeleteEvent}
          />
        )}

        {activeTab === 'asignaturas' && (
          <SubjectsView
            subjects={data.subjects}
            sessions={data.sessions}
            events={data.events}
            selectedSubjectId={selectedSubjectId}
            onSelectSubject={setSelectedSubjectId}
            onSaveSubject={handleSaveSubject}
            onUpdateSubjectDetails={handleUpdateSubjectDetails}
            onSyncSubtaskEvent={handleSyncSubtaskEvent}
            onRemoveSubtaskEvent={handleRemoveSubtaskEvent}
            onRequestDeleteSubject={handleRequestDeleteSubject}
          />
        )}

        {activeTab === 'usuario' && (
          <ProfileView
            profile={data.profile}
            theme={data.theme}
            subjects={data.subjects}
            sessions={data.sessions}
            totalMinutes={totalMinutesAll}
            sessionCount={data.sessions.length}
            eventCount={data.events.length}
            onUpdateProfile={handleUpdateProfile}
            onChangeTheme={handleChangeTheme}
            onExportData={handleExportData}
            onRequestClearData={handleRequestClearData}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenClock={openClockCenter}
        isTimerRunning={isTimerRunning}
        timerElapsedMs={liveElapsedMs}
        hasRestAlert={hasRestAlert}
      />

      <StudyClockModal
        open={clockModalOpen}
        onClose={() => {
          setClockModalOpen(false);
          setEditingSession(null);
        }}
        subjects={data.subjects}
        sessions={data.sessions}
        timer={data.timer}
        liveElapsedMs={liveElapsedMs}
        onTimerChange={handleTimerChange}
        onSaveSession={handleSaveSession}
        onDeleteSession={handleDeleteSession}
        editingSession={editingSession}
        defaultDate={clockDefaultDate}
        initialMode={clockInitialMode}
        onGoToSubjects={() => handleSelectTab('asignaturas')}
      />

      <EventModal
        open={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        subjects={data.subjects}
        editingEvent={editingEvent}
        defaultDate={eventDefaultDate}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEventById}
        onGoToSubjects={() => handleSelectTab('asignaturas')}
      />

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg whitespace-nowrap animate-toast pointer-events-none max-w-[calc(100vw-32px)] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
