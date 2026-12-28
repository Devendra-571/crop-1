import React from 'react';
import type { LifestyleDNA } from '../types';

interface Props {
  primaryDna: LifestyleDNA;
  primaryLabel?: string;
  secondaryDna?: LifestyleDNA | null;
  secondaryLabel?: string;
  size?: number;
}

const AXES: { key: keyof LifestyleDNA; label: string }[] = [
  { key: 'dnaSleepScore', label: 'Early Sleep' },
  { key: 'dnaWakeScore', label: 'Early Wake' },
  { key: 'dnaCleanlinessScore', label: 'Cleanliness' },
  { key: 'dnaNoiseScore', label: 'Noise Tol.' },
  { key: 'dnaSocialScore', label: 'Social' },
  { key: 'dnaPrivacyScore', label: 'Privacy' },
  { key: 'dnaGuestScore', label: 'Guests' },
  { key: 'dnaCookingScore', label: 'Cooking' },
  { key: 'dnaSmokingScore', label: 'Smoking' },
  { key: 'dnaPetScore', label: 'Pets' },
  { key: 'dnaWorkScheduleScore', label: 'WFH Ratio' },
  { key: 'dnaBudgetScore', label: 'Budget' },
];

export const LifestyleDnaRadar: React.FC<Props> = ({
  primaryDna,
  primaryLabel = 'Your DNA',
  secondaryDna = null,
  secondaryLabel = 'Candidate DNA',
  size = 300,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const rings = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / AXES.length - Math.PI / 2;
    const r = (Math.max(6, Math.min(100, value)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const buildPolygon = (dna: LifestyleDNA) =>
    AXES.map((axis, idx) => {
      const pt = getPoint(idx, dna[axis.key] ?? 50);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    }).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible select-none"
        role="img"
        aria-label="12-axis Lifestyle DNA comparison radar chart"
      >
        {rings.map((ring) => {
          const pts = AXES.map((_, idx) => {
            const pt = getPoint(idx, ring);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              className="stroke-slate-200 dark:stroke-slate-700"
              strokeWidth={1}
            />
          );
        })}

        {AXES.map((axis, idx) => {
          const end = getPoint(idx, 100);
          const labelPt = getPoint(idx, 121);
          const anchor =
            labelPt.x < cx - 10 ? 'end' : labelPt.x > cx + 10 ? 'start' : 'middle';
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                className="stroke-slate-200 dark:stroke-slate-700"
                strokeWidth={1}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-medium"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        {secondaryDna && (
          <polygon
            points={buildPolygon(secondaryDna)}
            className="fill-amber-600/15 dark:fill-amber-400/15 stroke-amber-600 dark:stroke-amber-400"
            strokeWidth={2}
          />
        )}

        <polygon
          points={buildPolygon(primaryDna)}
          className="fill-teal-700/20 dark:fill-teal-400/20 stroke-teal-700 dark:stroke-teal-400"
          strokeWidth={2}
        />

        {AXES.map((axis, idx) => {
          const pt = getPoint(idx, primaryDna[axis.key] ?? 50);
          return (
            <circle
              key={`p-${axis.key}`}
              cx={pt.x}
              cy={pt.y}
              r={3}
              className="fill-teal-700 dark:fill-teal-400"
            />
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 bg-teal-700 dark:bg-teal-400 inline-block" />
          {primaryLabel}
        </span>
        {secondaryDna && (
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 bg-amber-600 dark:bg-amber-400 inline-block" />
            {secondaryLabel}
          </span>
        )}
      </div>
    </div>
  );
};
