import {
  BookCheck,
  Download,
  Minus,
  Moon,
  NotebookPen,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { StudySession, Subject, ThemeMode, UserProfile } from '../types';
import {
  formatDuration,
  formatFullDate,
  getInitials,
  getTodayString,
  parseLocalDate,
  WEEKDAYS_LETTER,
} from '../utils/dateUtils';
import { getHeatmapDays, getMoodColor, getMoodLabel } from '../utils/studyUtils';

interface ProfileViewProps {
  profile: UserProfile;
  theme: ThemeMode;
  subjects: Subject[];
  sessions: StudySession[];
  totalMinutes: number;
  sessionCount: number;
  eventCount: number;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onExportData: () => void;
  onRequestClearData: () => void;
}

const GOAL_PRESETS = [10, 15, 16, 20, 25, 30];

export function ProfileView({
  profile,
  theme,
  subjects,
  sessions,
  totalMinutes,
  sessionCount,
  eventCount,
  onUpdateProfile,
  onChangeTheme,
  onExportData,
  onRequestClearData,
}: ProfileViewProps) {
  const today = getTodayString();
  const isDark = theme === 'dark';
  const heatmapDays = useMemo(() => getHeatmapDays(5), []);
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<string>(today);

  const moodByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        sessions: StudySession[];
        totalMinutes: number;
        avgMood: number;
        avgProductivity: number | null;
      }
    >();

    const grouped = new Map<string, StudySession[]>();
    sessions.forEach((s) => {
      const list = grouped.get(s.date) ?? [];
      list.push(s);
      grouped.set(s.date, list);
    });

    grouped.forEach((list, date) => {
      const moods = list
        .map((s) => s.moodEnd ?? s.moodStart)
        .filter((v): v is number => typeof v === 'number');
      const prods = list
        .map((s) => s.productivity)
        .filter((v): v is number => typeof v === 'number');

      const avgMood =
        moods.length > 0 ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : 0;
      const avgProductivity =
        prods.length > 0 ? Math.round((prods.reduce((a, b) => a + b, 0) / prods.length) * 10) / 10 : null;
      const totalMins = list.reduce((sum, s) => sum + s.durationMinutes, 0);

      map.set(date, {
        sessions: list,
        totalMinutes: totalMins,
        avgMood,
        avgProductivity,
      });
    });

    return map;
  }, [sessions]);

  const selectedDayData = moodByDate.get(selectedHeatmapDay);

  const completedSubjects = subjects.filter((s) => s.completed).length;
  const activeSubjects = subjects.length - completedSubjects;
  const subjectsWithGrades = subjects.filter(
    (s) => s.mainGrade.trim() !== '' || s.subGrades.length > 0
  );

  const adjustGoal = (delta: number) => {
    const next = Math.max(1, Math.min(80, profile.weeklyGoalHours + delta));
    onUpdateProfile({ weeklyGoalHours: next });
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">Usuario</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Perfil, apariencia, objetivo semanal y resumen personal
        </p>
      </div>

      {/* Student Card (fixed default avatar color, name only) */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-5">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <div
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-white text-lg sm:text-xl font-bold shrink-0 shadow-xs bg-blue-600"
            aria-hidden="true"
          >
            {getInitials(profile.name)}
          </div>
          <div className="flex-1 min-w-0">
            <label htmlFor="profile-name" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Nombre del estudiante
            </label>
            <input
              id="profile-name"
              type="text"
              value={profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
              placeholder="Escribe tu nombre"
              className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 tabular-nums">
          <div>
            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">{formatDuration(totalMinutes)}</p>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Estudiado</p>
          </div>
          <div>
            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">{sessionCount}</p>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Sesiones</p>
          </div>
          <div>
            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {subjects.length} · {eventCount}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Asig. · Eventos</p>
          </div>
        </div>
      </section>

      {/* Theme Switcher */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Apariencia</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Elige entre modo oscuro y modo claro
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => onChangeTheme('dark')}
            className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
              isDark
                ? 'bg-slate-800 text-slate-100 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Oscuro
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme('light')}
            className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
              !isDark
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Claro
          </button>
        </div>
      </section>

      {/* Weekly Goal Card */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Objetivo semanal</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Actualiza al instante la barra de progreso de Inicio
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => adjustGoal(-1)}
              aria-label="Restar 1 hora"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="min-w-[54px] text-center font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {profile.weeklyGoalHours} h
            </span>
            <button
              type="button"
              onClick={() => adjustGoal(1)}
              aria-label="Sumar 1 hora"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <input
            type="range"
            min={1}
            max={50}
            step={1}
            value={Math.min(50, profile.weeklyGoalHours)}
            onChange={(e) => onUpdateProfile({ weeklyGoalHours: Number(e.target.value) })}
            aria-label="Horas de estudio objetivo por semana"
            className="w-full accent-blue-500 cursor-pointer"
          />
          <div className="flex flex-wrap gap-1.5">
            {GOAL_PRESETS.map((hours) => {
              const active = profile.weeklyGoalHours === hours;
              return (
                <button
                  key={hours}
                  type="button"
                  onClick={() => onUpdateProfile({ weeklyGoalHours: hours })}
                  className={`min-h-[34px] px-3 text-xs font-medium rounded-lg border transition-colors tabular-nums cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  {hours} h
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mood Heatmap */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Mapa de estado de ánimo</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Últimas 5 semanas · Toca cualquier día para ver su resumen
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>1</span>
            {[2, 4, 6, 8, 10].map((v) => (
              <span
                key={v}
                className="w-3 h-3 rounded-[4px]"
                style={{ backgroundColor: getMoodColor(v) }}
                aria-hidden="true"
              />
            ))}
            <span>10</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {WEEKDAYS_LETTER.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {heatmapDays.map((dateStr) => {
              const info = moodByDate.get(dateStr);
              const score = info?.avgMood ?? 0;
              const isSelected = selectedHeatmapDay === dateStr;
              const isFuture = dateStr > today;
              const dayNum = parseLocalDate(dateStr).getDate();

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedHeatmapDay(dateStr)}
                  aria-label={`${formatFullDate(dateStr)}: ${score > 0 ? `ánimo ${score}/10` : 'sin registro'}`}
                  className={`aspect-square rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer tabular-nums ${
                    isSelected
                      ? 'ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-1 ring-offset-white dark:ring-offset-[#131A2B]'
                      : ''
                  } ${isFuture ? 'opacity-35' : ''}`}
                  style={{
                    backgroundColor:
                      score > 0
                        ? getMoodColor(Math.round(score))
                        : isDark
                          ? '#1E273A'
                          : '#F1F5F9',
                  }}
                >
                  <span
                    className={`text-[11px] sm:text-xs font-semibold leading-none ${
                      score > 0
                        ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {dayNum}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-slate-800 dark:text-slate-200">{formatFullDate(selectedHeatmapDay)}</p>
            {selectedDayData ? (
              <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {selectedDayData.sessions.length}{' '}
                {selectedDayData.sessions.length === 1 ? 'sesión' : 'sesiones'} ·{' '}
                {formatDuration(selectedDayData.totalMinutes)}
                {selectedDayData.avgProductivity !== null
                  ? ` · Prod. ${selectedDayData.avgProductivity}/10`
                  : ''}
              </p>
            ) : (
              <p className="text-slate-500 dark:text-slate-400 mt-0.5">Sin sesiones ni ánimo registrado este día.</p>
            )}
          </div>
          {selectedDayData && selectedDayData.avgMood > 0 && (
            <div className="flex items-center gap-2 shrink-0 tabular-nums">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: getMoodColor(Math.round(selectedDayData.avgMood)) }}
              />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {selectedDayData.avgMood}/10 · {getMoodLabel(Math.round(selectedDayData.avgMood))}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Global Subjects Status */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BookCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Estado global de asignaturas</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {subjects.length} {subjects.length === 1 ? 'asignatura total' : 'asignaturas totales'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 leading-none">{activeSubjects}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">En curso</p>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/25">
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 leading-none">{completedSubjects}</p>
            <p className="text-xs text-emerald-700/80 dark:text-emerald-400/80 mt-1">Completadas</p>
          </div>
        </div>

        {subjects.length > 0 && (
          <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.round((completedSubjects / subjects.length) * 100)}%` }}
            />
          </div>
        )}
      </section>

      {/* Saved Grades Read-only Overview */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
            <NotebookPen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Calificaciones guardadas</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Vista de solo lectura · No se calculan medias ni ponderaciones
            </p>
          </div>
        </div>

        {subjectsWithGrades.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            Todavía no hay notas guardadas en tus asignaturas.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjectsWithGrades.map((subject) => (
              <div key={subject.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {subject.name}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 shrink-0 tabular-nums">
                    {subject.mainGrade.trim() || '—'}
                  </span>
                </div>

                {subject.subGrades.length > 0 && (
                  <div className="pl-4.5 space-y-1">
                    {subject.subGrades.map((sg) => (
                      <div
                        key={sg.id}
                        className="flex items-baseline justify-between gap-3 text-xs text-slate-600 dark:text-slate-400"
                      >
                        <span className="truncate">{sg.label}</span>
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-200 shrink-0 tabular-nums">
                          {sg.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Data Backup & Clear */}
      <section className="bg-white dark:bg-[#131A2B] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Datos en el dispositivo</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Todo se guarda localmente en este navegador sin cuentas externas.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onExportData}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            Exportar copia JSON
          </button>

          <button
            type="button"
            onClick={onRequestClearData}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-sm font-medium text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Borrar todos los datos
          </button>
        </div>
      </section>
    </div>
  );
}
