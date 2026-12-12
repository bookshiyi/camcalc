export function fmt(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

export function fmtFixed(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Adaptive millimetre precision: 0.42 mm, 12.7 mm, 126 mm. */
export function fmtMm(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 1) return fmt(value, 3);
  if (abs < 10) return fmt(value, 2);
  if (abs < 1000) return fmt(value, 1);
  return fmt(value, 0);
}

/** FOV / target dimensions: keep one decimal for values above 10 mm. */
export function fmtDimension(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs < 1) return fmt(value, 3);
  if (abs < 10) return fmt(value, 2);
  return fmtFixed(value, 1);
}

/** Spatial resolution in mm/px needs more digits than ordinary lengths. */
export function fmtResolution(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs < 0.001) return fmtFixed(value, 5);
  if (abs < 0.01) return fmtFixed(value, 4);
  if (abs < 0.1) return fmtFixed(value, 3);
  return fmtFixed(value, 2);
}

export function fmtDof(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs < 10) return fmt(value, 2);
  if (abs < 100) return fmt(value, 1);
  return fmt(value, 0);
}

export function fmtStorage(value: number): string {
  return fmt(value, 1);
}

export function fmtPct(value: number, digits = 0): string {
  return `${fmt(value, digits)}%`;
}

export function fmtRange(min: number, max: number, digits = 1): string {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return '—';
  return `${fmt(min, digits)}–${fmt(max, digits)}`;
}

export function fmtDraft(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(value);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
