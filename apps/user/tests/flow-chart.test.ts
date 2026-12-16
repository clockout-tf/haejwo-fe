import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { BoundChart } from '@/features/report/BoundChart';
import { compositionRanges, signedSeriesRanges } from '@/features/report/chart-ranges';
import type { BoundBlock, PrintLayout } from '@/shared/api/generated/types';

const chartBlock: BoundBlock = {
  id: 'chart',
  kind: 'chart',
  visibility_group: 'overview',
  title: '차트',
  text: '',
  editable: false,
  style: {},
  columns: [],
  row_ids: [],
  cells: [],
  points: [{ id: 'point', x: 'A', ys: ['1'], size: null, series: 'series' }],
  children: [],
  asset_key: null,
  evidence_ids: [],
  edit_target: null,
  level: null,
  chart_kind: 'heatmap',
  x_label: '',
  y_label: '',
  series_labels: ['series'],
  repeat_header: false,
  required_display: true,
  asset_width_pct: null,
  empty_policy: 'empty_message',
  chart_svg: '',
};

test('구성 비율은 양의 실제 값만 합산하고 같은 길이의 범위로 연결한다', () => {
  expect(compositionRanges([25, 75, 0, null])).toEqual([
    { index: 0, start: 0, end: 0.25 },
    { index: 1, start: 0.25, end: 1 },
  ]);
  expect(compositionRanges([0, null])).toEqual([]);
});

test('누적 막대의 양수와 음수 범위는 각각 0에서 시작한다', () => {
  expect(signedSeriesRanges([3, -2, 4, -1, null])).toEqual([
    { index: 0, start: 0, end: 3 },
    { index: 1, start: 0, end: -2 },
    { index: 2, start: 3, end: 7 },
    { index: 3, start: -2, end: -3 },
  ]);
});

test('서버 SVG가 필요한 heatmap scale과 composition label 모드는 로컬 대체 렌더링하지 않는다', () => {
  const layouts: Array<NonNullable<PrintLayout['charts']>[string]> = [
    { heatmap_scale: { min: 0, max: 1 } },
    {
      render_mode: 'composition_bar',
      segment_label_mode: 'category_count_share',
    },
    { x_reference_lines: [{ value: 0, label: '기준' }] },
    { x_tick_position: 'top' },
    { point_label_heading: '관측값' },
    { x_date_presentation: 'day_of_month', x_tick_calendar_days: 5 },
    { x_date_presentation: 'year_month_short', x_tick_calendar_months: 3 },
    { show_x_label: false },
  ];

  for (const layout of layouts) {
    const markup = renderToStaticMarkup(createElement(BoundChart, { block: chartBlock, layout }));
    expect(markup).toContain('role="status"');
    expect(markup).not.toContain('<svg');
  }

  const labeledBlock: BoundBlock = {
    ...chartBlock,
    chart_kind: 'line',
    points: [
      {
        id: 'point-labeled',
        x: 'A',
        ys: ['1'],
        size: null,
        series: 'series',
        label: '원본 라벨',
      },
    ],
  };
  const withoutSvg = renderToStaticMarkup(createElement(BoundChart, { block: labeledBlock }));
  expect(withoutSvg).toContain('role="status"');
  expect(withoutSvg).not.toContain('<svg');

  const withSvg = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...labeledBlock, chart_svg: '<svg></svg>' },
    }),
  );
  expect(withSvg).toContain('data-chart-renderer="shared-svg"');
});
