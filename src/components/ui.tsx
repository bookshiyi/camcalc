import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Status } from '../lib/types';

export type IconName =
  | 'aperture'
  | 'reset'
  | 'check'
  | 'alert'
  | 'x'
  | 'camera'
  | 'barcode'
  | 'chip'
  | 'ruler'
  | 'sliders'
  | 'info'
  | 'target'
  | 'chevron'
  | 'spark'
  | 'gauge';

const ICON_PATHS: Record<IconName, ReactNode> = {
  aperture: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5l4.2 7.3M20.2 14.1H12M15.7 20.4L11.5 13M5.8 18.4l4.2-7.3M3.8 9.9H12M8.3 3.6l4.2 7.3" />
    </>
  ),
  reset: (
    <>
      <path d="M4.5 8.5V4.5h4" />
      <path d="M4.8 4.9a8.5 8.5 0 1 1-1.2 7.3" />
    </>
  ),
  check: <path d="M20 6.5L9 17.5l-5-5" />,
  alert: (
    <>
      <path d="M10.3 3.9L2.5 17.4a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4.5M12 17.2v.1" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6L6 18" />,
  camera: (
    <>
      <path d="M3.5 8.5h3l1.6-2.2h7.8l1.6 2.2h3v10.2h-17z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </>
  ),
  barcode: (
    <>
      <path d="M4 6v12M7.5 6v12M10 6v9M13 6v12M16 6v9M20 6v12" />
    </>
  ),
  chip: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2.8v3.2M15 2.8v3.2M9 18v3.2M15 18v3.2M2.8 9H6M2.8 15H6M18 9h3.2M18 15h3.2" />
    </>
  ),
  ruler: (
    <>
      <path d="M4 14.5L14.5 4l5.5 5.5L9.5 20z" />
      <path d="M7.5 11l2 2M10.5 8l2 2M13.5 5l2 2" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h6M14 7h6M4 17h10M18 17h2M4 12h2M10 12h10" />
      <circle cx="12" cy="7" r="2" />
      <circle cx="16" cy="17" r="2" />
      <circle cx="8" cy="12" r="2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.2M12 7.8v.1" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  chevron: <path d="M6 9l6 6 6-6" />,
  spark: (
    <>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </>
  ),
  gauge: (
    <>
      <path d="M4 17a8 8 0 1 1 16 0" />
      <path d="M12 17l4.2-5.4" />
      <circle cx="12" cy="17" r="1.2" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

export function StatusIcon({
  status,
  size = 16,
}: {
  status: Status;
  size?: number;
}) {
  const name: IconName =
    status === 'pass' ? 'check' : status === 'warn' ? 'alert' : 'x';
  return <Icon name={name} size={size} />;
}

export function Section({
  icon,
  title,
  aside,
  children,
}: {
  icon: IconName;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <header className="section-head">
        <span className="section-icon">
          <Icon name={icon} size={16} />
        </span>
        <h3>{title}</h3>
        {aside ? <div className="section-aside">{aside}</div> : null}
      </header>
      <div className="section-body">{children}</div>
    </section>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
  slider?: boolean;
  sliderMin?: number;
  sliderMax?: number;
  sliderStep?: number;
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  hint,
  slider = false,
  sliderMin,
  sliderMax,
  sliderStep,
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(() => formatDraft(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(formatDraft(value));
  }, [value]);

  const commit = (raw: string) => {
    setDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <div className={`field ${slider ? 'field--slider' : ''}`}>
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {hint ? <span className="field-hint">{hint}</span> : null}
      </div>
      <div className="input-wrap">
        <input
          id={id}
          className="input"
          type="number"
          inputMode="decimal"
          value={draft}
          min={min}
          max={max}
          step={step}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            setDraft(formatDraft(value));
          }}
          onChange={(event) => commit(event.target.value)}
          onWheel={(event) => event.currentTarget.blur()}
        />
        {unit ? <span className="input-unit">{unit}</span> : null}
      </div>
      {slider ? (
        <input
          className="range"
          type="range"
          aria-label={`${label}滑块`}
          min={sliderMin ?? min ?? 0}
          max={sliderMax ?? max ?? 100}
          step={sliderStep ?? step}
          value={Number.isFinite(value) ? value : (min ?? 0)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      ) : null}
    </div>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  hint?: string;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  hint,
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className="field field--select">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
      </div>
      <div className="select-wrap">
        <select
          id={id}
          className="select"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron" size={15} className="select-chevron" />
      </div>
      {hint ? <p className="field-note">{hint}</p> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="field">
      <div className="field-head">
        <span className="field-label">{label}</span>
      </div>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={value === option.value ? 'is-active' : ''}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Metric({
  label,
  value,
  unit,
  note,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  unit: string;
  note: string;
  tone?: Status | 'neutral';
}) {
  return (
    <div className="metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">
        <strong>{value}</strong>
        <span>{unit}</span>
      </div>
      <div className={`metric-note tone-${tone}`}>{note}</div>
    </div>
  );
}

function formatDraft(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(value);
}
