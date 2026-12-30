import {
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, ListChecks, Moon, Sun, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  EASE_OUT_EXPO,
  EASE_STANDARD,
  SPRING_POPOVER,
  SPRING_SLIDE,
  SPRING_TACTILE,
} from '@/lib/motion';

/* -------------------------------------------------------------------------- */
/*  Core UI Primitives                                                        */
/* -------------------------------------------------------------------------- */

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  className?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const variants = {
    primary:
      'bg-primary text-primary-foreground shadow-sm hover:brightness-105 active:brightness-95',
    secondary:
      'border bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:bg-surface-hover',
    ghost:
      'bg-transparent text-muted-foreground hover:bg-surface-hover hover:text-foreground',
    danger:
      'bg-destructive text-destructive-foreground shadow-sm hover:brightness-105 active:brightness-95',
  };

  return (
    <button
      type="button"
      className={cn(
        'focus-ring inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all duration-150 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45',
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
  ...props
}: {
  children: ReactNode;
  className?: string;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <section className={`card-surface rounded-2xl ${className}`} {...props}>
      {children}
    </section>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="grid gap-1.5 text-[13px] font-semibold text-foreground">
      <span className="flex items-center justify-between gap-2">
        <span>{label}</span>
        {hint && (
          <span className="font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
            {hint}
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`focus-ring h-10 w-full rounded-lg border bg-background/70 px-3 text-sm text-foreground outline-none transition-all duration-150 placeholder:text-muted-foreground/55 hover:border-muted-foreground/35 focus:border-primary focus:bg-card ${props.className ?? ''}`}
    />
  );
}

export function ProgressBar({
  value,
  color = 'hsl(var(--primary))',
  className = '',
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-muted ${className}`}>
      <motion.div
        className="h-full origin-left rounded-full"
        initial={false}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
        style={{ background: color }}
      />
    </div>
  );
}

export function Pill({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'teal' | 'orange' | 'red' | 'purple';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-muted text-muted-foreground',
    teal: 'bg-primary/12 text-primary',
    orange: 'bg-accent/18 text-accent-foreground dark:text-accent',
    red: 'bg-destructive/12 text-destructive',
    purple: 'bg-[#6b72b5]/15 text-[#545aa0] dark:text-[#a6ace8]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div className="min-w-0">
        <div className="page-heading-eyebrow">
          <span aria-hidden="true" className="page-heading-line" />
          {eyebrow}
        </div>
        <h1 className="page-heading-title">
          {title}
        </h1>
        {description && (
          <p className="page-heading-description">
            {description}
          </p>
        )}
      </div>
      {action && <div className="page-heading-actions">{action}</div>}
    </header>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border bg-background text-primary">
        <ListChecks size={19} strokeWidth={1.8} />
      </div>
      <div className="font-serif text-lg font-semibold text-foreground">
        {title}
      </div>
      <p className="mt-1 max-w-xs text-sm leading-5 text-muted-foreground">
        {text}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Animated Check Circle                                                     */
/* -------------------------------------------------------------------------- */

export function CheckCircle({
  checked,
  onClick,
  label,
  testId,
  size = 'md',
}: {
  checked: boolean;
  onClick: () => void;
  label: string;
  testId?: string;
  size?: 'sm' | 'md';
}) {
  const dims = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  const iconSize = size === 'sm' ? 13 : 14;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={checked}
      data-testid={testId}
      whileTap={{ scale: 0.88 }}
      className={`focus-ring relative flex ${dims} shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.75px] transition-colors duration-200 ${
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-muted-foreground/35 bg-transparent hover:border-primary'
      }`}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 16 16"
        fill="none"
        className="overflow-visible"
      >
        <motion.path
          d="M3.2 8.4L6.4 11.6L12.8 4.8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{
            pathLength: checked ? 1 : 0,
            opacity: checked ? 1 : 0,
          }}
          transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
        />
      </svg>
    </motion.button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Animated Readiness Ring (fixes SVG dasharray mismatch)                    */
/* -------------------------------------------------------------------------- */

export function ReadinessRing({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const targetOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative h-32 w-32 shrink-0 sm:h-36 sm:w-36">
      <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90">
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth="7"
        />
        <motion.circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-serif text-3xl font-semibold tracking-tight tabular-nums">
          {clamped}%
        </span>
        <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
          ready
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sliding Hover Highlight List                                              */
/* -------------------------------------------------------------------------- */

interface HoverListContextValue {
  layoutId: string;
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
}

const HoverListContext = createContext<HoverListContextValue | null>(null);

export function HoverList({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const layoutId = useId();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <HoverListContext.Provider value={{ layoutId, hoveredId, setHoveredId }}>
      <div
        className={className}
        onMouseLeave={() => setHoveredId(null)}
      >
        {children}
      </div>
    </HoverListContext.Provider>
  );
}

export function HoverRow({
  id,
  children,
  className = '',
  highlightClassName = 'rounded-xl bg-surface-hover/85',
  ...props
}: {
  id: string;
  children: ReactNode;
  className?: string;
  highlightClassName?: string;
} & HTMLAttributes<HTMLDivElement>) {
  const ctx = useContext(HoverListContext);
  const isHovered = ctx?.hoveredId === id;

  return (
    <div
      className={`relative ${className}`}
      onMouseEnter={() => ctx?.setHoveredId(id)}
      onFocus={() => ctx?.setHoveredId(id)}
      {...props}
    >
      <AnimatePresence>
        {isHovered && ctx && (
          <motion.span
            layoutId={`hover-rail-${ctx.layoutId}`}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              layout: SPRING_SLIDE,
              opacity: { duration: 0.14, ease: EASE_STANDARD },
            }}
            className={`pointer-events-none absolute inset-0 z-0 ${highlightClassName}`}
          />
        )}
      </AnimatePresence>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Segmented Control / Sliding Filter Pills                                  */
/* -------------------------------------------------------------------------- */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  color?: string;
  testId?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  variant = 'track',
  className = '',
  ariaLabel,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'track' | 'pills';
  className?: string;
  ariaLabel?: string;
}) {
  const id = useId();
  const [hovered, setHovered] = useState<T | null>(null);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onMouseLeave={() => setHovered(null)}
      className={
        variant === 'track'
          ? `inline-flex flex-wrap items-center gap-0.5 rounded-xl border bg-muted/65 p-1 ${className}`
          : `flex flex-wrap items-center gap-1 ${className}`
      }
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const isHovered = hovered === opt.value && !active;

        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={opt.testId}
            onMouseEnter={() => setHovered(opt.value)}
            onClick={() => onChange(opt.value)}
            className={`focus-ring relative inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              active
                ? variant === 'track'
                  ? 'text-foreground'
                  : 'text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {isHovered && (
              <motion.span
                layoutId={`seg-hover-${id}`}
                aria-hidden="true"
                transition={SPRING_SLIDE}
                className="pointer-events-none absolute inset-0 rounded-lg bg-surface-hover/90"
              />
            )}
            {active && (
              <motion.span
                layoutId={`seg-active-${id}`}
                aria-hidden="true"
                transition={SPRING_SLIDE}
                className={
                  variant === 'track'
                    ? 'pointer-events-none absolute inset-0 rounded-lg border border-border/70 bg-card shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                    : 'pointer-events-none absolute inset-0 rounded-lg bg-primary shadow-sm'
                }
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Motion Dropdown (replaces native <select>)                                */
/* -------------------------------------------------------------------------- */

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  color?: string;
  hint?: string;
}

export function MotionDropdown<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  compact = false,
  disabled = false,
  ariaLabel,
  testId,
  className = '',
}: {
  options: DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  placeholder?: string;
  compact?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  testId?: string;
  className?: string;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    placement: 'bottom' | 'top';
    maxHeight: number;
  } | null>(null);

  const selected = options.find((opt) => opt.value === value);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const estimatedMenuHeight = Math.min(280, options.length * 38 + 12);
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const placement: 'bottom' | 'top' =
      spaceBelow >= estimatedMenuHeight || spaceBelow >= spaceAbove
        ? 'bottom'
        : 'top';
    const maxHeight = Math.max(
      140,
      Math.min(280, placement === 'bottom' ? spaceBelow : spaceAbove),
    );
    const width = Math.max(rect.width, compact ? 158 : rect.width);
    const left = Math.min(
      Math.max(8, rect.left),
      window.innerWidth - width - 8,
    );
    setCoords({
      top: placement === 'bottom' ? rect.bottom + gap : rect.top - gap,
      left,
      width,
      placement,
      maxHeight,
    });
  }, [compact, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, options, value]);

  const commit = (next: T) => {
    onChange(next);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIndex((i) => Math.min(options.length - 1, i + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIndex((i) => Math.max(0, i - 1));
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open && options[highlightedIndex]) {
        commit(options[highlightedIndex].value);
      } else {
        setOpen((v) => !v);
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setHighlightedIndex(Math.max(0, options.length - 1));
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    }
  };

  const isEmpty = options.length === 0;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        data-testid={testId}
        disabled={disabled || isEmpty}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
        className={`focus-ring group inline-flex cursor-pointer items-center justify-between gap-2 rounded-lg border text-left transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
          compact
            ? 'h-8 min-w-[132px] bg-card px-2.5 text-xs font-semibold hover:bg-surface-hover'
            : 'h-10 w-full bg-background/70 px-3 text-sm hover:border-muted-foreground/35 hover:bg-card'
        } ${
          open
            ? 'border-primary bg-card ring-2 ring-ring/20'
            : 'border-border'
        } ${className}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={`truncate ${
              selected ? 'text-foreground' : 'text-muted-foreground/65'
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          className="shrink-0 text-muted-foreground group-hover:text-foreground"
        >
          <ChevronDown size={compact ? 14 : 16} />
        </motion.span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={menuRef}
                role="listbox"
                initial={{
                  opacity: 0,
                  scale: 0.96,
                  y: coords.placement === 'bottom' ? -6 : 6,
                }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                }}
                exit={{
                  opacity: 0,
                  scale: 0.97,
                  y: coords.placement === 'bottom' ? -4 : 4,
                  transition: { duration: 0.12, ease: EASE_STANDARD },
                }}
                transition={SPRING_POPOVER}
                style={{
                  position: 'fixed',
                  left: coords.left,
                  width: coords.width,
                  top: coords.placement === 'bottom' ? coords.top : undefined,
                  bottom:
                    coords.placement === 'top'
                      ? window.innerHeight - coords.top
                      : undefined,
                  maxHeight: coords.maxHeight,
                  transformOrigin:
                    coords.placement === 'bottom' ? 'top center' : 'bottom center',
                }}
                className="popover-surface z-[80] overflow-y-auto rounded-xl p-1.5"
              >
                <div className="relative grid gap-0.5">
                  {options.map((opt, index) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = index === highlightedIndex;

                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          commit(opt.value);
                        }}
                        className={`relative flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-100 ${
                          isSelected
                            ? 'font-semibold text-foreground'
                            : 'font-medium text-foreground/85'
                        }`}
                      >
                        {isHighlighted && (
                          <motion.span
                            layoutId={`dropdown-highlight-${instanceId}`}
                            aria-hidden="true"
                            transition={SPRING_SLIDE}
                            className="pointer-events-none absolute inset-0 rounded-lg bg-surface-hover"
                          />
                        )}
                        <span className="relative z-10 flex min-w-0 items-center gap-2">
                          <span className="truncate">{opt.label}</span>
                        </span>
                        <span className="relative z-10 flex shrink-0 items-center gap-2">
                          {opt.hint && (
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {opt.hint}
                            </span>
                          )}
                          {isSelected && (
                            <motion.span
                              initial={{ scale: 0.5, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={SPRING_TACTILE}
                              className="text-primary"
                            >
                              <Check size={14} strokeWidth={2.5} />
                            </motion.span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Animated Modal                                                            */
/* -------------------------------------------------------------------------- */

export function AnimatedModal({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_STANDARD }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/28 p-4 backdrop-blur-[3px] dark:bg-black/55"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.97,
              y: 8,
              transition: { duration: 0.14, ease: EASE_STANDARD },
            }}
            transition={SPRING_POPOVER}
            className="modal-surface max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
                )}
              </div>
              <Button
                variant="ghost"
                className="h-8 w-8 shrink-0 rounded-lg p-0"
                onClick={onClose}
                aria-label="Close dialog"
                data-testid="button-close-dialog"
              >
                <X size={17} />
              </Button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*  Theme Toggle (Light / Dark)                                               */
/* -------------------------------------------------------------------------- */

export function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: 'light' | 'dark';
  onToggle: (origin?: { x: number; y: number }) => void;
}) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onToggle({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
      }}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      data-testid="button-toggle-theme"
      className="focus-ring relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ y: -12, opacity: 0, rotate: -35 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: 12, opacity: 0, rotate: 35 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          className="flex items-center justify-center"
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
