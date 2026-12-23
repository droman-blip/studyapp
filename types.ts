export type TabId = 'inicio' | 'tareas' | 'asignaturas' | 'usuario';

export type EventType = 'entrega' | 'practica' | 'examen';

export type SubtaskType = 'tema' | 'practica' | 'problema' | 'examen_resuelto' | 'otro';

export interface Subtask {
  id: string;
  title: string;
  type: SubtaskType;
  completed: boolean;
  /** Optional link to appear in Tareas and upper calendar of Inicio */
  linkedToCalendar?: boolean;
  linkedEventType?: EventType;
  linkedDate?: string;
  linkedTime?: string;
}

export interface SubGrade {
  id: string;
  label: string;
  value: string;
  date?: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  completed?: boolean;
  useSubtasks: boolean;
  subtasks: Subtask[];
  /** Personal agenda notes — NO averages calculated */
  mainGrade: string;
  subGrades: SubGrade[];
}

export interface StudySession {
  id: string;
  subjectId: string;
  subtaskId?: string;
  subtaskType?: SubtaskType;
  /** Local date string YYYY-MM-DD */
  date: string;
  /** Local start time HH:MM */
  startTime: string;
  /** Duration in minutes (positive integer) */
  durationMinutes: number;
  note?: string;
  /** 1 to 10 mood rating at start */
  moodStart?: number;
  /** Optional quick label/emoji selected at start */
  moodTag?: string;
  /** 1 to 10 mood rating at end */
  moodEnd?: number;
  /** 1 to 10 productivity rating */
  productivity?: number;
  createdAt: number;
}

export interface CalendarEvent {
  id: string;
  type: EventType;
  title: string;
  subjectId: string;
  /** Optional link to an internal subtask of the subject */
  subtaskId?: string;
  /** Local date string YYYY-MM-DD */
  date: string;
  /** Local time HH:MM */
  time: string;
  notes?: string;
  completed: boolean;
  createdAt: number;
}

export interface UserProfile {
  name: string;
  avatarColor: string;
  weeklyGoalHours: number;
}

export interface TimerState {
  subjectId: string;
  subtaskId?: string;
  /** Elapsed milliseconds accumulated while previously running/paused */
  elapsedMs: number;
  /** Timestamp (Date.now()) when the current running segment started, or null if paused/stopped */
  startedAt: number | null;
  note: string;
  moodStart: number;
  moodTag?: string;
}

export type ThemeMode = 'dark' | 'light';

export interface AppData {
  subjects: Subject[];
  sessions: StudySession[];
  events: CalendarEvent[];
  profile: UserProfile;
  timer: TimerState;
  theme: ThemeMode;
}
