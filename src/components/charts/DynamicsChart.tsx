import { useState } from 'react';
import { TimeSeriesPoint } from '../../utils/analytics';

interface DynamicsChartProps {
  data: TimeSeriesPoint[];
  granularity: 'day' | 'week';
  onChangeGranularity: (g: 'day' | 'week') => void;
}

export function DynamicsChart({
  data,
  granularity,
  onChangeGranularity,
}: DynamicsChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    total: true,
    botResolved: true,
    openOrEscalated: true,
  });

  const width = 760;
  const height = 270;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const maxVal = Math.max(
    4,
    ...data.map((d) => Math.max(d.total, d.botResolved, d.escalated + d.unanswered))
  );
  const yStep = Math.ceil(maxVal / 4);
  const yMax = yStep * 4;

  const getX = (idx: number) => {
    if (data.length <= 1) return padLeft + plotWidth / 2;
    return padLeft + (idx / (data.length - 1)) * plotWidth;
  };

  const getY = (val: number) => {
    return padTop + plotHeight - (val / yMax) * plotHeight;
  };

  const buildPath = (accessor: (d: TimeSeriesPoint) => number) => {
    if (data.length === 0) return '';
    return data
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(accessor(d)).toFixed(1)}`)
      .join(' ');
  };

  const buildAreaPath = (accessor: (d: TimeSeriesPoint) => number) => {
    if (data.length === 0) return '';
    const line = buildPath(accessor);
    const lastX = getX(data.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    const baseY = (padTop + plotHeight).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const toggleSeries = (key: keyof typeof visibleSeries) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hoveredPoint = hoveredIndex !== null ? data[hoveredIndex] : null;
  const xLabelStride = data.length > 14 ? Math.ceil(data.length / 8) : data.length > 8 ? 2 : 1;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900">
            Динамика обращений и ответов
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Сравнение общего потока, ответов чат-бота и переданных/открытых вопросов
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeGranularity('day')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                granularity === 'day'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              По дням
            </button>
            <button
              type="button"
              onClick={() => onChangeGranularity('week')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                granularity === 'week'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              По неделям
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Legend */}
      <div className="flex flex-wrap items-center gap-4 mb-3 text-xs">
        <button
          type="button"
          onClick={() => toggleSeries('total')}
          className={`inline-flex items-center gap-2 transition-opacity ${
            visibleSeries.total ? 'opacity-100 text-slate-700' : 'opacity-40 text-slate-400'
          }`}
        >
          <span className="w-3 h-0.5 bg-slate-400 inline-block" />
          <span>Всего обращений</span>
        </button>
        <button
          type="button"
          onClick={() => toggleSeries('botResolved')}
          className={`inline-flex items-center gap-2 transition-opacity ${
            visibleSeries.botResolved ? 'opacity-100 text-slate-700' : 'opacity-40 text-slate-400'
          }`}
        >
          <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
          <span>Решено чат-ботом</span>
        </button>
        <button
          type="button"
          onClick={() => toggleSeries('openOrEscalated')}
          className={`inline-flex items-center gap-2 transition-opacity ${
            visibleSeries.openOrEscalated ? 'opacity-100 text-slate-700' : 'opacity-40 text-slate-400'
          }`}
        >
          <span className="w-3 h-0.5 bg-orange-500 inline-block" />
          <span>Администратору / без ответа</span>
        </button>
      </div>

      {data.length === 0 ? (
        <div className="h-60 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
          Нет данных за выбранный период и фильтры
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label="График динамики обращений"
          >
            <defs>
              <linearGradient id="areaNeutral" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#B0B5C0" stopOpacity="0.13" />
                <stop offset="100%" stopColor="#B0B5C0" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0, 1, 2, 3, 4].map((tick) => {
              const val = tick * yStep;
              const y = getY(val);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#B0B5C0"
                    strokeOpacity="0.28"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono-tabular"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Area & lines */}
            {visibleSeries.total && data.length > 1 && (
              <path d={buildAreaPath((d) => d.total)} fill="url(#areaNeutral)" />
            )}

            {visibleSeries.total && (
              <path
                d={buildPath((d) => d.total)}
                fill="none"
                stroke="#B0B5C0"
                strokeOpacity="0.9"
                strokeWidth="2.75"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {visibleSeries.botResolved && (
              <path
                d={buildPath((d) => d.botResolved)}
                fill="none"
                stroke="#2ECC71"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {visibleSeries.openOrEscalated && (
              <path
                d={buildPath((d) => d.escalated + d.unanswered)}
                fill="none"
                stroke="#E67E22"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Hover vertical guideline */}
            {hoveredIndex !== null && data[hoveredIndex] && (
              <line
                x1={getX(hoveredIndex)}
                y1={padTop}
                x2={getX(hoveredIndex)}
                y2={padTop + plotHeight}
                stroke="#B0B5C0"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            )}

            {/* Data points & interactive hover columns */}
            {data.map((d, i) => {
              const cx = getX(i);
              const isHovered = hoveredIndex === i;
              const sliceWidth = data.length > 1 ? plotWidth / (data.length - 1) : plotWidth;
              return (
                <g key={d.key}>
                  {i % xLabelStride === 0 && (
                    <text
                      x={cx}
                      y={height - 10}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-mono-tabular"
                    >
                      {d.label}
                    </text>
                  )}

                  {visibleSeries.total && (isHovered || data.length <= 15) && (
                    <circle
                      cx={cx}
                      cy={getY(d.total)}
                      r={isHovered ? 4.5 : 2.5}
                      fill="#B0B5C0"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  )}
                  {visibleSeries.botResolved && (isHovered || data.length <= 15) && (
                    <circle
                      cx={cx}
                      cy={getY(d.botResolved)}
                      r={isHovered ? 4 : 2.2}
                      fill="#2ECC71"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  )}
                  {visibleSeries.openOrEscalated && (isHovered || data.length <= 15) && (
                    <circle
                      cx={cx}
                      cy={getY(d.escalated + d.unanswered)}
                      r={isHovered ? 4 : 2.2}
                      fill="#E67E22"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  )}

                  <rect
                    x={Math.max(padLeft, cx - sliceWidth / 2)}
                    y={padTop}
                    width={sliceWidth}
                    height={plotHeight + padBottom}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                </g>
              );
            })}
          </svg>

          {/* Tooltip */}
          {hoveredPoint && hoveredIndex !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-md space-y-1 min-w-[185px]"
              style={{
                left:
                  hoveredIndex > data.length * 0.65
                    ? 'auto'
                    : `${Math.min(72, (hoveredIndex / Math.max(1, data.length - 1)) * 80 + 6)}%`,
                right:
                  hoveredIndex > data.length * 0.65
                    ? `${Math.min(72, ((data.length - 1 - hoveredIndex) / Math.max(1, data.length - 1)) * 80 + 6)}%`
                    : 'auto',
              }}
            >
              <div className="font-medium text-slate-200 border-b border-slate-700 pb-1 tabular-nums">
                {hoveredPoint.label} ({hoveredPoint.key})
              </div>
              <div className="flex items-center justify-between gap-4 tabular-nums">
                <span className="text-blue-300">Всего обращений:</span>
                <span className="font-mono-tabular font-semibold">{hoveredPoint.total}</span>
              </div>
              <div className="flex items-center justify-between gap-4 tabular-nums">
                <span className="text-emerald-300">Ответ найден ботом:</span>
                <span className="font-mono-tabular font-semibold">{hoveredPoint.botResolved}</span>
              </div>
              <div className="flex items-center justify-between gap-4 tabular-nums">
                <span className="text-orange-300">Админ / без ответа:</span>
                <span className="font-mono-tabular font-semibold">
                  {hoveredPoint.escalated + hoveredPoint.unanswered}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
