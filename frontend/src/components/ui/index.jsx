import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import clsx from 'clsx';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2, Search, X } from 'lucide-react';
import { closeConfirm } from '../../features/ui/uiSlice.js';

/* --------------------------------- Button --------------------------------- */
export function Button({ variant = 'primary', size, className, loading, children, icon: Icon, ...props }) {
  const variantClass = {
    primary: 'btn-primary', gold: 'btn-gold', outline: 'btn-outline', ghost: 'btn-ghost', danger: 'btn-danger',
  }[variant] || 'btn-primary';
  return (
    <button
      type="button"
      className={clsx(variantClass, size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', className)}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

/* ---------------------------------- Field --------------------------------- */
export function Field({ label, htmlFor, required, error, hint, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="label">
          {label} {required && <span className="text-maroon-600">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="label-hint">{hint}</p>}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

export function Input({ label, error, hint, className, wrapperClassName, required, ...props }) {
  const id = props.id || props.name;
  return (
    <Field label={label} htmlFor={id} required={required} error={error} hint={hint} className={wrapperClassName}>
      <input id={id} className={clsx('input', error && 'input-error', className)} {...props} />
    </Field>
  );
}

export function Textarea({ label, error, hint, className, wrapperClassName, required, rows = 4, ...props }) {
  const id = props.id || props.name;
  return (
    <Field label={label} htmlFor={id} required={required} error={error} hint={hint} className={wrapperClassName}>
      <textarea id={id} rows={rows} className={clsx('input', error && 'input-error', className)} {...props} />
    </Field>
  );
}

export function Select({ label, error, hint, className, wrapperClassName, required, options = [], placeholder, children, ...props }) {
  const id = props.id || props.name;
  return (
    <Field label={label} htmlFor={id} required={required} error={error} hint={hint} className={wrapperClassName}>
      <select id={id} className={clsx('input appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9', error && 'input-error', className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%235B5049' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")" }}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value ?? opt} value={opt.value ?? opt}>{opt.label ?? opt}</option>
        ))}
        {children}
      </select>
    </Field>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx('relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition', checked ? 'bg-maroon-700' : 'bg-line')}
      >
        <span className={clsx('inline-block h-4 w-4 transform rounded-full bg-white shadow transition', checked ? 'translate-x-6' : 'translate-x-1')} />
      </button>
      {(label || description) && (
        <span>
          {label && <span className="block text-sm font-semibold text-ink">{label}</span>}
          {description && <span className="block text-xs text-ink-muted">{description}</span>}
        </span>
      )}
    </label>
  );
}

/* ---------------------------------- Misc ---------------------------------- */
export function Badge({ children, className }) {
  return <span className={clsx('badge', className || 'bg-cream-200 text-ink-light')}>{children}</span>;
}

export function Spinner({ className = 'h-6 w-6', label }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-light" role="status">
      <Loader2 className={clsx(className, 'animate-spin text-maroon-700')} />
      {label && <span>{label}</span>}
    </span>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="h-8 w-8" label="Loading…" />
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', description, icon: Icon = Inbox, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-cream-200 text-maroon-700">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-light">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Unable to load data.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center" role="alert">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-ink">{message}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Avatar({ name = '', src, size = 'md', className }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' };
  const label = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  if (src) return <img src={src} alt={name} className={clsx('rounded-full object-cover', sizes[size], className)} />;
  return (
    <span className={clsx('inline-flex shrink-0 items-center justify-center rounded-full bg-maroon-700 font-semibold text-cream-100', sizes[size], className)}>
      {label}
    </span>
  );
}

/* ---------------------------------- Modal --------------------------------- */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={clsx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-xl', widths[size])}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink-light">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="btn-icon -mr-1 -mt-1" aria-label="Close dialog">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-cream-50 px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialogHost() {
  const dispatch = useDispatch();
  const confirm = useSelector((state) => state.ui.confirm);
  if (!confirm) return null;
  const close = () => dispatch(closeConfirm());
  const handleConfirm = async () => {
    const fn = confirm.onConfirm;
    close();
    if (fn) await fn();
  };
  return (
    <Modal
      open
      onClose={close}
      title={confirm.title || 'Are you sure?'}
      size="sm"
      footer={(
        <>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button variant={confirm.tone === 'danger' ? 'danger' : 'primary'} onClick={handleConfirm}>
            {confirm.confirmLabel || 'Confirm'}
          </Button>
        </>
      )}
    >
      <p className="text-sm leading-relaxed text-ink-light">{confirm.message}</p>
    </Modal>
  );
}

/* -------------------------------- Pagination ------------------------------- */
export function Pagination({ meta, onPageChange }) {
  if (!meta || meta.total === 0) return null;
  const { page, limit, total, totalPages } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
      <p className="text-xs text-ink-light">
        Showing <span className="font-semibold text-ink">{from}–{to}</span> of <span className="font-semibold text-ink">{total}</span> records
      </p>
      <div className="flex items-center gap-1">
        <button type="button" className="btn-icon disabled:opacity-40" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {start > 1 && <span className="px-1 text-xs text-ink-muted">…</span>}
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={clsx('h-8 min-w-8 rounded-md px-2 text-xs font-semibold transition', p === page ? 'bg-maroon-700 text-white' : 'text-ink-light hover:bg-maroon-50')}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </button>
        ))}
        {end < totalPages && <span className="px-1 text-xs text-ink-muted">…</span>}
        <button type="button" className="btn-icon disabled:opacity-40" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className }) {
  return (
    <div className={clsx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-9"
        aria-label={placeholder}
      />
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'maroon', hint, loading }) {
  const tones = {
    maroon: 'bg-maroon-50 text-maroon-700',
    gold: 'bg-gold-50 text-gold-700',
    green: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-sky-50 text-sky-700',
    violet: 'bg-violet-50 text-violet-700',
    slate: 'bg-slate-100 text-slate-600',
  };
  return (
    <div className="card flex items-start justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{label}</p>
        <p className="mt-2 font-display text-3xl font-bold leading-none text-ink">
          {loading ? <span className="inline-block h-7 w-16 animate-pulse rounded bg-cream-200" /> : value}
        </p>
        {hint && <p className="mt-2 text-xs text-ink-light">{hint}</p>}
      </div>
      {Icon && (
        <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', tones[tone])}>
          <Icon className="h-5 w-5" />
        </span>
      )}
    </div>
  );
}

export function SectionTitle({ eyebrow, title, description, action, className }) {
  return (
    <div className={clsx('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 text-sm leading-relaxed text-ink-light">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-line" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={active === tab.value}
          onClick={() => onChange(tab.value)}
          className={clsx(
            'relative px-3.5 py-2.5 text-sm font-semibold transition',
            active === tab.value ? 'text-maroon-800' : 'text-ink-muted hover:text-ink'
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className="ml-1.5 rounded-full bg-cream-200 px-1.5 py-0.5 text-[10px] font-bold text-ink-light">{tab.count}</span>}
          {active === tab.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-maroon-700" />}
        </button>
      ))}
    </div>
  );
}
