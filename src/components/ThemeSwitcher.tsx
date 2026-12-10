import React from 'react';
import { Moon, Sparkles, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/app';

interface ThemeSwitcherProps {
  theme: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  compact?: boolean;
}

const OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'neon', label: 'Neon', icon: Sparkles },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
];

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  theme,
  onChange,
  compact = false,
}) => {
  return (
    <div
      role="group"
      aria-label="Theme selector"
      className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-surface)] shrink-0"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            aria-label={`Switch to ${opt.label} theme`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            {!compact && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
};
