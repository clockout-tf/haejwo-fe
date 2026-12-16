const numericCorePattern = /^(\s*)([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(\s*)$/;

const numericUnitSuffixes = [
  '%p',
  '％p',
  '건/일',
  '명/일',
  '원/건',
  '백만원',
  '만원',
  '천원',
  '억원',
  '조원',
  '%',
  '％',
  '개월',
  '시간',
  '분',
  '초',
  'GB',
  'MB',
  'TB',
  'ms',
  '원',
  '명',
  '건',
  '개',
  '회',
  '점',
  '일',
  '주',
  '월',
  '년',
  's',
];

type NumericCore = {
  leadingSpace: string;
  sign: string;
  integer: string;
  fraction: string;
  trailingSpace: string;
};

function parseNumericCore(value: string): NumericCore | null {
  const match = numericCorePattern.exec(value);
  if (!match) return null;
  return {
    leadingSpace: match[1],
    sign: match[2],
    integer: match[3],
    fraction: match[4] ?? '',
    trailingSpace: match[5],
  };
}

function groupThousands(value: string): string {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function expandScientificNotation(value: number): string {
  const text = String(value);
  const [coefficient, exponentText] = text.toLowerCase().split('e');
  if (exponentText === undefined) return text;

  const exponent = Number(exponentText);
  const sign = coefficient.startsWith('-') ? '-' : '';
  const unsigned = coefficient.replace(/^[+-]/, '');
  const [integer, fraction = ''] = unsigned.split('.');
  const digits = `${integer}${fraction}`;
  const decimalPosition = integer.length + exponent;

  if (decimalPosition <= 0) return `${sign}0.${'0'.repeat(-decimalPosition)}${digits}`;
  if (decimalPosition >= digits.length) {
    return `${sign}${digits}${'0'.repeat(decimalPosition - digits.length)}`;
  }
  return `${sign}${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
}

function roundedCore(
  core: NumericCore,
  displayDecimals: number | undefined,
  thousandsSeparator: boolean,
): string {
  const precision = displayDecimals !== undefined && displayDecimals <= 0 ? 0 : 1;
  const digits = BigInt(core.integer.replaceAll(',', ''));
  const fraction = core.fraction;
  const grouped = thousandsSeparator || core.integer.includes(',');
  let integer: bigint;
  let decimal = '';

  if (precision === 0) {
    integer = digits + ((fraction[0] ?? '0') >= '5' ? 1n : 0n);
  } else {
    let tenths = digits * 10n + BigInt(fraction[0] ?? '0');
    if ((fraction[1] ?? '0') >= '5') tenths += 1n;
    integer = tenths / 10n;
    const fractionalDigit = tenths % 10n;
    if (fractionalDigit !== 0n) decimal = `.${fractionalDigit}`;
  }

  const absolute = grouped ? groupThousands(String(integer)) : String(integer);
  const sign = integer === 0n ? '' : core.sign;
  return `${core.leadingSpace}${sign}${absolute}${decimal}${core.trailingSpace}`;
}

function formatWithUnitSuffix(
  value: string,
  displayDecimals: number | undefined,
  thousandsSeparator: boolean,
): string | null {
  for (const unit of numericUnitSuffixes) {
    if (!value.endsWith(unit)) continue;
    const prefix = value.slice(0, -unit.length);
    const spaces = prefix.match(/\s*$/)?.[0] ?? '';
    const core = parseNumericCore(prefix.slice(0, prefix.length - spaces.length));
    if (!core) continue;
    return `${roundedCore(core, displayDecimals, thousandsSeparator)}${spaces}${unit}`;
  }
  return null;
}

export function formatReportNumericDisplay(
  value: string | number | null | undefined,
  displayDecimals?: number,
  thousandsSeparator = false,
): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'number' ? expandScientificNotation(value) : value;
  const core = parseNumericCore(text);
  if (core) return roundedCore(core, displayDecimals, thousandsSeparator);
  return formatWithUnitSuffix(text, displayDecimals, thousandsSeparator) ?? text;
}
