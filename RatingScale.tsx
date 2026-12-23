import { getMoodColor, getMoodLabel, getProductivityLabel } from '../utils/studyUtils';

interface RatingScaleProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  variant?: 'mood' | 'productivity';
}

export function RatingScale({ label, value, onChange, variant = 'mood' }: RatingScaleProps) {
  const statusText = variant === 'mood' ? getMoodLabel(value) : getProductivityLabel(value);
  const activeColor = variant === 'mood' ? getMoodColor(value) : '#3B82F6';

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</span>
        <span className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
          {value}/10 · {statusText}
        </span>
      </div>
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
        {Array.from({ length: 10 }, (_, idx) => {
          const num = idx + 1;
          const selected = num === value;
          return (
            <button
              key={num}
              type="button"
              onClick={() => onChange(num)}
              aria-label={`${label}: ${num} de 10`}
              aria-pressed={selected}
              className={`min-h-[42px] sm:min-h-[38px] rounded-xl text-sm font-semibold tabular-nums border transition-all cursor-pointer ${
                selected
                  ? 'text-white border-transparent shadow-xs scale-[1.03]'
                  : 'bg-white dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
              style={
                selected
                  ? {
                      backgroundColor: activeColor,
                    }
                  : undefined
              }
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );
}
