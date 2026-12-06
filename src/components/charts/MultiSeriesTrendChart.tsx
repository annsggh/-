import { useState } from 'react';

export interface TrendSeries {
  label: string;
  counts: number[];
  color: string;
  dashArray?: string;
}

interface TrendNote {
  label: string;
  count: number;
  detail: string;
}

const numberFormatter = new Intl.NumberFormat('ru-RU');

function formatDateLabel(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}

export function MultiSeriesTrendChart({
  title,
  description,
  dates,
  series,
  emptyMessage,
  note,
}: {
  title: string;
  description: string;
  dates: string[];
  series: TrendSeries[];
  emptyMessage: string;
  note?: TrendNote;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const width = 900;
  const height = 340;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 22;
  const padBottom = 38;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const maxCount = Math.max(1, ...series.flatMap((item) => item.counts));
  const tickStep = Math.max(1, Math.ceil(maxCount / 4));
  const axisMax = tickStep * 4;
  const ticks = Array.from({ length: 5 }, (_, index) => index * tickStep);
  const labelStride = dates.length > 10 ? Math.ceil(dates.length / 8) : 1;
  const getX = (index: number) =>
    dates.length <= 1
      ? padLeft + plotWidth / 2
      : padLeft + (index / (dates.length - 1)) * plotWidth;
  const getY = (count: number) =>
    padTop + plotHeight - (count / axisMax) * plotHeight;
  const hoveredDate =
    hoveredIndex === null ? null : dates[hoveredIndex] ?? null;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-900">
            {title}
          </h3>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        {note && note.count > 0 && (
          <div className="inline-flex flex-wrap items-center gap-x-1 rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-xs text-slate-300">
            <span>{note.label} ·</span>
            <span className="font-mono-tabular font-semibold text-white">
              {numberFormatter.format(note.count)}
            </span>
            <span className="text-slate-400">{note.detail}</span>
          </div>
        )}
      </div>

      {dates.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
          {emptyMessage}
        </p>
      ) : (
        <>
          <div className="relative mt-4 overflow-x-auto">
            <div
              className="relative min-w-[760px]"
              role="group"
              tabIndex={0}
              aria-label={`${title}, ось Y от 0 до ${numberFormatter.format(axisMax)}. Используйте стрелки влево и вправо для просмотра дат.`}
              onFocus={() => setHoveredIndex((index) => index ?? 0)}
              onBlur={() => setHoveredIndex(null)}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                setHoveredIndex((index) => {
                  const currentIndex = index ?? 0;
                  return Math.max(
                    0,
                    Math.min(
                      dates.length - 1,
                      currentIndex + (event.key === 'ArrowRight' ? 1 : -1)
                    )
                  );
                });
              }}
            >
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="block h-auto w-full"
                aria-hidden="true"
              >
                {ticks.map((tick) => {
                  const y = getY(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={width - padRight}
                        y2={y}
                        stroke="#B0B5C0"
                        strokeOpacity="0.3"
                        strokeDasharray={tick === 0 ? undefined : '3 4'}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 text-[12px] font-mono-tabular"
                      >
                        {numberFormatter.format(tick)}
                      </text>
                    </g>
                  );
                })}
                {series.map((item) => {
                  const linePath = item.counts
                    .map(
                      (count, index) =>
                        `${index === 0 ? 'M' : 'L'} ${getX(index).toFixed(1)} ${getY(count).toFixed(1)}`
                    )
                    .join(' ');
                  return (
                    <g key={item.label}>
                      <path
                        d={linePath}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="2.5"
                        strokeDasharray={item.dashArray}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {item.counts.map((count, index) => (
                        <circle
                          key={`${item.label}-${dates[index]}`}
                          cx={getX(index)}
                          cy={getY(count)}
                          r={hoveredIndex === index ? 4.5 : 3}
                          fill={item.color}
                          stroke="#252F47"
                          strokeWidth="1.5"
                        />
                      ))}
                    </g>
                  );
                })}
                {dates.map((date, index) => {
                  const x = getX(index);
                  const left =
                    index === 0 ? padLeft : (getX(index - 1) + x) / 2;
                  const right =
                    index === dates.length - 1
                      ? padLeft + plotWidth
                      : (x + getX(index + 1)) / 2;
                  const textAnchor =
                    dates.length === 1
                      ? 'middle'
                      : index === 0
                        ? 'start'
                        : index === dates.length - 1
                          ? 'end'
                          : 'middle';
                  const accessibleValues = series
                    .map(
                      (item) =>
                        `${item.label}: ${numberFormatter.format(item.counts[index])}`
                    )
                    .join('; ');
                  return (
                    <g key={date}>
                      {(index % labelStride === 0 || index === dates.length - 1) && (
                        <text
                          x={x}
                          y={height - 8}
                          textAnchor={textAnchor}
                          className="fill-slate-500 text-[12px] font-mono-tabular"
                        >
                          {formatDateLabel(date)}
                        </text>
                      )}
                      <rect
                        x={left}
                        y={padTop}
                        width={Math.max(1, right - left)}
                        height={plotHeight}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredIndex(index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                      >
                        <title>{`${formatDateLabel(date)}: ${accessibleValues}`}</title>
                      </rect>
                    </g>
                  );
                })}
              </svg>
              {hoveredDate && hoveredIndex !== null && (
                <div
                  role="tooltip"
                  aria-live="polite"
                  className="pointer-events-none absolute top-3 z-10 max-h-56 min-w-[190px] max-w-[min(320px,90%)] overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
                  style={{
                    left:
                      hoveredIndex > dates.length * 0.65
                        ? 'auto'
                        : `${Math.min(72, (hoveredIndex / Math.max(1, dates.length - 1)) * 80 + 4)}%`,
                    right:
                      hoveredIndex > dates.length * 0.65
                        ? `${Math.min(68, ((dates.length - 1 - hoveredIndex) / Math.max(1, dates.length - 1)) * 80 + 4)}%`
                        : 'auto',
                  }}
                >
                  <div className="border-b border-slate-700 pb-1 font-medium text-slate-200">
                    {formatDateLabel(hoveredDate)}
                  </div>
                  <ul className="mt-1 space-y-1">
                    {series.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-0.5 w-3 shrink-0"
                            style={{
                              backgroundColor: item.color,
                              borderTop: item.dashArray
                                ? `1px dashed ${item.color}`
                                : undefined,
                            }}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="font-mono-tabular font-semibold">
                          {numberFormatter.format(item.counts[hoveredIndex])}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <ul
            className="mt-3 flex flex-wrap gap-x-4 gap-y-2"
            aria-label={`Легенда: ${title}`}
          >
            {series.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-2 text-xs text-slate-500"
              >
                <svg aria-hidden="true" viewBox="0 0 24 8" className="h-2 w-6 shrink-0">
                  <line
                    x1="0"
                    y1="4"
                    x2="24"
                    y2="4"
                    stroke={item.color}
                    strokeWidth="2.5"
                    strokeDasharray={item.dashArray}
                  />
                </svg>
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
