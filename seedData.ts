import type { AppData } from '../types';

export const SUBJECT_COLORS = [
  { name: 'Azul', value: '#3B82F6' },
  { name: 'Verde azulado', value: '#14B8A6' },
  { name: 'Ámbar', value: '#F59E0B' },
  { name: 'Violeta', value: '#8B5CF6' },
  { name: 'Rosa', value: '#F43F5E' },
  { name: 'Esmeralda', value: '#10B981' },
  { name: 'Índigo', value: '#6366F1' },
  { name: 'Terracota', value: '#F97316' },
  { name: 'Cian', value: '#0EA5E9' },
  { name: 'Grafito', value: '#64748B' },
];

export const STORAGE_KEY = 'estudioapp_data_v3';

export function createEmptyData(): AppData {
  return {
    subjects: [],
    sessions: [],
    events: [],
    profile: {
      name: '',
      avatarColor: '#2563EB',
      weeklyGoalHours: 16,
    },
    timer: {
      subjectId: '',
      elapsedMs: 0,
      startedAt: null,
      note: '',
      moodStart: 7,
      moodTag: 'enfocado',
    },
    theme: 'dark',
  };
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (
      !Array.isArray(parsed.subjects) ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.events) ||
      !parsed.profile
    ) {
      return createEmptyData();
    }
    const fallbackSubjectId = parsed.subjects[0]?.id ?? '';
    return {
      subjects: parsed.subjects.map((s) => ({
        ...s,
        completed: Boolean(s.completed),
        useSubtasks: typeof s.useSubtasks === 'boolean' ? s.useSubtasks : true,
        subtasks: Array.isArray(s.subtasks) ? s.subtasks : [],
        mainGrade: typeof s.mainGrade === 'string' ? s.mainGrade : '',
        subGrades: Array.isArray(s.subGrades) ? s.subGrades : [],
      })),
      sessions: parsed.sessions,
      events: parsed.events,
      profile: {
        name: typeof parsed.profile.name === 'string' ? parsed.profile.name : '',
        avatarColor: '#2563EB',
        weeklyGoalHours:
          typeof parsed.profile.weeklyGoalHours === 'number' && parsed.profile.weeklyGoalHours >= 1
            ? parsed.profile.weeklyGoalHours
            : 16,
      },
      timer:
        parsed.timer && typeof parsed.timer.elapsedMs === 'number'
          ? {
              subjectId: parsed.timer.subjectId || fallbackSubjectId,
              subtaskId: parsed.timer.subtaskId,
              elapsedMs: parsed.timer.elapsedMs,
              startedAt: typeof parsed.timer.startedAt === 'number' ? parsed.timer.startedAt : null,
              note: typeof parsed.timer.note === 'string' ? parsed.timer.note : '',
              moodStart:
                typeof parsed.timer.moodStart === 'number' && parsed.timer.moodStart >= 1
                  ? parsed.timer.moodStart
                  : 7,
              moodTag: typeof parsed.timer.moodTag === 'string' ? parsed.timer.moodTag : 'enfocado',
            }
          : {
              subjectId: fallbackSubjectId,
              elapsedMs: 0,
              startedAt: null,
              note: '',
              moodStart: 7,
              moodTag: 'enfocado',
            },
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return createEmptyData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}
