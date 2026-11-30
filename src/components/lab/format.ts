import type { LabMetricKey } from '@/engine/levels';

/** Formats an engine metric in its student-facing unit. */
export function formatMetricValue(
  metric: LabMetricKey,
  value: number | boolean
): string {
  if (typeof value === 'boolean') return value ? 'separated' : 'attached';

  switch (metric) {
    case 'liftN':
    case 'requiredLiftN':
    case 'dragN':
      return `${(value / 1000).toFixed(1)} kN`;
    case 'alphaDeg':
    case 'flapDeg':
    case 'stallMarginDeg':
      return `${value.toFixed(1)}°`;
    case 'speedMps':
      return `${value.toFixed(0)} m/s`;
    case 'altitudeM':
      return `${Math.round(value).toLocaleString('en-US')} m`;
    case 'cl':
      return value.toFixed(3);
    case 'cd':
      return value.toFixed(4);
    case 'liftToDrag':
      return value.toFixed(1);
    case 'staticMarginPct':
      return `${value >= 0 ? '+' : ''}${value.toFixed(1)}% c`;
    case 'densityRatio':
      return value.toFixed(2);
    case 'wingLoadingNm2':
      return `${Math.round(value)} N/m²`;
    case 'neutralPointFraction':
    case 'cgFraction':
      return `${(value * 100).toFixed(1)}% c`;
    default:
      return value.toFixed(2);
  }
}

export function comparatorGlyph(comparator: 'min' | 'max' | 'eq'): string {
  if (comparator === 'min') return '≥';
  if (comparator === 'max') return '≤';
  return '=';
}
