import { useEffect, type ReactNode } from 'react';
import type { Child, RecordType } from '../types';

const P: Record<string, ReactNode> = {
  sleep: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  meal: (
    <>
      <path d="M4 11h16a8 8 0 0 1-16 0z" />
      <path d="M12 3v5" />
    </>
  ),
  diaper: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />,
  symptom: <path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z" />,
  med: (
    <>
      <rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-45 12 12)" />
      <path d="M9.5 9.5l5 5" />
    </>
  ),
  mood: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  moment: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  home: <path d="M4 11l8-7 8 7v9H4z" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  chart: <path d="M4 20V4M4 20h16M7 15l4-4 3 3 5-6" />,
  dev: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  sync: <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16h.01" />
    </>
  ),
  cal: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  clip: <path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7" />,
};

export function Icon({ name, lg }: { name: string; lg?: boolean }) {
  return (
    <svg className={lg ? 'ic lg' : 'ic'} viewBox="0 0 24 24" aria-hidden="true">
      {P[name]}
    </svg>
  );
}

export const typeIcon = (t: RecordType) => t;

export function ChildChip({ child }: { child?: Child }) {
  if (!child) return null;
  return (
    <span className={`chip ${child.color}`}>
      <span className={`mk ${child.color}`} />
      {child.name}
    </span>
  );
}

export function ChildChips({ ids, kids }: { ids: string[]; kids: Child[] }) {
  if (kids.length > 1 && kids.every((k) => ids.includes(k.id))) return <span className="chip">둘 다</span>;
  return (
    <>
      {ids.map((id) => (
        <ChildChip key={id} child={kids.find((k) => k.id === id)} />
      ))}
    </>
  );
}

export function Seg<T extends string>({
  options,
  value,
  onChange,
  label,
  small,
  className,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  className?: (v: T) => string;
}) {
  return (
    <div className={small ? 'seg s3' : 'seg'} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          className={className?.(o.value)}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" />
        <div className="row between">
          <h2 style={{ fontSize: 18 }}>{title}</h2>
          <button type="button" className="btn sm" onClick={onClose}>
            닫기
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Top({ title, sub, right, onBack }: { title: string; sub?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <header className="top">
      <div className="row" style={{ minWidth: 0 }}>
        {onBack && (
          <button type="button" className="iconbtn" aria-label="뒤로" onClick={onBack}>
            <Icon name="left" />
          </button>
        )}
        <div className="col" style={{ gap: 0, minWidth: 0 }}>
          {sub && <span className="sm muted">{sub}</span>}
          <h1>{title}</h1>
        </div>
      </div>
      <div className="row">{right}</div>
    </header>
  );
}

export function Disclaimer({ children }: { children: ReactNode }) {
  return (
    <div className="note">
      <Icon name="info" />
      <span>{children}</span>
    </div>
  );
}
