import type { CSSProperties } from 'react';
import type { BoundBlock, PrintLayout } from '@/shared/api/generated/types';
import { compositionRanges, signedSeriesRanges } from './chart-ranges';
import { formatReportNumericDisplay } from './numeric-display';

const colors = [
  '#385d91',
  '#147a69',
  '#974a23',
  '#673977',
  '#565418',
  '#9a335a',
  '#24596a',
  '#713e30',
];
const width = 530;
const height = 155;
const left = 44;
const top = 16;
type ChartLayout = NonNullable<PrintLayout['charts']>[string];
type ChartProps = {
  block: BoundBlock;
  palette?: string[];
  pointColors?: Record<string, string>;
  renderMode?: ChartLayout['render_mode'];
  yScale?: ChartLayout['y_scale'];
  pointRadius?: number;
};

function chartColor(palette: string[], index: number) {
  return palette[index % palette.length] ?? colors[index % colors.length];
}

type Point = BoundBlock['points'][number];
const numericValues = (point: Point) =>
  point.ys.map((value) => (value === null ? null : Number(value)));

function formatChartLabel(value: Point['x'], numericString = false): string {
  if (typeof value === 'number') return formatReportNumericDisplay(value);
  if (numericString && typeof value === 'string' && numericAxisValue(value) !== null) {
    return formatReportNumericDisplay(value);
  }
  return String(value ?? '');
}

function formatChartValue(value: string | null | undefined, missing = '미관측'): string {
  return value === null || value === undefined ? missing : formatReportNumericDisplay(value);
}

function numericAxisValue(value: Point['x']): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function ChartComposition({
  block,
  palette = colors,
  pointColors,
  fillPlot = false,
}: ChartProps & { fillPlot?: boolean }) {
  const ranges = compositionRanges(block.points.map((point) => numericValues(point)[0] ?? null));
  if (!ranges.length) return <p>표시할 양의 비율이 없습니다.</p>;
  return (
    <svg
      viewBox="0 0 600 64"
      width={fillPlot ? '100%' : undefined}
      preserveAspectRatio={fillPlot ? 'none' : undefined}
      role="img"
      aria-label={`${block.title} 구성 비율`}
    >
      <title>{block.title}</title>
      {ranges.map(({ index, start, end }) => (
        <rect
          key={block.points[index].id}
          x={left + width * start}
          y={fillPlot ? 0 : 12}
          width={width * (end - start)}
          height={fillPlot ? 64 : 28}
          fill={pointColors?.[block.points[index].id] ?? chartColor(palette, index)}
        >
          <title>
            {formatChartLabel(block.points[index].x)} {formatChartValue(block.points[index].ys[0])}
          </title>
        </rect>
      ))}
    </svg>
  );
}

function heatmapColor(value: number, palette: string[]): string | undefined {
  if (palette.length !== 3 || !palette.every((color) => /^#[0-9a-f]{6}$/i.test(color)))
    return undefined;
  const neutral = palette[1];
  const end = palette[value < 0 ? 2 : 0];
  const strength = Math.min(1, Math.abs(value));
  const channels = [1, 3, 5].map((offset) => {
    const start = Number.parseInt(neutral.slice(offset, offset + 2), 16);
    const finish = Number.parseInt(end.slice(offset, offset + 2), 16);
    return Math.round(start + (finish - start) * strength)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

function ChartHeatmap({ block, palette = colors }: ChartProps) {
  const cells = block.points.flatMap((point) =>
    numericValues(point).map((value, index) => ({
      key: `${point.id}:${index}`,
      column: String(point.x ?? ''),
      columnLabel: formatChartLabel(point.x),
      row: point.series ?? block.series_labels[index] ?? String(index + 1),
      value,
      displayValue: point.ys[index],
    })),
  );
  const columns = [...new Map(cells.map((cell) => [cell.column, cell.columnLabel]))];
  const rows = [...new Set(cells.map((cell) => cell.row))];
  const columnIndices = new Map(columns.map(([key], index) => [key, index]));
  const rowIndices = new Map(rows.map((name, index) => [name, index]));
  const magnitude = Math.max(0, ...cells.map(({ value }) => Math.abs(value ?? 0))) || 1;
  const gridTop = top + 14;
  const cellWidth = width / Math.max(columns.length, 1);
  const cellHeight = Math.min(24, height / Math.max(rows.length, 1));
  return (
    <svg viewBox="0 0 600 208" role="img" aria-label={`${block.title} 히트맵`}>
      <title>{block.title}</title>
      {columns.map(([key, label], index) => (
        <text
          key={key}
          x={left + (index + 0.5) * cellWidth}
          y={top + 4}
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
        >
          {label}
        </text>
      ))}
      {rows.map((name, index) => (
        <text
          key={name}
          x={left - 5}
          y={gridTop + (index + 0.65) * cellHeight}
          textAnchor="end"
          fontSize="10"
          fill="currentColor"
        >
          {name}
        </text>
      ))}
      {cells.map(({ key, column, columnLabel, row, value, displayValue }) => {
        const matchedColor = value === null ? undefined : heatmapColor(value, palette);
        return (
          <rect
            key={key}
            x={left + cellWidth * (columnIndices.get(column) ?? 0)}
            y={gridTop + cellHeight * (rowIndices.get(row) ?? 0)}
            width={cellWidth}
            height={cellHeight}
            fill={
              value === null ? '#e5e7eb' : (matchedColor ?? chartColor(palette, value < 0 ? 2 : 0))
            }
            opacity={value === null || matchedColor ? 1 : 0.1 + 0.9 * (Math.abs(value) / magnitude)}
            stroke="#ffffff"
          >
            <title>{`${columnLabel} · ${row} · ${formatChartValue(displayValue)}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

function chartDomain(values: number[]): { min: number; max: number } {
  return values.reduce(
    (domain, value) => ({
      min: Math.min(domain.min, value),
      max: Math.max(domain.max, value),
    }),
    { min: 0, max: 0 },
  );
}

function ChartAxes({ block, palette = colors, renderMode, yScale, pointRadius }: ChartProps) {
  const points = block.points.map(numericValues);
  const ranges = points.map(signedSeriesRanges);
  const lineChart = renderMode === 'line' || (!renderMode && block.chart_kind === 'line');
  const bubbleChart = !renderMode && block.chart_kind === 'bubble';
  const stacked = block.chart_kind === 'stacked_bar' && renderMode !== 'line';
  const domain = chartDomain(
    stacked
      ? ranges.flatMap((series) => series.map((point) => point.end))
      : points.flatMap((series) => series.filter((value) => value !== null)),
  );
  const min = yScale?.min ?? domain.min;
  const max = yScale?.max ?? domain.max;
  const xValues = block.points.map((point) => numericAxisValue(point.x));
  const regularStep = width / Math.max(points.length, 1);
  const useNumericX =
    block.chart_kind === 'bubble' &&
    renderMode !== 'bar' &&
    xValues.every((point) => point !== null);
  const xDomain = chartDomain(xValues.filter((value) => value !== null));
  const x = (index: number) => {
    const value = xValues[index];
    return useNumericX && value !== null && xDomain.max !== xDomain.min
      ? left + 8 + (width - 16) * ((value - xDomain.min) / (xDomain.max - xDomain.min))
      : left + regularStep * (index + 0.5);
  };
  const y = (value: number) => top + height - height * ((value - min) / (max - min || 1));
  const horizontalAxis = y(0);
  const labelStep = Math.ceil(points.length / 6) || 1;

  return (
    <svg
      viewBox="0 0 600 208"
      role="img"
      aria-label={`${block.title} ${block.x_label} ${block.y_label}`}
    >
      <title>{block.title}</title>
      <line
        x1={left}
        x2={left + width}
        y1={horizontalAxis}
        y2={horizontalAxis}
        stroke="currentColor"
      />
      <line x1={left} x2={left} y1={top} y2={top + height} stroke="currentColor" />
      {useNumericX && xDomain.min < xDomain.max && (
        <line
          x1={left + 8 + (width - 16) * (-xDomain.min / (xDomain.max - xDomain.min))}
          x2={left + 8 + (width - 16) * (-xDomain.min / (xDomain.max - xDomain.min))}
          y1={top}
          y2={top + height}
          stroke="currentColor"
          strokeDasharray="3 3"
        />
      )}
      <text x={left - 5} y={top + 5} textAnchor="end" fontSize="10" fill="currentColor">
        {formatReportNumericDisplay(max)}
      </text>
      <text x={left - 5} y={top + height} textAnchor="end" fontSize="10" fill="currentColor">
        {formatReportNumericDisplay(min)}
      </text>
      {block.points.map((point, index) => {
        const series = points[index];
        const position = x(index);
        const interval = series.slice(0, 2);
        const marker = series[2];
        if (
          !renderMode &&
          block.chart_kind === 'interval' &&
          interval.length === 2 &&
          interval[0] !== null &&
          interval[1] !== null
        ) {
          const [lower, upper] = interval;
          return (
            <g key={point.id}>
              <line
                x1={position}
                x2={position}
                y1={y(lower)}
                y2={y(upper)}
                stroke={chartColor(palette, 0)}
                strokeWidth="3"
              />
              <line
                x1={position - 5}
                x2={position + 5}
                y1={y(lower)}
                y2={y(lower)}
                stroke={chartColor(palette, 0)}
              />
              <line
                x1={position - 5}
                x2={position + 5}
                y1={y(upper)}
                y2={y(upper)}
                stroke={chartColor(palette, 0)}
              />
              {marker != null && (
                <circle cx={position} cy={y(marker)} r="3" fill={chartColor(palette, 1)} />
              )}
            </g>
          );
        }
        if (lineChart || bubbleChart) {
          return series.map((value, indexOfSeries) => {
            if (value === null) return null;
            const next = points[index + 1]?.[indexOfSeries];
            const fill = chartColor(palette, indexOfSeries);
            const radius = bubbleChart
              ? Math.max(3, Math.min(16, Math.sqrt(Math.abs(Number(point.size ?? 0)))))
              : (pointRadius ?? 3);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: series 순서는 고정 양식의 의미를 따른다.
              <g key={`${point.id}:${indexOfSeries}`}>
                {lineChart && next != null && (
                  <line x1={position} y1={y(value)} x2={x(index + 1)} y2={y(next)} stroke={fill} />
                )}
                <circle cx={position} cy={y(value)} r={radius} fill={fill}>
                  {bubbleChart && (
                    <title>{`${point.series ?? ''} · x ${formatChartLabel(point.x, useNumericX)} · y ${formatChartValue(point.ys[indexOfSeries])} · 크기 ${formatChartValue(point.size)}`}</title>
                  )}
                </circle>
              </g>
            );
          });
        }
        if (!renderMode && block.chart_kind === 'interval') return null;
        const bars = stacked
          ? ranges[index]
          : series.flatMap((value, index) =>
              value === null ? [] : [{ index, start: 0, end: value }],
            );
        const barWidth = Math.min(
          28,
          (regularStep * 0.8) / (stacked ? 1 : Math.max(series.length, 1)),
        );
        return bars.map((bar) => (
          <rect
            key={`${point.id}:${bar.index}`}
            x={position + barWidth * (stacked ? -0.5 : bar.index - series.length / 2)}
            y={Math.min(y(bar.start), y(bar.end))}
            width={barWidth}
            height={Math.max(1, Math.abs(y(bar.start) - y(bar.end)))}
            fill={chartColor(palette, bar.index)}
          />
        ));
      })}
      {!useNumericX &&
        block.points
          .filter((_, index) => index % labelStep === 0)
          .map((point, index) => (
            <text
              key={point.id}
              x={x(index * labelStep)}
              y={top + height + 15}
              textAnchor="middle"
              fill="currentColor"
              fontSize="10"
            >
              {formatChartLabel(point.x).slice(0, 16)}
            </text>
          ))}
      <text x={left + width / 2} y={202} textAnchor="middle" fill="currentColor" fontSize="11">
        {block.x_label}
      </text>
    </svg>
  );
}

function ChartInlineBars({ block, palette = colors }: ChartProps) {
  const bands = block.points.map((point) => signedSeriesRanges(numericValues(point)));
  const { min, max } = chartDomain(bands.flatMap((band) => band.map(({ end }) => end)));
  const bandWidth = 180;
  const x = (amount: number) => (bandWidth * (amount - min)) / (max - min || 1);
  return (
    <table className="flow-inline-bars" aria-label={block.title}>
      <tbody>
        {block.points.map((point, index) => (
          <tr key={point.id}>
            <th scope="row">
              {formatChartLabel(point.x)}
              {point.series && <small>{point.series}</small>}
            </th>
            <td className="flow-inline-track">
              <svg viewBox={`0 0 ${bandWidth} 12`} aria-hidden="true">
                <rect width={bandWidth} height="12" fill="#edf2f6" rx="2" />
                {bands[index].map(({ index, start, end }) => (
                  <rect
                    key={index}
                    x={Math.min(x(start), x(end))}
                    width={Math.abs(x(end) - x(start))}
                    height="12"
                    fill={chartColor(palette, index)}
                  />
                ))}
              </svg>
            </td>
            <td className="flow-inline-amount">
              {point.ys.map((value, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: values use the template's fixed series order.
                <span key={index}>
                  {point.ys.length > 1 && `${block.series_labels[index]} `}
                  {formatChartValue(value)}
                </span>
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ChartWaterfall({ block, palette = colors }: ChartProps) {
  const steps = block.points.map(numericValues);
  const { min, max } = chartDomain(steps.flatMap(([start, end]) => [start ?? 0, end ?? 0]));
  const slot = width / steps.length;
  const bar = Math.min(64, slot * 0.65);
  const x = (index: number) => left + slot * (index + 0.5);
  const y = (amount: number) => top + height - (height * (amount - min)) / (max - min || 1);
  return (
    <svg viewBox="0 0 600 208" role="img" aria-label={block.title}>
      <line x1={left} x2={left + width} y1={y(0)} y2={y(0)} stroke="currentColor" />
      {block.points.map((point, index) => {
        const [start, end, amount] = steps[index];
        if (start == null || end == null || amount == null) return null;
        const highest = Math.min(y(start), y(end));
        const total = index === 0 || index === steps.length - 1;
        const label = formatChartLabel(point.x);
        const displayStart = formatChartValue(point.ys[0]);
        const displayEnd = formatChartValue(point.ys[1]);
        const displayAmount = formatChartValue(point.ys[2]);
        return (
          <g key={point.id}>
            <title>{`${label} · ${displayStart} → ${displayEnd} · ${displayAmount}`}</title>
            {steps[index + 1]?.[0] != null && (
              <line
                x1={x(index) + bar / 2}
                x2={x(index + 1) - bar / 2}
                y1={y(end)}
                y2={y(end)}
                stroke="currentColor"
                strokeDasharray="3 3"
              />
            )}
            <rect
              x={x(index) - bar / 2}
              y={highest}
              width={bar}
              height={Math.abs(y(start) - y(end))}
              fill={chartColor(palette, total ? 0 : end < start ? 1 : 2)}
            />
            <text x={x(index)} y={highest - 4} textAnchor="middle" fontSize="10">
              {displayAmount}
            </text>
            <text x={x(index)} y={top + height + 16} textAnchor="middle" fontSize="10">
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function BoundChart({ block, layout }: { block: BoundBlock; layout?: ChartLayout }) {
  const palette = layout?.palette?.length ? layout.palette : colors;
  const sharedSvg = block.chart_svg?.trim() ? block.chart_svg : undefined;
  const chartName =
    [
      block.title,
      layout?.inner_title,
      layout?.subtitle,
      block.x_label && `가로축 ${block.x_label}`,
      block.y_label && `세로축 ${block.y_label}`,
    ]
      .filter(Boolean)
      .join(', ') || '보고서 그래프';
  const pointRadius =
    layout?.point_radius_pt === undefined
      ? undefined
      : Number(((layout.point_radius_pt * 4) / 3).toFixed(2));
  const style = layout?.height_pt
    ? ({ '--flow-chart-height': `${layout.height_pt}pt` } as CSSProperties)
    : undefined;
  const hasValues = block.points.some((point) => point.ys.some((value) => value !== null));
  const hasMissingMarkers =
    layout?.missing_value_marker === 'cross' &&
    block.points.some((point) => point.ys.some((value) => value === null));
  const hasHeatmapAxes =
    !layout?.render_mode && block.chart_kind === 'heatmap' && block.points.length > 0;
  if (!hasValues && !hasMissingMarkers && (!hasHeatmapAxes || block.empty_policy === 'hide'))
    return block.empty_policy === 'hide' ? null : <p>표시할 값이 없습니다.</p>;

  // The server SVG is also used for the PDF. Do not substitute a different chart
  // when the local fallback cannot preserve its axes, units or orientation.
  const renderMode: string | undefined = layout?.render_mode;
  const requiresSharedSvg =
    Boolean(layout?.show_value_labels) ||
    Boolean(layout?.value_label_series?.length) ||
    block.points.some((point) => point.label !== undefined) ||
    block.points.some((point) => point.observation_state !== undefined) ||
    block.points.some((point) => point.observation_note !== undefined) ||
    Boolean(layout?.x_reference_lines?.length) ||
    layout?.x_tick_position !== undefined ||
    Boolean(layout?.point_label_heading) ||
    layout?.x_date_presentation !== undefined ||
    layout?.x_tick_calendar_days !== undefined ||
    layout?.x_tick_calendar_months !== undefined ||
    layout?.show_x_label !== undefined ||
    Boolean(layout?.heatmap_scale) ||
    Boolean(layout?.partial_observation_style) ||
    Boolean(layout?.segment_label_mode) ||
    layout?.value_fixed_decimals !== undefined ||
    layout?.count_fixed_decimals !== undefined ||
    Boolean(layout?.show_reference_value) ||
    Boolean(layout?.legend_value_order) ||
    Boolean(layout?.legend_detail) ||
    Boolean(layout?.legend_position) ||
    Boolean(layout?.y_bands?.length) ||
    Boolean(layout?.point_bands?.length) ||
    layout?.missing_value_marker === 'cross' ||
    Boolean(layout?.axis_contract) ||
    block.chart_kind === 'bubble' ||
    renderMode === 'horizontal_interval' ||
    renderMode === 'horizontal_bar' ||
    renderMode === 'magnitude_track' ||
    (renderMode === 'composition_bar' && Boolean(layout?.value_suffix));
  if (!sharedSvg && requiresSharedSvg) {
    return (
      <p role="status">이 그래프를 표시할 수 없습니다. 보고서를 다시 불러와 주시기 바랍니다.</p>
    );
  }

  return (
    <figure
      className="flow-chart"
      style={style}
      data-show-legend={layout?.show_legend}
      data-y-label-position={layout?.y_label_position}
      data-chart-renderer={sharedSvg ? 'shared-svg' : undefined}
      data-title-suppressed={layout?.suppress_title || undefined}
      aria-label={sharedSvg ? chartName : `${block.title || '보고서'} 그래프`}
    >
      {!sharedSvg && block.y_label && layout?.y_label_position === 'top-left' && (
        <figcaption data-position="top-left">{block.y_label}</figcaption>
      )}
      {sharedSvg ? (
        <>
          {/* biome-ignore lint/performance/noImgElement: self-contained server SVG data images preserve the PDF aspect ratio without client geometry. */}
          <img
            className="flow-chart-shared-svg"
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sharedSvg)}`}
            alt={chartName}
          />
        </>
      ) : layout?.render_mode === 'composition_bar' ? (
        <ChartComposition
          block={block}
          palette={palette}
          pointColors={layout.point_colors}
          fillPlot
        />
      ) : layout?.render_mode === 'line' || layout?.render_mode === 'bar' ? (
        <ChartAxes
          block={block}
          palette={palette}
          renderMode={layout.render_mode}
          yScale={layout.y_scale}
          pointRadius={pointRadius}
        />
      ) : block.chart_kind === 'composition' ? (
        <ChartComposition block={block} palette={palette} pointColors={layout?.point_colors} />
      ) : block.chart_kind === 'heatmap' ? (
        <ChartHeatmap block={block} palette={palette} />
      ) : block.chart_kind === 'inline_bars' ? (
        <ChartInlineBars block={block} palette={palette} />
      ) : block.chart_kind === 'waterfall' ? (
        <ChartWaterfall block={block} palette={palette} />
      ) : (
        <ChartAxes
          block={block}
          palette={palette}
          yScale={layout?.y_scale}
          pointRadius={pointRadius}
        />
      )}
      {!sharedSvg && block.y_label && layout?.y_label_position !== 'top-left' && (
        <figcaption>{block.y_label}</figcaption>
      )}
      <details>
        <summary>그래프 수치 확인</summary>
        <ul>
          {block.points.flatMap((point) =>
            point.ys.map((value, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: series 순서는 고정 양식의 의미를 따른다.
              <li key={`${point.id}:${index}`}>
                {formatChartLabel(point.x)} · {point.series ?? block.series_labels[index]} ·{' '}
                {formatChartValue(value, '값 없음')}
              </li>
            )),
          )}
        </ul>
      </details>
    </figure>
  );
}
