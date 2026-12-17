type Range = { index: number; start: number; end: number };

export function compositionRanges(values: (number | null)[]): Range[] {
  const total = values.reduce<number>((sum, value) => sum + Math.max(0, value ?? 0), 0);
  if (!total) return [];
  let start = 0;
  return values.flatMap((value, index) => {
    if (value === null || value <= 0) return [];
    const range = { index, start: start / total, end: (start + value) / total };
    start += value;
    return [range];
  });
}

export function signedSeriesRanges(values: (number | null)[]): Range[] {
  let positive = 0;
  let negative = 0;
  return values.flatMap((value, index) => {
    if (value === null) return [];
    const start = value >= 0 ? positive : negative;
    const end = start + value;
    if (value >= 0) positive = end;
    else negative = end;
    return [{ index, start, end }];
  });
}
