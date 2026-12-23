import { BookOpen, CalendarDays, Clock, ListChecks, User } from 'lucide-react';
import type { TabId } from '../types';
import { formatStopwatch } from '../utils/dateUtils';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenClock: () => void;
  isTimerRunning: boolean;
  timerElapsedMs: number;
  hasRestAlert?: boolean;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenClock,
  isTimerRunning,
  timerElapsedMs,
  hasRestAlert = false,
}: BottomNavProps) {
  const navBtnClass = (tab: TabId) => {
    const active = activeTab === tab;
    return `flex flex-col items-center justify-center min-h-[48px] py-1.5 rounded-xl transition-colors cursor-pointer select-none ${
      active
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
    }`;
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#111726]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/90 pb-safe"
    >
      <div className="max-w-3xl mx-auto px-2 sm:px-6 grid grid-cols-5 items-center h-16">
        <button
          type="button"
          onClick={() => onSelectTab('inicio')}
          aria-current={activeTab === 'inicio' ? 'page' : undefined}
          className={navBtnClass('inicio')}
        >
          <CalendarDays className="w-[22px] h-[22px]" strokeWidth={activeTab === 'inicio' ? 2.25 : 1.85} />
          <span className={`text-[11px] leading-none mt-1 whitespace-nowrap ${activeTab === 'inicio' ? 'font-semibold' : 'font-medium'}`}>
            Inicio
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('tareas')}
          aria-current={activeTab === 'tareas' ? 'page' : undefined}
          className={navBtnClass('tareas')}
        >
          <ListChecks className="w-[22px] h-[22px]" strokeWidth={activeTab === 'tareas' ? 2.25 : 1.85} />
          <span className={`text-[11px] leading-none mt-1 whitespace-nowrap ${activeTab === 'tareas' ? 'font-semibold' : 'font-medium'}`}>
            Tareas
          </span>
        </button>

        <div className="flex flex-col items-center justify-center relative">
          <button
            type="button"
            onClick={onOpenClock}
            aria-label={
              hasRestAlert
                ? 'Aviso de descanso activo: abrir cronómetro'
                : isTimerRunning
                  ? 'Abrir cronómetro en curso'
                  : 'Registrar tiempo de estudio'
            }
            className={`w-14 h-14 -mt-6 rounded-full flex items-center justify-center text-white shadow-lg transition-all duration-150 active:scale-95 cursor-pointer ring-4 ring-[#F4F6F9] dark:ring-[#0B0F19] ${
              hasRestAlert
                ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/30'
                : isTimerRunning
                  ? 'bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white shadow-slate-900/25'
                  : 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/30'
            }`}
          >
            <Clock className="w-6 h-6" strokeWidth={2.2} />
          </button>
          <span
            className={`text-[10px] leading-none mt-1 whitespace-nowrap tabular-nums ${
              hasRestAlert
                ? 'font-semibold text-amber-700 dark:text-amber-400'
                : isTimerRunning
                  ? 'font-mono font-semibold text-slate-900 dark:text-slate-100'
                  : 'font-medium text-slate-500 dark:text-slate-400'
            }`}
          >
            {isTimerRunning
              ? formatStopwatch(timerElapsedMs).slice(0, 5)
              : hasRestAlert
                ? 'Descanso'
                : 'Estudiar'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('asignaturas')}
          aria-current={activeTab === 'asignaturas' ? 'page' : undefined}
          className={navBtnClass('asignaturas')}
        >
          <BookOpen className="w-[22px] h-[22px]" strokeWidth={activeTab === 'asignaturas' ? 2.25 : 1.85} />
          <span className={`text-[11px] leading-none mt-1 whitespace-nowrap ${activeTab === 'asignaturas' ? 'font-semibold' : 'font-medium'}`}>
            Asignaturas
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('usuario')}
          aria-current={activeTab === 'usuario' ? 'page' : undefined}
          className={navBtnClass('usuario')}
        >
          <User className="w-[22px] h-[22px]" strokeWidth={activeTab === 'usuario' ? 2.25 : 1.85} />
          <span className={`text-[11px] leading-none mt-1 whitespace-nowrap ${activeTab === 'usuario' ? 'font-semibold' : 'font-medium'}`}>
            Usuario
          </span>
        </button>
      </div>
    </nav>
  );
}
