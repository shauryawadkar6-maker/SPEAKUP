import React from 'react';

interface RadarChartProps {
  values: Array<{ label: string; value: number }>;
  size?: number;
  selectedIndex?: number | null;
  onSelectIndex?: (index: number) => void;
}

export const SkillRadarChart: React.FC<RadarChartProps> = ({
  values,
  size = 280,
  selectedIndex = null,
  onSelectIndex,
}) => {
  const padX = 54;
  const vbWidth = size + padX * 2;
  const centerX = vbWidth / 2;
  const centerY = size / 2;
  const radius = size * 0.31;
  const count = values.length;
  const levels = [25, 50, 75, 100];

  const getPoint = (index: number, val: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, val)) / 100) * radius;
    return {
      x: centerX + r * Math.cos(angle),
      y: centerY + r * Math.sin(angle),
    };
  };

  const dataPoints = values.map((item, idx) => getPoint(idx, item.value));
  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${vbWidth} ${size}`}
      className="w-full max-w-[360px] h-auto mx-auto"
      role="img"
      aria-label="Communication Skill Radar Chart"
    >
      {levels.map((lvl) => {
        const ringPts = values
          .map((_, idx) => {
            const pt = getPoint(idx, lvl);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={lvl}
            points={ringPts}
            fill="none"
            stroke="var(--radar-grid)"
            strokeWidth="1"
          />
        );
      })}

      {values.map((_, idx) => {
        const outer = getPoint(idx, 100);
        const isSelected = selectedIndex === idx;
        return (
          <line
            key={idx}
            x1={centerX}
            y1={centerY}
            x2={outer.x}
            y2={outer.y}
            stroke={isSelected ? 'var(--radar-stroke)' : 'var(--radar-grid)'}
            strokeWidth={isSelected ? '2' : '1'}
          />
        );
      })}

      <polygon
        points={polygonPoints}
        fill="var(--radar-fill)"
        stroke="var(--radar-stroke)"
        strokeWidth="2"
      />

      {dataPoints.map((pt, idx) => {
        const isSelected = selectedIndex === idx;
        return (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r={isSelected ? 6 : 4}
            fill={isSelected ? 'var(--radar-stroke)' : 'var(--radar-dot)'}
            stroke="var(--bg-surface)"
            strokeWidth="1.5"
            className={onSelectIndex ? 'cursor-pointer transition-all' : undefined}
            onClick={() => onSelectIndex?.(idx)}
          />
        );
      })}

      {values.map((item, idx) => {
        const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
        const labelR = radius + 16;
        const lx = centerX + labelR * Math.cos(angle);
        const ly = centerY + labelR * Math.sin(angle);
        const anchor =
          Math.abs(Math.cos(angle)) < 0.2
            ? 'middle'
            : Math.cos(angle) > 0
            ? 'start'
            : 'end';
        const isSelected = selectedIndex === idx;

        return (
          <text
            key={item.label}
            x={lx}
            y={ly}
            textAnchor={anchor}
            dominantBaseline="central"
            onClick={() => onSelectIndex?.(idx)}
            className={`text-[10px] font-medium ${
              onSelectIndex ? 'cursor-pointer' : ''
            } ${
              isSelected
                ? 'fill-[var(--accent-text)] font-bold'
                : 'fill-slate-600 dark:fill-slate-300'
            }`}
          >
            {item.label}
          </text>
        );
      })}
    </svg>
  );
};
