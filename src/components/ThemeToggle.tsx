import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { ThemeMode } from '../utils/theme';

interface ThemeToggleProps {
  variant?: 'header' | 'compact' | 'segmented';
  onChange?: (theme: ThemeMode) => void;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'header',
  onChange,
}) => {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();

  if (variant === 'segmented') {
    const options: Array<{
      value: ThemeMode;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      { value: 'light', label: 'Light', icon: Sun },
      { value: 'dark', label: 'Dark', icon: Moon },
    ];

    return (
      <div
        role="group"
        aria-label="Theme preference"
        className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
      >
        {options.map((opt) => {
          const Icon = opt.icon;
          const active = theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (theme === opt.value) return;
                setTheme(opt.value);
                onChange?.(opt.value);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => {
          const next: ThemeMode = isDark ? 'light' : 'dark';
          toggleTheme();
          onChange?.(next);
        }}
        aria-label={label}
        title={label}
        className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        const next: ThemeMode = isDark ? 'light' : 'dark';
        toggleTheme();
        onChange?.(next);
      }}
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center w-9 h-9 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 shrink-0"
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
};
