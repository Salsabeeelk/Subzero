import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { EASE_STANDARD, SPRING_POPOVER } from '@/lib/motion';

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  icon?: ReactNode;
  hint?: string;
  shortcut?: string;
  keywords?: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}) {
  const layoutId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const haystack =
        `${item.label} ${item.group} ${item.hint ?? ''} ${item.keywords ?? ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [items, query]);

  const groups = useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      const existing = map.get(item.group) ?? [];
      existing.push(item);
      map.set(item.group, existing);
    }
    return Array.from(map.entries());
  }, [filtered]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length ? (i + 1) % filtered.length : 0,
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${activeIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (typeof document === 'undefined') return null;

  let runningIndex = -1;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_STANDARD }}
          className="fixed inset-0 z-[75] flex items-start justify-center bg-foreground/25 px-4 pt-[12vh] backdrop-blur-[3px] dark:bg-black/55"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.98,
              y: -6,
              transition: { duration: 0.12, ease: EASE_STANDARD },
            }}
            transition={SPRING_POPOVER}
            className="modal-surface w-full max-w-xl overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b px-4 py-3">
              <Search size={16} className="shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a page, chapter, or action…"
                className="h-7 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
                data-testid="input-command-search"
              />
            </div>

            <div
              ref={listRef}
              className="max-h-[340px] overflow-y-auto p-2"
            >
              {groups.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No matching commands for “{query}”.
                </div>
              ) : (
                groups.map(([group, groupItems]) => (
                  <div key={group} className="mb-2 last:mb-0">
                    <div className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground/75">
                      {group}
                    </div>
                    <div className="relative grid gap-0.5">
                      {groupItems.map((item) => {
                        runningIndex += 1;
                        const itemIndex = runningIndex;
                        const isActive = itemIndex === activeIndex;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-cmd-index={itemIndex}
                            onMouseEnter={() => setActiveIndex(itemIndex)}
                            onClick={() => {
                              item.onSelect();
                              onClose();
                            }}
                            className={`relative flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left text-sm transition-colors duration-100 ${
                              isActive
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-foreground/80'
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId={`cmd-highlight-${layoutId}`}
                                aria-hidden="true"
                                transition={{ type: 'spring', stiffness: 640, damping: 42, mass: 0.6 }}
                                className="pointer-events-none absolute inset-0 rounded-xl bg-surface-hover"
                              />
                            )}
                            <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                              {item.icon && (
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border bg-card transition-colors ${
                                    isActive
                                      ? 'text-primary'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  {item.icon}
                                </span>
                              )}
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span className="relative z-10 flex shrink-0 items-center gap-2">
                              {item.hint && (
                                <span className="hidden max-w-[140px] truncate text-xs font-normal text-muted-foreground sm:inline">
                                  {item.hint}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-end border-t bg-background/60 px-4 py-2 text-[11px] text-muted-foreground">
              <span className="font-mono text-[10px] uppercase tracking-wider opacity-70">
                Subzero
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
