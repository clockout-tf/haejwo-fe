const minimumReadableColumnWidthRem = 7;

export function measureTableColumns(weights: number[]): {
  percentages: number[];
  minimumWidthRem: number;
} {
  if (weights.length === 0) return { percentages: [], minimumWidthRem: 0 };
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const percentages = weights.map((weight) => (weight / total) * 100);
  const narrowest = Math.min(...percentages);
  return {
    percentages,
    minimumWidthRem: (minimumReadableColumnWidthRem * 100) / narrowest,
  };
}
