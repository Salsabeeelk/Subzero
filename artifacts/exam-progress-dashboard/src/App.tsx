import { type ReactNode, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, Reorder, motion } from 'framer-motion';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CommandPalette, type CommandItem } from '@/components/command-palette';
import { ChapterProgress } from '@/components/chapter-progress';
import { SubzeroMark } from '@/components/subzero-mark';
import { loadWallpaper, WallpaperSettings, WALLPAPER_KEY, type Wallpaper } from '@/components/wallpaper-settings';
import { applyImagePalette } from '@/lib/image-palette';
import { isCalendarDate, isWorkspaceBackup } from '@/lib/workspace-validation';
import {
  AnimatedModal,
  Button,
  Card,
  CheckCircle,
  type DropdownOption,
  EmptyState,
  Field,
  HoverList,
  HoverRow,
  Input,
  MotionDropdown,
  PageHeading,
  Pill,
  ProgressBar,
  ReadinessRing,
  SegmentedControl,
  ThemeToggle,
} from '@/components/motion-ui';
import {
  type ClassLevel,
  FIRST_PCMB_EXAM_DATE,
  KERALA_EXAM_TIMETABLE,
  KERALA_LAB_EXPERIMENTS,
  KERALA_PCMB_SYLLABUS,
  VIRTUAL_LAB_RESOURCES,
} from '@/data/kerala-pcmb';
import {
  EASE_OUT_EXPO,
  EASE_STANDARD,
  SPRING_SLIDE,
  pageVariants,
  staggerContainer,
  staggerItem,
} from '@/lib/motion';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  ExternalLink,
  Flame,
  FlaskConical,
  GraduationCap,
  GripVertical,
  LayoutDashboard,
  Menu,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SunMoon,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Link,
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';
import NotFound from '@/pages/not-found';

/* -------------------------------------------------------------------------- */
/*  Types & Persistence (Per-class state for Plus One & Plus Two PCMB)        */
/* -------------------------------------------------------------------------- */

const queryClient = new QueryClient();
const STORAGE_KEY = 'focusmark-kerala-pcmb-v3';
const THEME_KEY = 'focusmark-theme';

type Theme = 'light' | 'dark';
type TopicStatus = 'not-started' | 'learning' | 'practicing' | 'strong';
type Importance = 'high' | 'medium' | 'low';
type SessionType = 'Deep work' | 'Review' | 'Practice' | 'Mock test';

type Exam = {
  title: string;
  date: string;
  targetScore: number;
  dailyHours: number;
};

type Subject = {
  id: string;
  name: string;
  color: string;
  theoryMarks: number;
  ceMarks: number;
  practicalMarks: number;
};

type Topic = {
  id: string;
  subjectId: string;
  name: string;
  importance: Importance;
  status: TopicStatus;
  confidence: number; // 0, 20, 40, 60, 80, 100
  notesDone: boolean;
  revised: boolean;
  lastStudied: string;
  nextReview: string;
};

type StudySession = {
  id: string;
  date: string;
  subjectId: string;
  topic: string;
  duration: number;
  type: SessionType;
  completed: boolean;
};

type Mistake = { id: string; topic: string; type: string; note: string };

type TestResult = {
  id: string;
  date: string;
  name: string;
  score: number;
  total: number;
  duration: number;
  subject: string;
  mistakes: Mistake[];
};

type LabProgress = {
  practiced: boolean;
  record: boolean;
  viva: boolean;
};

type ClassWorkspace = {
  exam: Exam;
  subjects: Subject[];
  topics: Topic[];
  sessions: StudySession[];
  tests: TestResult[];
};

type RootState = {
  onboarded: boolean;
  activeClass: ClassLevel;
  profile: { name: string };
  classes: Record<ClassLevel, ClassWorkspace>;
  labs: Record<string, LabProgress>;
};

const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const iso = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return localDate(d);
};

const shiftDate = (date: string, offset: number) => {
  const shifted = new Date(`${date}T12:00:00`);
  shifted.setDate(shifted.getDate() + offset);
  return localDate(shifted);
};

const dateLabel = (
  date: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', options);

const daysUntil = (date: string) => {
  if (!isCalendarDate(date)) return null;
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, (Date.parse(`${date}T00:00:00Z`) - todayUtc) / 86400000);
};

const gapBetweenDays = (a: string, b: string) =>
  Math.max(
    0,
    Math.round(
      (new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) /
        86400000,
    ) - 1,
  );

const uid = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const computeStreak = (sessions: StudySession[], tests: TestResult[]) => {
  const activeDates = new Set<string>();
  for (const s of sessions) {
    if (s.completed) activeDates.add(s.date);
  }
  for (const t of tests) activeDates.add(t.date);
  if (activeDates.size === 0) return { current: 0, activeToday: false };
  const activeToday = activeDates.has(iso(0));
  let cursor = activeToday ? 0 : -1;
  let current = 0;
  while (activeDates.has(iso(cursor))) {
    current += 1;
    cursor -= 1;
  }
  return { current, activeToday };
};

const seedClassWorkspace = (level: ClassLevel): ClassWorkspace => {
  const builtIn = KERALA_PCMB_SYLLABUS[level];
  const subjects: Subject[] = builtIn.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    theoryMarks: s.theoryMarks,
    ceMarks: s.ceMarks,
    practicalMarks: s.practicalMarks,
  }));
  const topics: Topic[] = builtIn.flatMap((s) =>
    s.chapters.map((chapter, idx) => ({
      id: `${s.id}-ch-${idx + 1}`,
      subjectId: s.id,
      name: chapter,
      importance: idx < 4 ? 'high' : 'medium',
      status: 'not-started' as TopicStatus,
      confidence: 0,
      notesDone: false,
      revised: false,
      lastStudied: iso(0),
      nextReview: iso(2),
    })),
  );
  return {
    exam: {
      title:
        level === '11'
          ? 'Kerala Plus One Public Exam'
          : 'Kerala Plus Two Public Exam',
      date: FIRST_PCMB_EXAM_DATE[level],
      targetScore: 90,
      dailyHours: 3,
    },
    subjects,
    topics,
    sessions: [],
    tests: [],
  };
};

const emptyRoot = (): RootState => ({
  onboarded: false,
  activeClass: '12',
  profile: { name: '' },
  classes: {
    '11': seedClassWorkspace('11'),
    '12': seedClassWorkspace('12'),
  },
  labs: {},
});

const normalizeClassWorkspace = (
  level: ClassLevel,
  raw: unknown,
): ClassWorkspace => {
  const base = seedClassWorkspace(level);
  if (!raw || typeof raw !== 'object') return base;
  const parsed = raw as Partial<ClassWorkspace>;
  const subjects =
    Array.isArray(parsed.subjects) && parsed.subjects.length > 0
      ? parsed.subjects
      : base.subjects;
  const topics =
    Array.isArray(parsed.topics)
      ? parsed.topics.map((t) => ({
          ...t,
          notesDone: Boolean(t.notesDone),
          revised: Boolean(t.revised),
        }))
      : base.topics;
  const examRaw: Partial<Exam> = parsed.exam ?? {};
  return {
    exam: {
      ...base.exam,
      ...examRaw,
      date: examRaw.date || base.exam.date,
    },
    subjects,
    topics,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    tests: Array.isArray(parsed.tests) ? parsed.tests : [],
  };
};

const normalizeRoot = (value: unknown): RootState => {
  const base = emptyRoot();
  if (!value || typeof value !== 'object') return base;
  const parsed = value as Partial<RootState>;
  return {
    onboarded: Boolean(parsed.onboarded),
    activeClass: parsed.activeClass === '11' ? '11' : '12',
    profile: { name: parsed.profile?.name ?? '' },
    classes: {
      '11': normalizeClassWorkspace('11', parsed.classes?.['11']),
      '12': normalizeClassWorkspace('12', parsed.classes?.['12']),
    },
    labs: parsed.labs && typeof parsed.labs === 'object' ? parsed.labs : {},
  };
};

const loadRoot = (): RootState => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeRoot(JSON.parse(saved));
  } catch {
    /* ignore */
  }
  return emptyRoot();
};

const loadTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    /* ignore */
  }
  return 'light';
};

/* -------------------------------------------------------------------------- */
/*  Shared Option Lists & Navigation                                          */
/* -------------------------------------------------------------------------- */

const STATUS_OPTIONS: DropdownOption<TopicStatus>[] = [
  { value: 'not-started', label: 'Not started', color: '#9ca3af' },
  { value: 'learning', label: 'Learning', color: '#d98a3b' },
  { value: 'practicing', label: 'Practicing', color: '#5c78b8' },
  { value: 'strong', label: 'Mastered', color: '#2b7d73' },
];

const IMPORTANCE_OPTIONS: DropdownOption<Importance>[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const SESSION_TYPE_OPTIONS: DropdownOption<SessionType>[] = [
  { value: 'Deep work', label: 'Deep work' },
  { value: 'Review', label: 'Review' },
  { value: 'Practice', label: 'Practice' },
  { value: 'Mock test', label: 'Mock test' },
];

const MISTAKE_TYPE_OPTIONS: DropdownOption<string>[] = [
  { value: 'Concept gap', label: 'Concept gap' },
  { value: 'Careless', label: 'Careless' },
  { value: 'Recall', label: 'Recall' },
  { value: 'Timing', label: 'Timing' },
];


const navItems = [
  { href: '/', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { href: '/syllabus', label: 'Syllabus', shortLabel: 'Syllabus', icon: BookOpen },
  { href: '/timetable', label: 'Timetable', shortLabel: 'Timetable', icon: CalendarClock },
  { href: '/labs', label: 'Virtual labs', shortLabel: 'Labs', icon: FlaskConical },
  { href: '/planner', label: 'Study planner', shortLabel: 'Planner', icon: CalendarDays },
  { href: '/tests', label: 'Practice tests', shortLabel: 'Tests', icon: BarChart3 },
  { href: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

/* -------------------------------------------------------------------------- */
/*  Starter / Onboarding Interface                                            */
/* -------------------------------------------------------------------------- */

function StarterScreen({
  initialName,
  onStart,
  theme,
  onToggleTheme,
}: {
  initialName: string;
  onStart: (level: ClassLevel, name: string, examDate: string) => void;
  theme: Theme;
  onToggleTheme: (origin?: { x: number; y: number }) => void;
}) {
  const [selected, setSelected] = useState<ClassLevel>('12');
  const [name, setName] = useState(initialName);
  const [examDate, setExamDate] = useState(FIRST_PCMB_EXAM_DATE['12']);

  useEffect(() => {
    setExamDate(FIRST_PCMB_EXAM_DATE[selected]);
  }, [selected]);

  return (
    <div className="grain app-shell flex min-h-[100dvh] flex-col bg-background px-4 py-7 sm:px-6 md:px-10">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <SubzeroMark size={23} />
          </span>
          <div>
            <span className="block font-serif text-lg font-semibold leading-none">
              Subzero
            </span>
            <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              Kerala HSE · PCMB
            </span>
          </div>
        </div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="mx-auto my-auto w-full max-w-3xl py-10"
      >
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary">
            <GraduationCap size={13} /> Samagra / NCERT Science PCMB
          </span>
          <h1 className="mt-5 font-serif text-3xl font-semibold tracking-[-0.025em] text-foreground sm:text-4xl md:text-5xl">
            Pick your class and start tracking.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Latest rationalised NCERT chapters and the official March 2027 Kerala
            Higher Secondary timetable are preloaded. Switch classes anytime.
          </p>
        </div>

        <div className="mt-9 grid gap-4 sm:grid-cols-2">
          {(
            [
              {
                level: '11' as ClassLevel,
                badge: 'Plus One',
                title: 'Class 11',
                start: 'Mar 8, 2027 · Physics',
                chapters: KERALA_PCMB_SYLLABUS['11'].reduce(
                  (n, s) => n + s.chapters.length,
                  0,
                ),
                desc: 'Foundation NCERT PCMB chapters + March 2027 exam schedule.',
              },
              {
                level: '12' as ClassLevel,
                badge: 'Plus Two',
                title: 'Class 12',
                start: 'Mar 2, 2027 · Part II Lang',
                chapters: KERALA_PCMB_SYLLABUS['12'].reduce(
                  (n, s) => n + s.chapters.length,
                  0,
                ),
                desc: 'Board exam chapters, combined labs & March 2027 timetable.',
              },
            ]
          ).map((item) => {
            const active = selected === item.level;
            return (
              <motion.button
                key={item.level}
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => setSelected(item.level)}
                className={`focus-ring relative cursor-pointer rounded-2xl border p-5 text-left transition-all sm:p-6 ${
                  active
                    ? 'border-primary bg-card shadow-[0_14px_34px_-16px_hsl(var(--primary)/0.35)] ring-1 ring-primary/30'
                    : 'border-border bg-card/65 hover:border-muted-foreground/35 hover:bg-card'
                }`}
                data-testid={`button-select-class-${item.level}`}
              >
                <div className="flex items-center justify-between">
                  <Pill tone={active ? 'teal' : 'neutral'}>{item.badge}</Pill>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/30'
                    }`}
                  >
                    {active && <Check size={13} strokeWidth={2.8} />}
                  </span>
                </div>
                <div className="mt-4 font-serif text-3xl font-semibold tracking-tight">
                  {item.title}
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {item.desc}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-primary tabular-nums">
                  <span>{item.chapters} chapters</span>
                  <span className="text-muted-foreground">{item.start}</span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <Card className="mt-6 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name (optional)">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Arjun"
                data-testid="input-starter-name"
              />
            </Field>
            <Field label="First exam date">
              <Input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                data-testid="input-starter-date"
              />
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <span className="text-xs text-muted-foreground">
              Saved privately on this device. No sign-up required.
            </span>
            <Button
              onClick={() => onStart(selected, name.trim(), examDate)}
              disabled={!isCalendarDate(examDate)}
              className="w-full px-5 sm:w-auto"
              data-testid="button-start-dashboard"
            >
              Start Class {selected} <ArrowRight size={15} />
            </Button>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  App Shell (High-contrast frosted sidebar + Responsive Drawer)             */
/* -------------------------------------------------------------------------- */

function Shell({
  children,
  root,
  activeClass,
  onSwitchClass,
  theme,
  onToggleTheme,
  onOpenCommand,
}: {
  children: ReactNode;
  root: RootState;
  activeClass: ClassLevel;
  onSwitchClass: (level: ClassLevel) => void;
  theme: Theme;
  onToggleTheme: (origin?: { x: number; y: number }) => void;
  onOpenCommand: () => void;
}) {
  const [location, setLocation] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const data = root.classes[activeClass];
  const days = daysUntil(data.exam.date);

  return (
    <div className="grain app-shell flex bg-background">
      {/* Desktop sidebar — sticky, frosted, high-contrast */}
      <aside className="sidebar sidebar-glass sticky top-0 hidden h-[100dvh] flex-col p-5 text-sidebar-foreground md:flex">
        <Link
          href="/"
          className="mb-7 flex items-center gap-3 no-underline"
          data-testid="link-brand"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <SubzeroMark size={23} />
          </span>
          <span>
            <span className="block font-serif text-[17px] font-semibold leading-none tracking-tight text-sidebar-foreground">
              Subzero
            </span>
            <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-sidebar-foreground/60">
              kerala pcmb · +{activeClass === '11' ? '1' : '2'}
            </span>
          </span>
        </Link>

        {/* Class Switcher */}
        <div className="mb-6 rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-1">
          <div className="relative grid grid-cols-2 gap-1">
            {(['11', '12'] as ClassLevel[]).map((lvl) => {
              const isSelected = activeClass === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSwitchClass(lvl)}
                  data-testid={`button-switch-class-${lvl}`}
                  className={`focus-ring relative cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'text-sidebar-primary-foreground'
                      : 'text-sidebar-foreground/75 hover:text-sidebar-foreground'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="sidebar-class-pill"
                      transition={SPRING_SLIDE}
                      className="pointer-events-none absolute inset-0 rounded-lg bg-sidebar-primary shadow-sm"
                    />
                  )}
                  <span className="relative z-10">Class {lvl}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/50">
          Workspace
        </div>

        <nav
          className="relative grid flex-1 gap-1 overflow-y-auto pr-0.5"
          aria-label="Primary navigation"
          onMouseLeave={() => setHoveredNav(null)}
        >
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = location === href;
            const isHovered = hoveredNav === href && !active;

            return (
              <Link
                key={href}
                href={href}
                onMouseEnter={() => setHoveredNav(href)}
                onFocus={() => setHoveredNav(href)}
                className={`focus-ring relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium no-underline transition-colors duration-150 ${
                  active
                    ? 'text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/75 hover:text-sidebar-accent-foreground'
                }`}
                data-testid={`link-nav-${label.toLowerCase().replaceAll(' ', '-')}`}
              >
                {isHovered && (
                  <motion.span
                    layoutId="sidebar-hover-rail"
                    aria-hidden="true"
                    transition={SPRING_SLIDE}
                    className="pointer-events-none absolute inset-0 rounded-lg bg-sidebar-accent/70"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    aria-hidden="true"
                    transition={SPRING_SLIDE}
                    className="pointer-events-none absolute inset-0 rounded-lg bg-sidebar-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="sidebar-active-bar"
                    aria-hidden="true"
                    transition={SPRING_SLIDE}
                    className="pointer-events-none absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-sidebar-primary"
                  />
                )}
                <Icon
                  size={16}
                  strokeWidth={active ? 2.2 : 1.8}
                  className="relative z-10 shrink-0"
                />
                <span className="relative z-10 truncate">{label}</span>
                {active && (
                  <ChevronRight
                    size={13}
                    className="relative z-10 ml-auto opacity-75"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/timetable"
          className="focus-ring mt-4 block rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-4 no-underline transition-colors hover:bg-sidebar-accent"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-sidebar-foreground/65">
              Class {activeClass} exam
            </span>
            <Clock3 size={13} className="text-sidebar-primary" />
          </div>
          <div className="font-serif text-3xl font-semibold tabular-nums text-sidebar-primary">
            {days ?? '—'}
            {days !== null && (
              <span className="ml-1.5 font-sans text-xs font-medium text-sidebar-foreground/65">
                {days === 1 ? 'day' : 'days'}
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-sidebar-foreground/65">
            {data.exam.date
              ? dateLabel(data.exam.date, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Date not set'}
          </div>
        </Link>

        <div className="mt-3.5 flex items-center gap-2 border-t border-sidebar-border pt-3.5 text-[11px] text-sidebar-foreground/55">
          <span className="h-1.5 w-1.5 rounded-full bg-sidebar-primary" />
          Saved locally per class
        </div>
      </aside>

      {/* Mobile slide-in drawer — high-contrast frosted surface */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE_STANDARD }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs md:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className="sidebar-glass flex h-full w-[min(280px,84vw)] flex-col p-5 text-sidebar-foreground"
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                    <SubzeroMark size={21} />
                  </span>
                  <span className="font-serif text-lg font-semibold text-sidebar-foreground">
                    Subzero
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="focus-ring cursor-pointer rounded-lg p-1.5 text-sidebar-foreground/80 transition hover:bg-sidebar-accent hover:text-sidebar-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-1">
                {(['11', '12'] as ClassLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onSwitchClass(lvl)}
                    className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors ${
                      activeClass === lvl
                        ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                        : 'text-sidebar-foreground/75 hover:text-sidebar-foreground'
                    }`}
                  >
                    Class {lvl}
                  </button>
                ))}
              </div>
              <nav className="grid gap-1 overflow-y-auto">
                {navItems.map(({ href, label, icon: Icon }) => {
                  const active = location === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium no-underline transition-colors ${
                        active
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-sidebar-foreground/78 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground'
                      }`}
                    >
                      <Icon size={17} />
                      <span>{label}</span>
                      {active && (
                        <ChevronRight size={14} className="ml-auto opacity-75" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main area */}
      <main className="main-area min-h-[100dvh] flex-1">
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between gap-2 border-b bg-background/88 px-3.5 backdrop-blur-md sm:px-5 md:px-9">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="focus-ring shrink-0 cursor-pointer rounded-lg p-2 text-muted-foreground transition hover:bg-surface-hover hover:text-foreground md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Toggle navigation"
              data-testid="button-toggle-navigation"
            >
              <Menu size={19} />
            </button>
            <div className="hidden min-w-0 items-center gap-2.5 text-[13px] text-muted-foreground md:flex">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                {dateLabel(iso(0), { weekday: 'long' })}
              </span>
              <span className="h-1 w-1 shrink-0 rounded-full bg-border" />
              <span className="truncate">
                Kerala {activeClass === '11' ? 'Plus One' : 'Plus Two'} · PCMB
              </span>
            </div>
            <span className="truncate font-serif text-base font-semibold md:hidden">
              Subzero +{activeClass === '11' ? '1' : '2'}
            </span>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {/* Search button — shortcut badge intentionally hidden */}
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Search workspace"
              data-testid="button-open-command"
              className="focus-ring hidden h-9 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground sm:inline-flex"
            >
              <Search size={13} />
              <span>Quick jump…</span>
            </button>
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Search workspace"
              className="focus-ring flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground sm:hidden"
            >
              <Search size={15} />
            </button>

            <ThemeToggle theme={theme} onToggle={onToggleTheme} />

            <Link
              href="/settings"
              className="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              aria-label="Open settings"
              data-testid="link-header-settings"
            >
              <Settings size={16} />
            </Link>
          </div>
        </header>

        {/* Mobile quick nav */}
        <div className="mobile-nav border-b bg-card/85 px-3 py-2 backdrop-blur-sm">
          <SegmentedControl
            variant="pills"
            ariaLabel="Mobile navigation"
            value={navItems.some((n) => n.href === location) ? location : '/'}
            onChange={(href) => setLocation(href)}
            options={navItems.slice(0, 6).map((item) => ({
              value: item.href,
              label: item.shortLabel,
              testId: `link-mobile-${item.label.toLowerCase().replaceAll(' ', '-')}`,
            }))}
          />
        </div>

        <div className="mx-auto max-w-[1360px] px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 md:p-9">
          {children}
        </div>
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Overview                                                                  */
/* -------------------------------------------------------------------------- */

function Overview({
  profileName,
  activeClass,
  data,
  labs,
  update,
}: {
  profileName: string;
  activeClass: ClassLevel;
  data: ClassWorkspace;
  labs: Record<string, LabProgress>;
  update: (next: ClassWorkspace) => void;
}) {
  const today = data.sessions.filter((s) => s.date === iso(0));
  const totalTopics = data.topics.length;
  const inMotionCount = data.topics.filter(
    (t) => t.status === 'strong' || t.status === 'practicing',
  ).length;
  const coverage = totalTopics ? Math.round((inMotionCount / totalTopics) * 100) : 0;
  const masteredCount = data.topics.filter((t) => t.status === 'strong').length;
  const labDone = KERALA_LAB_EXPERIMENTS.filter(
    (e) => labs[e.id]?.practiced && labs[e.id]?.record,
  ).length;
  const labPct = Math.round((labDone / KERALA_LAB_EXPERIMENTS.length) * 100);
  const latestTest = [...data.tests].reverse().sort((a, b) => b.date.localeCompare(a.date))[0];
  const latestTestPct = latestTest
    ? Math.round((latestTest.score / latestTest.total) * 100)
    : 0;

  // Readiness from the 3 clean tracking parameters + labs/tests
  const avgConfidence = totalTopics
    ? data.topics.reduce((sum, t) => sum + t.confidence, 0) / totalTopics
    : 0;
  const masteredPct = totalTopics ? (masteredCount / totalTopics) * 100 : 0;
  const readiness = totalTopics
    ? Math.round(
        avgConfidence * 0.4 +
          coverage * 0.25 +
          masteredPct * 0.2 +
          (activeClass === '12' ? labPct : latestTestPct) * 0.15,
      )
    : 0;

  const weak = [...data.topics]
    .sort((a, b) => a.confidence - b.confidence)
    .slice(0, 4);
  const upcomingPcmbExams = KERALA_EXAM_TIMETABLE[activeClass]
    .filter((e) => e.pcmbSubject && !e.isLanguage && e.date >= iso())
    .slice(0, 4);

  const subjectName = (id: string) =>
    data.subjects.find((s) => s.id === id)?.name ?? 'General';
  const toggle = (id: string) =>
    update({
      ...data,
      sessions: data.sessions.map((s) =>
        s.id === id ? { ...s, completed: !s.completed } : s,
      ),
    });
  const days = daysUntil(data.exam.date);
  const weekday = dateLabel(iso(0), { weekday: 'long' });
  const streak = computeStreak(data.sessions, data.tests);

  const kpis = [
    {
      label: 'Syllabus covered',
      value: `${coverage}%`,
      detail: `${inMotionCount} of ${totalTopics} chapters in motion`,
      icon: BookOpen,
      color: 'hsl(var(--primary))',
      progress: coverage,
    },
    {
      label: 'Chapters mastered',
      value: `${masteredCount}/${totalTopics}`,
      detail: `${Math.round(masteredPct)}% of chapters mastered`,
      icon: BarChart3,
      color: 'hsl(var(--accent))',
      progress: Math.round(masteredPct),
    },
    {
      label: activeClass === '12' ? 'Combined labs' : 'Study streak',
      value:
        activeClass === '12'
          ? `${labDone}/${KERALA_LAB_EXPERIMENTS.length}`
          : `${streak.current}d`,
      detail:
        activeClass === '12'
          ? `Class 11 + 12 practicals (${labPct}%)`
          : streak.activeToday
            ? 'Active today · keep going'
            : `${today.filter((s) => s.completed).reduce((n, s) => n + s.duration, 0)}m focused today`,
      icon: activeClass === '12' ? FlaskConical : Flame,
      color: activeClass === '12' ? '#6b72b5' : '#c97228',
    },
  ];

  return (
    <div>
      <PageHeading
        eyebrow={`${weekday} · Class ${activeClass} (${activeClass === '11' ? 'Plus One' : 'Plus Two'})`}
        title={`Good day, ${profileName || 'there'}.`}
        description="Track every NCERT / Samagra chapter, official exam date, and practical experiment in one place."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/timetable"
              className="focus-ring inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm font-semibold text-foreground no-underline shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:bg-surface-hover"
            >
              <CalendarClock size={15} /> Timetable
            </Link>
            <Link
              href="/syllabus"
              className="focus-ring inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground no-underline shadow-sm transition hover:brightness-105"
            >
              <BookOpen size={15} /> Syllabus
            </Link>
          </div>
        }
      />

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid gap-5"
      >
        <motion.div
          variants={staggerItem}
          className="grid gap-5 lg:grid-cols-[1.55fr_0.85fr]"
        >
          <section className="hero-surface relative overflow-hidden rounded-2xl p-6 md:p-8">
            <div className="relative flex flex-col justify-between gap-7 sm:flex-row sm:items-center">
              <div>
                <span className="hero-label font-mono text-[10px] font-medium uppercase tracking-[0.14em]">
                  March 2027 · Class {activeClass}
                </span>
                <h2 className="mt-4 max-w-lg font-serif text-3xl font-semibold leading-[1.08] tracking-[-0.02em] md:text-[2.45rem]">
                  {days ?? '—'} {days === 1 ? 'day' : 'days'} to make
                  <br />
                  <span className="hero-emphasis">the work count.</span>
                </h2>
                <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  {activeClass === '11'
                    ? 'Physics opens on Mar 8, followed by Chemistry (Mar 12), Maths (Mar 19), and Biology (Mar 30).'
                    : 'Part II opens on Mar 2, Chemistry (Mar 8), Physics (Mar 12), Maths (Mar 17), and Biology (Mar 29).'}
                </p>
              </div>
              <div className="hero-date shrink-0 rounded-xl border px-5 py-4 text-center">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  First exam
                </div>
                <div className="mt-1.5 font-serif text-2xl font-semibold tabular-nums">
                  {data.exam.date
                    ? dateLabel(data.exam.date, { month: 'short', day: 'numeric' })
                    : 'Not set'}
                </div>
                <div className="mt-1 max-w-[140px] truncate text-xs text-muted-foreground">
                  {activeClass === '11' ? 'Plus One HSE' : 'Plus Two HSE'}
                </div>
              </div>
            </div>
          </section>

          <Card className="flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
            <div className="w-full sm:w-auto">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Readiness signal
              </div>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">
                {readiness >= 75
                  ? 'Well positioned'
                  : readiness >= 40
                    ? 'Building steadily'
                    : 'Ready to begin'}
              </h2>
              <p className="mt-1.5 max-w-[195px] text-xs leading-5 text-muted-foreground">
                Blends stage and mastery
                {activeClass === '12' ? ', and combined labs.' : ', and mock scores.'}
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <TrendingUp size={13} />
                Class {activeClass} live signal
              </div>
            </div>
            <ReadinessRing value={readiness} />
          </Card>
        </motion.div>

        <motion.div variants={staggerItem} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map(({ label, value, detail, icon: Icon, color, progress }) => (
            <Card key={label} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-muted-foreground">
                    {label}
                  </div>
                  <div className="mt-2 font-serif text-3xl font-semibold tabular-nums tracking-tight">
                    {value}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {detail}
                  </div>
                </div>
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: `${color}16`, color }}
                >
                  <Icon size={17} strokeWidth={1.9} />
                </span>
              </div>
              {progress !== undefined && (
                <ProgressBar value={progress} color={color} className="mt-4" />
              )}
            </Card>
          ))}
        </motion.div>

        {/* Upcoming exam dates strip */}
        <motion.div variants={staggerItem}>
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Official schedule · March 2027
                </div>
                <h2 className="mt-0.5 font-serif text-xl font-semibold tracking-tight">
                  Next PCMB exams
                </h2>
              </div>
              <Link
                href="/timetable"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary no-underline hover:underline"
              >
                Full timetable <ChevronRight size={13} />
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {upcomingPcmbExams.map((entry) => (
                <div
                  key={entry.slNo}
                  className="rounded-xl border bg-background/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-primary tabular-nums">
                      {dateLabel(entry.date, { month: 'short', day: 'numeric' })}
                    </span>
                    <Pill tone={entry.session === 'AN' ? 'orange' : 'neutral'} className="px-2 py-0.5 text-[10px]">
                      {entry.session}
                    </Pill>
                  </div>
                  <div className="mt-2 truncate text-sm font-semibold">
                    {entry.pcmbSubject}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {entry.day} · {daysUntil(entry.date)}d left
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>

        <motion.div
          variants={staggerItem}
          className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]"
        >
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Next few hours
                </div>
                <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
                  Today’s plan
                </h2>
              </div>
              <Link
                href="/planner"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary no-underline hover:underline"
              >
                View planner <ChevronRight size={13} />
              </Link>
            </div>

            {today.length === 0 ? (
              <EmptyState
                title="A blank page"
                text="Add a session in the planner to give today some shape."
                action={
                  <Link
                    href="/planner"
                    className="text-sm font-semibold text-primary no-underline hover:underline"
                  >
                    Add a session
                  </Link>
                }
              />
            ) : (
              <HoverList className="-mx-2 grid gap-0.5">
                {today.map((session) => (
                  <HoverRow
                    key={session.id}
                    id={session.id}
                    className="rounded-xl px-3 py-3"
                  >
                    <div
                      className={`flex items-center gap-3 transition-opacity duration-200 ${
                        session.completed ? 'opacity-55' : ''
                      }`}
                    >
                      <CheckCircle
                        checked={session.completed}
                        onClick={() => toggle(session.id)}
                        label={`Mark ${session.topic} ${
                          session.completed ? 'incomplete' : 'complete'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-sm font-semibold ${
                            session.completed
                              ? 'line-through decoration-muted-foreground/50'
                              : ''
                          }`}
                        >
                          {session.topic}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{subjectName(session.subjectId)}</span>
                          <span>·</span>
                          <span>{session.type}</span>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {session.duration}m
                      </span>
                    </div>
                  </HoverRow>
                ))}
              </HoverList>
            )}
          </Card>

          <Card className="p-6">
            <div className="mb-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Needs attention
              </div>
              <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
                Weak chapters
              </h2>
            </div>

            <HoverList className="-mx-2 grid gap-1">
              {weak.map((topic) => (
                <HoverRow key={topic.id} id={topic.id} className="rounded-xl p-3">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {subjectName(topic.subjectId)}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-sm font-semibold">
                        {topic.name}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-medium text-destructive tabular-nums">
                      {topic.confidence}%
                    </span>
                  </div>
                  <ProgressBar
                    value={topic.confidence}
                    color="hsl(var(--destructive))"
                  />
                  <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{STATUS_OPTIONS.find((option) => option.value === topic.status)?.label}</span>
                    <Link
                      href="/syllabus"
                      className="inline-flex items-center gap-0.5 font-semibold text-primary no-underline hover:underline"
                    >
                      Open <ChevronRight size={11} />
                    </Link>
                  </div>
                </HoverRow>
              ))}
            </HoverList>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Syllabus — Simplified 3-Parameter Fast Interactive Tracker                */
/* -------------------------------------------------------------------------- */

function Syllabus({
  activeClass,
  data,
  update,
  focusTopic,
  onFocusHandled,
}: {
  activeClass: ClassLevel;
  data: ClassWorkspace;
  update: (next: ClassWorkspace) => void;
  focusTopic: { id: string } | null;
  onFocusHandled: () => void;
}) {
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [modal, setModal] = useState<'topic' | 'edit-topic' | null>(null);
  const [editing, setEditing] = useState<Topic | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Topic | null>(null);

  useEffect(() => {
    setSubjectFilter('all');
  }, [activeClass]);

  useEffect(() => {
    if (!focusTopic) return;
    setSubjectFilter('all');
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`chapter-${focusTopic.id}`)?.scrollIntoView({ block: 'center' });
      onFocusHandled();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusTopic, onFocusHandled]);

  const filtered = data.topics.filter(
    (t) => subjectFilter === 'all' || t.subjectId === subjectFilter,
  );
  const subjectMap = (id: string) => data.subjects.find((s) => s.id === id);
  const patchTopic = (topic: Topic) =>
    update({
      ...data,
      topics: data.topics.map((t) => (t.id === topic.id ? topic : t)),
    });

  return (
    <div>
      <PageHeading
        eyebrow={`Class ${activeClass} · Rationalised NCERT / Samagra`}
        title="Syllabus map"
        description="Start learning a chapter, then mark your progress through practicing and mastery."
        action={
          <Button
            onClick={() => setModal('topic')}
            data-testid="button-add-topic"
          >
            <Plus size={15} /> Custom topic
          </Button>
        }
      />

      <div className="mb-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {data.subjects.map((s) => {
          const topics = data.topics.filter((t) => t.subjectId === s.id);
          const avg = topics.length
            ? Math.round(
                topics.reduce((n, t) => n + t.confidence, 0) / topics.length,
              )
            : 0;
          const totalMarks = s.theoryMarks + s.ceMarks + s.practicalMarks;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() =>
                setSubjectFilter(subjectFilter === s.id ? 'all' : s.id)
              }
              className={`focus-ring card-surface cursor-pointer rounded-2xl p-4 text-left transition-all ${
                subjectFilter === s.id
                  ? 'border-primary ring-1 ring-primary/30'
                  : 'hover:border-muted-foreground/30'
              }`}
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="truncate text-sm font-semibold">{s.name}</span>
              </div>
              <div className="flex items-end justify-between">
                <span className="font-serif text-2xl font-semibold tabular-nums">
                  {avg}%
                </span>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {topics.length} ch · {totalMarks}m
                </span>
              </div>
              <ProgressBar value={avg} color={s.color} className="mt-2.5" />
              <div className="mt-2 font-mono text-[10px] text-muted-foreground tabular-nums">
                T {s.theoryMarks} · CE {s.ceMarks}
                {s.practicalMarks > 0 ? ` · P ${s.practicalMarks}` : ''}
              </div>
            </button>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="border-b bg-background/45 p-3.5">
          <SegmentedControl
            variant="pills"
            ariaLabel="Filter by subject"
            value={subjectFilter}
            onChange={setSubjectFilter}
            options={[
              { value: 'all', label: 'All subjects', testId: 'button-filter-all' },
              ...data.subjects.map((s) => ({
                value: s.id,
                label: s.name,
                color: s.color,
                testId: `button-filter-${s.id}`,
              })),
            ]}
          />
        </div>

        <div className="hidden grid-cols-[1.6fr_1fr_auto] gap-4 border-b px-5 py-2.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground lg:grid">
          <span>Chapter</span>
          <span>Progress</span>
          <span className="w-[68px]" />
        </div>

        <HoverList className="p-2">
          {filtered.map((topic) => {
            const subject = subjectMap(topic.subjectId);

            return (
              <HoverRow
                key={topic.id}
                id={topic.id}
                className="rounded-xl px-3.5 py-3"
                data-testid={`row-topic-${topic.id}`}
              >
                <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_auto] lg:items-center lg:gap-4">
                  {/* Chapter name */}
                  <div id={`chapter-${topic.id}`} className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span className="truncate">{topic.name}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{subject?.name}</span>
                    </div>
                  </div>

                  <ChapterProgress
                    status={topic.status}
                    name={topic.name}
                    onChange={(status, confidence) => patchTopic({ ...topic, status, confidence })}
                  />

                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      className="h-8 w-8 p-0"
                      onClick={() => {
                        setEditing(topic);
                        setModal('edit-topic');
                      }}
                      aria-label={`Edit ${topic.name}`}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setPendingDelete(topic)}
                      aria-label={`Delete ${topic.name}`}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </HoverRow>
            );
          })}
        </HoverList>
      </Card>

      <TopicModal
        open={modal === 'topic'}
        data={data}
        onClose={() => setModal(null)}
        onSave={(topic) => {
          update({ ...data, topics: [...data.topics, topic] });
          setModal(null);
        }}
      />
      <TopicModal
        open={modal === 'edit-topic' && Boolean(editing)}
        data={data}
        initial={editing ?? undefined}
        onClose={() => setModal(null)}
        onSave={(topic) => {
          patchTopic(topic);
          setModal(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete chapter?"
        description={
          pendingDelete
            ? `Remove "${pendingDelete.name}" from your Class ${activeClass} syllabus?`
            : ''
        }
        confirmLabel="Delete"
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          update({
            ...data,
            topics: data.topics.filter((t) => t.id !== pendingDelete.id),
          });
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

function TopicModal({
  open,
  data,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  data: ClassWorkspace;
  initial?: Topic;
  onClose: () => void;
  onSave: (topic: Topic) => void;
}) {
  const buildDefault = (): Topic =>
    initial ?? {
      id: uid('topic'),
      subjectId: data.subjects[0]?.id ?? '',
      name: '',
      importance: 'medium',
      status: 'not-started',
      confidence: 0,
      notesDone: false,
      revised: false,
      lastStudied: iso(0),
      nextReview: iso(2),
    };

  const [form, setForm] = useState<Topic>(buildDefault);

  useEffect(() => {
    if (open) setForm(buildDefault());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id]);

  return (
    <AnimatedModal
      open={open}
      title={initial ? 'Edit chapter' : 'Add a custom topic'}
      onClose={onClose}
    >
      <div className="grid gap-4">
        <Field label="Chapter / topic name">
          <Input
            autoFocus
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Important derivations"
          />
        </Field>
        <Field label="Subject">
          <MotionDropdown
            ariaLabel="Subject"
            value={form.subjectId}
            options={data.subjects.map((s) => ({
              value: s.id,
              label: s.name,
              color: s.color,
            }))}
            onChange={(subjectId) => setForm({ ...form, subjectId })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority">
            <MotionDropdown<Importance>
              ariaLabel="Priority"
              value={form.importance}
              options={IMPORTANCE_OPTIONS}
              onChange={(importance) => setForm({ ...form, importance })}
            />
          </Field>
          <Field label="Mastery" hint={`${form.confidence}%`}>
            <div className="flex h-10 items-center">
              <input
                type="range"
                min="0"
                max="100"
                step="20"
                value={form.confidence}
                onChange={(e) =>
                  setForm({ ...form, confidence: Number(e.target.value) })
                }
                className="studio-range w-full"
              />
            </div>
          </Field>
        </div>
        <Field label="Stage">
          <MotionDropdown<TopicStatus>
            ariaLabel="Stage"
            value={form.status}
            options={STATUS_OPTIONS}
            onChange={(status) => setForm({ ...form, status })}
          />
        </Field>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!form.name.trim()} onClick={() => onSave({ ...form, name: form.name.trim() })}>
            {initial ? 'Save changes' : 'Add topic'}
          </Button>
        </div>
      </div>
    </AnimatedModal>
  );
}

/* -------------------------------------------------------------------------- */
/*  Official Kerala HSE March 2027 Timetable                                  */
/* -------------------------------------------------------------------------- */

function Timetable({ activeClass }: { activeClass: ClassLevel }) {
  const [view, setView] = useState<'pcmb' | 'all'>('pcmb');
  const full = KERALA_EXAM_TIMETABLE[activeClass];
  const pcmbOnly = full.filter((e) => e.pcmbSubject);

  return (
    <div>
      <PageHeading
        eyebrow="DHSE Kerala · Official March 2027 Schedule"
        title={`Class ${activeClass} timetable`}
        description={`Official Higher Secondary ${activeClass === '11' ? 'First Year (Plus One)' : 'Second Year (Plus Two)'} public examination dates. FN = Forenoon, AN = Afternoon.`}
        action={
          <SegmentedControl<'pcmb' | 'all'>
            ariaLabel="Timetable filter"
            value={view}
            onChange={setView}
            options={[
              { value: 'pcmb', label: 'My PCMB exams' },
              { value: 'all', label: 'Full timetable' },
            ]}
          />
        }
      />

      {view === 'pcmb' ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {pcmbOnly.map((entry, idx) => {
            const next = pcmbOnly[idx + 1];
            const gap = next ? gapBetweenDays(entry.date, next.date) : null;
            const daysLeft = daysUntil(entry.date);
            return (
              <Card key={entry.slNo} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-primary tabular-nums">
                      {dateLabel(entry.date, {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <Pill tone={entry.session === 'AN' ? 'orange' : 'teal'}>
                      {entry.session}
                    </Pill>
                  </div>
                  <h2 className="mt-3 font-serif text-xl font-semibold tracking-tight">
                    {entry.pcmbSubject}
                  </h2>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {entry.day}
                    {entry.isLanguage ? ' · Language paper' : ' · Core Science'}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs tabular-nums">
                  <span className="font-medium text-foreground">
                    {entry.date < iso() ? 'Exam completed' : daysLeft === 0 ? 'Exam day' : `${daysLeft} days away`}
                  </span>
                  {gap !== null && (
                    <span className="text-muted-foreground">
                      {gap} study {gap === 1 ? 'day' : 'days'} before next
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[56px_150px_80px_1fr] gap-4 border-b bg-background/50 px-5 py-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground md:grid">
            <span>No.</span>
            <span>Date</span>
            <span>Session</span>
            <span>Subjects</span>
          </div>
          <HoverList className="p-2">
            {full.map((entry) => (
              <HoverRow
                key={entry.slNo}
                id={`tt-${entry.slNo}`}
                className="rounded-xl px-3.5 py-3"
              >
                <div className="grid gap-2 md:grid-cols-[56px_150px_80px_1fr] md:items-center md:gap-4">
                  <span className="hidden font-mono text-xs text-muted-foreground tabular-nums md:inline">
                    {entry.slNo}
                  </span>
                  <div className="flex items-center justify-between gap-2 md:block">
                    <div>
                      <div className="font-mono text-xs font-semibold tabular-nums">
                        {dateLabel(entry.date, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {entry.day}
                      </div>
                    </div>
                    <Pill
                      tone={entry.session === 'AN' ? 'orange' : 'neutral'}
                      className="md:hidden"
                    >
                      {entry.session}
                    </Pill>
                  </div>
                  <div className="hidden md:block">
                    <Pill tone={entry.session === 'AN' ? 'orange' : 'neutral'}>
                      {entry.session}
                    </Pill>
                  </div>
                  <div>
                    <div className="text-sm font-medium leading-6">
                      {entry.subjects}
                    </div>
                    {entry.pcmbSubject && (
                      <div className="mt-1">
                        <Pill tone="teal" className="px-2 py-0.5 text-[10px]">
                          Includes {entry.pcmbSubject}
                        </Pill>
                      </div>
                    )}
                  </div>
                </div>
              </HoverRow>
            ))}
          </HoverList>
        </Card>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Virtual Labs & Combined Class 11 + 12 Practical Checklist                 */
/* -------------------------------------------------------------------------- */

function VirtualLabs({
  labs,
  onUpdateLab,
}: {
  labs: Record<string, LabProgress>;
  onUpdateLab: (id: string, next: LabProgress) => void;
}) {
  const [filter, setFilter] = useState('all');
  const filtered = KERALA_LAB_EXPERIMENTS.filter(
    (e) => filter === 'all' || e.subject === filter,
  );
  const completedCount = KERALA_LAB_EXPERIMENTS.filter(
    (e) => labs[e.id]?.practiced && labs[e.id]?.record,
  ).length;
  const pct = Math.round(
    (completedCount / KERALA_LAB_EXPERIMENTS.length) * 100,
  );

  return (
    <div>
      <PageHeading
        eyebrow="Practical exams · Class 11 & 12 combined"
        title="Virtual labs"
        description="Kerala Plus Two practical exams cover experiments from both Class 11 and Class 12 together. Launch official simulations below and track each experiment."
      />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {VIRTUAL_LAB_RESOURCES.map((res) => (
          <a
            key={res.id}
            href={res.url}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring card-surface group flex flex-col justify-between rounded-2xl p-5 no-underline transition-all hover:border-primary/45"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Pill tone={res.id === 'olabs' ? 'teal' : 'neutral'}>
                  {res.tag}
                </Pill>
                <ExternalLink
                  size={15}
                  className="text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </div>
              <h2 className="mt-3.5 font-serif text-xl font-semibold text-foreground">
                {res.name}
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                {res.description}
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-primary">
              Open lab portal <ArrowRight size={12} />
            </div>
          </a>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b bg-background/45 p-4">
          <SegmentedControl
            variant="pills"
            ariaLabel="Filter experiments by subject"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All labs' },
              { value: 'Physics', label: 'Physics' },
              { value: 'Chemistry', label: 'Chemistry' },
              { value: 'Botany', label: 'Botany' },
              { value: 'Zoology', label: 'Zoology' },
            ]}
          />
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="font-medium text-muted-foreground">
              {completedCount}/{KERALA_LAB_EXPERIMENTS.length} ready
            </span>
            <ProgressBar value={pct} className="w-24" />
          </div>
        </div>

        <HoverList className="p-2">
          {filtered.map((exp) => {
            const state: LabProgress = labs[exp.id] ?? {
              practiced: false,
              record: false,
              viva: false,
            };
            return (
              <HoverRow
                key={exp.id}
                id={exp.id}
                className="rounded-xl px-3.5 py-3 sm:px-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-[200px] flex-1">
                    <div className="text-sm font-semibold">{exp.title}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{exp.subject}</span>
                      <span>·</span>
                      <span className="font-mono text-[10px] uppercase">
                        Class {exp.classLevel}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['practiced', 'Practiced'],
                        ['record', 'Record'],
                        ['viva', 'Viva'],
                      ] as const
                    ).map(([key, label]) => {
                      const checked = state[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            onUpdateLab(exp.id, {
                              ...state,
                              [key]: !checked,
                            })
                          }
                          aria-pressed={checked}
                          className={`focus-ring inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            checked
                              ? 'border-primary/40 bg-primary/12 text-primary'
                              : 'border-border bg-card text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {checked && <Check size={11} strokeWidth={2.8} />}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </HoverRow>
            );
          })}
        </HoverList>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Study Planner (Drag-to-Reorder & Streak)                                  */
/* -------------------------------------------------------------------------- */

function Planner({
  data,
  update,
}: {
  data: ClassWorkspace;
  update: (next: ClassWorkspace) => void;
}) {
  const [selectedDate, setSelectedDate] = useState(iso(0));
  const [weekAnchor, setWeekAnchor] = useState(iso(0));
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(
    null,
  );

  const dates = Array.from({ length: 7 }, (_, i) => shiftDate(weekAnchor, i - 2));
  const moveWeek = (offset: number) => {
    setWeekAnchor((date) => shiftDate(date, offset));
    setSelectedDate((date) => shiftDate(date, offset));
  };
  const sessions = data.sessions.filter((s) => s.date === selectedDate);
  const weekSessions = data.sessions.filter((s) => dates.includes(s.date));
  const planned = weekSessions.reduce((n, s) => n + s.duration, 0);
  const done = weekSessions
    .filter((s) => s.completed)
    .reduce((n, s) => n + s.duration, 0);
  const subject = (id: string) => data.subjects.find((s) => s.id === id);
  const toggle = (id: string) =>
    update({
      ...data,
      sessions: data.sessions.map((s) =>
        s.id === id ? { ...s, completed: !s.completed } : s,
      ),
    });
  const streak = computeStreak(data.sessions, data.tests);
  const reorderSelectedSessions = (reordered: StudySession[]) => {
    const others = data.sessions.filter((s) => s.date !== selectedDate);
    update({ ...data, sessions: [...others, ...reordered] });
  };

  return (
    <div>
      <PageHeading
        eyebrow="Make time visible"
        title="Study planner"
        description="A humane plan is specific enough to follow, flexible enough to forgive."
        action={
          <Button
            onClick={() => {
              setEditingSession(null);
              setModalOpen(true);
            }}
          >
            <Plus size={15} /> Add session
          </Button>
        }
      />

      <div className="mb-5 grid gap-5 lg:grid-cols-[1fr_280px]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Seven-day view
              </div>
              <div className="mt-1 text-sm font-semibold tabular-nums">
                {done} of {planned} minutes completed
              </div>
            </div>
            <div className="text-right">
              <span className="font-serif text-2xl font-semibold text-primary tabular-nums">
                {planned ? Math.round((done / planned) * 100) : 0}%
              </span>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                follow-through
              </div>
            </div>
          </div>
          <ProgressBar value={planned ? (done / planned) * 100 : 0} />
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="ghost" className="h-8 w-8 p-0" aria-label="Previous week" onClick={() => moveWeek(-7)}><ChevronLeft size={16} /></Button>
            <Button variant="ghost" className="text-xs" onClick={() => { setWeekAnchor(iso()); setSelectedDate(iso()); }}>Today</Button>
            <Button variant="ghost" className="h-8 w-8 p-0" aria-label="Next week" onClick={() => moveWeek(7)}><ChevronRight size={16} /></Button>
          </div>
          <div
            className="mt-5 grid grid-cols-7 gap-1"
            onMouseLeave={() => setHoveredDay(null)}
          >
            {dates.map((date) => {
              const ds = data.sessions.filter((s) => s.date === date);
              const complete = ds.filter((s) => s.completed).length;
              const isSelected = date === selectedDate;
              const isHovered = hoveredDay === date && !isSelected;
              return (
                <button
                  key={date}
                  type="button"
                  onMouseEnter={() => setHoveredDay(date)}
                  onClick={() => setSelectedDate(date)}
                  className={`focus-ring relative cursor-pointer rounded-xl px-1 py-2.5 text-center transition-colors duration-150 sm:px-2.5 ${
                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {isHovered && (
                    <motion.span
                      layoutId="planner-day-hover"
                      aria-hidden="true"
                      transition={SPRING_SLIDE}
                      className="pointer-events-none absolute inset-0 rounded-xl bg-surface-hover"
                    />
                  )}
                  {isSelected && (
                    <motion.span
                      layoutId="planner-day-active"
                      aria-hidden="true"
                      transition={SPRING_SLIDE}
                      className="pointer-events-none absolute inset-0 rounded-xl bg-primary shadow-sm"
                    />
                  )}
                  <div className="relative z-10 text-[10px] font-semibold uppercase opacity-65">
                    {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
                      weekday: 'short',
                    })}
                  </div>
                  <div className="relative z-10 my-1 font-serif text-lg font-semibold tabular-nums sm:text-xl">
                    {new Date(`${date}T12:00:00`).getDate()}
                  </div>
                  <div
                    className={`relative z-10 mx-auto h-1.5 w-1.5 rounded-full ${
                      complete === ds.length && ds.length > 0
                        ? 'bg-accent'
                        : ds.length > 0
                          ? isSelected
                            ? 'bg-primary-foreground/70'
                            : 'bg-primary'
                          : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Your rhythm
          </div>
          <div className="mt-2 font-serif text-3xl font-semibold tabular-nums">
            {Math.round((planned / 60) * 10) / 10}h
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            planned across this seven-day window
          </p>
          <div className="mt-5 grid gap-2.5 border-t pt-4 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Daily target</span>
              <span className="font-semibold">{data.exam.dailyHours}h</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Completed</span>
              <span className="font-semibold text-primary">
                {weekSessions.filter((s) => s.completed).length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Flame size={12} className="text-accent" /> Streak
              </span>
              <span className="font-semibold">
                {streak.current} {streak.current === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {dateLabel(selectedDate, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </div>
            <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
              {selectedDate === iso(0) ? 'Today’s sessions' : 'Planned sessions'}
            </h2>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
          </span>
        </div>

        {sessions.length === 0 ? (
          <EmptyState
            title="No sessions here yet"
            text="A focused 30 minutes is enough to keep the chain alive."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingSession(null);
                  setModalOpen(true);
                }}
              >
                <Plus size={15} /> Add session
              </Button>
            }
          />
        ) : (
          <Reorder.Group
            axis="y"
            values={sessions}
            onReorder={reorderSelectedSessions}
            className="-mx-2 grid gap-1"
          >
            {sessions.map((s) => (
              <Reorder.Item
                key={s.id}
                value={s}
                layout
                whileDrag={{
                  scale: 1.012,
                  boxShadow: '0 12px 32px -8px rgba(0,0,0,0.18)',
                  zIndex: 20,
                }}
                transition={SPRING_SLIDE}
                className="group relative rounded-xl bg-card px-3 py-3 transition-colors hover:bg-surface-hover/85"
              >
                <div
                  className={`flex flex-wrap items-center gap-3 transition-opacity duration-200 ${
                    s.completed ? 'opacity-55' : ''
                  }`}
                >
                  <span
                    className="hidden cursor-grab text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing sm:inline-flex"
                    aria-label="Drag to reorder"
                  >
                    <GripVertical size={15} />
                  </span>
                  <CheckCircle
                    checked={s.completed}
                    onClick={() => toggle(s.id)}
                    label={`Mark ${s.topic} ${
                      s.completed ? 'incomplete' : 'complete'
                    }`}
                  />
                  <div className="min-w-[160px] flex-1">
                    <div
                      className={`text-sm font-semibold ${
                        s.completed
                          ? 'line-through decoration-muted-foreground/50'
                          : ''
                      }`}
                    >
                      {s.topic}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          background:
                            subject(s.subjectId)?.color ?? 'hsl(var(--primary))',
                        }}
                      />
                      <span>{subject(s.subjectId)?.name ?? 'General'}</span>
                      <span>·</span>
                      <span>{s.type}</span>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {s.duration} min
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      className="h-8 w-8 p-0"
                      onClick={() => {
                        setEditingSession(s);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${s.topic}`}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive"
                      onClick={() =>
                        update({
                          ...data,
                          sessions: data.sessions.filter(
                            (item) => item.id !== s.id,
                          ),
                        })
                      }
                      aria-label={`Delete ${s.topic}`}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </Reorder.Item>
            ))}
          </Reorder.Group>
        )}
      </Card>

      <SessionModal
        open={modalOpen}
        data={data}
        date={selectedDate}
        initial={editingSession ?? undefined}
        onClose={() => setModalOpen(false)}
        onSave={(session) => {
          if (editingSession) {
            update({
              ...data,
              sessions: data.sessions.map((item) =>
                item.id === session.id ? session : item,
              ),
            });
          } else {
            update({ ...data, sessions: [...data.sessions, session] });
          }
          setSelectedDate(session.date);
          if (!dates.includes(session.date)) setWeekAnchor(session.date);
          setModalOpen(false);
        }}
      />
    </div>
  );
}

function SessionModal({
  open,
  data,
  date,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  data: ClassWorkspace;
  date: string;
  initial?: StudySession;
  onClose: () => void;
  onSave: (s: StudySession) => void;
}) {
  const buildDefault = (): StudySession =>
    initial ?? {
      id: uid('session'),
      date,
      subjectId: data.subjects[0]?.id ?? '',
      topic: '',
      duration: 45,
      type: 'Deep work',
      completed: false,
    };

  const [form, setForm] = useState<StudySession>(buildDefault);

  useEffect(() => {
    if (open) setForm(buildDefault());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id, date]);

  return (
    <AnimatedModal
      open={open}
      title={initial ? 'Edit study session' : 'Add a study session'}
      onClose={onClose}
    >
      <div className="grid gap-4">
        <Field label="Topic or focus">
          <Input
            autoFocus
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            placeholder="What will you work on?"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date">
            <Input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </Field>
          <Field label="Subject">
            <MotionDropdown
              ariaLabel="Subject"
              value={form.subjectId}
              options={data.subjects.map((s) => ({
                value: s.id,
                label: s.name,
                color: s.color,
              }))}
              onChange={(subjectId) => setForm({ ...form, subjectId })}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duration (min)">
            <Input
              type="number"
              min="10"
              step="5"
              value={form.duration}
              onChange={(e) =>
                setForm({ ...form, duration: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Session type">
            <MotionDropdown<SessionType>
              ariaLabel="Session type"
              value={form.type}
              options={SESSION_TYPE_OPTIONS}
              onChange={(type) => setForm({ ...form, type })}
            />
          </Field>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!form.topic.trim() || !isCalendarDate(form.date) || !Number.isFinite(form.duration) || form.duration < 10}
            onClick={() => onSave({ ...form, topic: form.topic.trim() })}
          >
            {initial ? 'Save changes' : 'Add session'}
          </Button>
        </div>
      </div>
    </AnimatedModal>
  );
}

/* -------------------------------------------------------------------------- */
/*  Practice Tests                                                            */
/* -------------------------------------------------------------------------- */

function Tests({
  data,
  update,
}: {
  data: ClassWorkspace;
  update: (next: ClassWorkspace) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const sorted = [...data.tests].reverse().sort((a, b) => b.date.localeCompare(a.date));
  const chronological = [...sorted].reverse();
  const maxScore = Math.max(
    ...data.tests.map((t) => (t.score / t.total) * 100),
    100,
  );
  const average = data.tests.length
    ? Math.round(
        data.tests.reduce((n, t) => n + (t.score / t.total) * 100, 0) /
          data.tests.length,
      )
    : 0;
  const totalMistakes = data.tests.reduce(
    (n, t) => n + t.mistakes.length,
    0,
  );
  const allMistakes = data.tests
    .flatMap((t) => t.mistakes.map((m) => ({ ...m, test: t.name })))
    .slice(0, 5);

  return (
    <div>
      <PageHeading
        eyebrow="Proof, not vibes"
        title="Practice tests"
        description="Log model exams and unit tests, then track mistakes to fix before finals."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Log result
          </Button>
        }
      />

      <div className="mb-5 grid gap-5 sm:grid-cols-2 md:grid-cols-3">
        <Card className="p-5">
          <div className="text-xs font-medium text-muted-foreground">
            Average accuracy
          </div>
          <div className="mt-2 font-serif text-4xl font-semibold tabular-nums tracking-tight">
            {average}%
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-primary">
            <TrendingUp size={13} />
            {data.tests.length ? 'Across logged tests' : 'No results yet'}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-muted-foreground">
            Latest result
          </div>
          <div className="mt-2 font-serif text-4xl font-semibold tabular-nums tracking-tight">
            {sorted[0]
              ? Math.round((sorted[0].score / sorted[0].total) * 100)
              : 0}
            %
          </div>
          <div className="mt-1 truncate text-xs text-muted-foreground">
            {sorted[0]?.name ?? 'No tests yet'}
          </div>
        </Card>
        <Card className="p-5 sm:col-span-2 md:col-span-1">
          <div className="text-xs font-medium text-muted-foreground">
            Mistakes to revisit
          </div>
          <div className="mt-2 font-serif text-4xl font-semibold tabular-nums tracking-tight">
            {totalMistakes}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Across {data.tests.length}{' '}
            {data.tests.length === 1 ? 'test' : 'tests'}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.8fr]">
        <Card className="p-6">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Trendline
              </div>
              <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
                Accuracy over time
              </h2>
            </div>
            <Pill tone="teal">Target {data.exam.targetScore || 0}%</Pill>
          </div>
          {chronological.length === 0 ? (
            <EmptyState
              title="No trendline yet"
              text="Log a couple of model exams or unit tests to see progress."
            />
          ) : (
            <div className="relative flex h-52 items-end gap-3 border-b border-l border-border/80 px-3 pt-6">
              {chronological.map((test, index) => {
                const score = (test.score / test.total) * 100;
                const heightPct = Math.max(8, (score / maxScore) * 86);
                const hitTarget =
                  data.exam.targetScore > 0 && score >= data.exam.targetScore;
                return (
                  <div
                    key={test.id}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${heightPct}%` }}
                      transition={{
                        duration: 0.55,
                        delay: index * 0.05,
                        ease: EASE_OUT_EXPO,
                      }}
                      className={`relative w-full max-w-[52px] rounded-t-lg transition-colors ${
                        hitTarget
                          ? 'bg-primary group-hover:brightness-110'
                          : 'bg-primary/70 group-hover:bg-primary'
                      }`}
                    >
                      <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border bg-popover px-1.5 py-0.5 font-mono text-[10px] font-medium text-popover-foreground opacity-0 shadow-sm transition-all duration-150 group-hover:-translate-y-0.5 group-hover:opacity-100 tabular-nums">
                        {Math.round(score)}%
                      </span>
                    </motion.div>
                    <span className="w-16 truncate text-center text-[10px] text-muted-foreground">
                      {dateLabel(test.date, { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Error bank
            </div>
            <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
              Recent mistakes
            </h2>
          </div>
          {allMistakes.length === 0 ? (
            <EmptyState
              title="Clean sheet"
              text="Log a test and record the mistakes worth revisiting."
            />
          ) : (
            <HoverList className="-mx-2 grid gap-0.5">
              {allMistakes.map((m) => (
                <HoverRow
                  key={m.id}
                  id={m.id}
                  className="rounded-xl px-3 py-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="truncate text-sm font-semibold">
                      {m.topic}
                    </div>
                    <Pill tone={m.type === 'Concept gap' ? 'red' : 'orange'}>
                      {m.type}
                    </Pill>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {m.note}
                  </p>
                </HoverRow>
              ))}
            </HoverList>
          )}
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="border-b p-6">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Test history
          </div>
          <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
            Every attempt counts
          </h2>
        </div>
        {sorted.length === 0 ? (
          <EmptyState
            title="No test results yet"
            text="Your first result gives the trendline somewhere to start."
            action={
              <Button onClick={() => setModalOpen(true)}>
                <Plus size={15} /> Log a result
              </Button>
            }
          />
        ) : (
          <HoverList className="p-2">
            {sorted.map((test) => {
              const percentage = Math.round((test.score / test.total) * 100);
              const hitTarget =
                data.exam.targetScore > 0 && percentage >= data.exam.targetScore;
              return (
                <HoverRow
                  key={test.id}
                  id={test.id}
                  className="rounded-xl px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-4">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-semibold tabular-nums ${
                        hitTarget
                          ? 'bg-primary/12 text-primary'
                          : 'bg-accent/18 text-accent-foreground dark:text-accent'
                      }`}
                    >
                      {percentage}%
                    </div>
                    <div className="min-w-[160px] flex-1">
                      <div className="text-sm font-semibold">{test.name}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {dateLabel(test.date, {
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}{' '}
                        · {test.subject}
                      </div>
                    </div>
                    <div className="hidden text-right sm:block tabular-nums">
                      <div className="font-mono text-sm font-semibold">
                        {test.score}/{test.total}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {test.duration} min
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive"
                      onClick={() =>
                        update({
                          ...data,
                          tests: data.tests.filter((t) => t.id !== test.id),
                        })
                      }
                      aria-label={`Delete ${test.name}`}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </HoverRow>
              );
            })}
          </HoverList>
        )}
      </Card>

      <TestModal
        open={modalOpen}
        subjects={data.subjects}
        onClose={() => setModalOpen(false)}
        onSave={(test) => {
          update({ ...data, tests: [...data.tests, test] });
          setModalOpen(false);
        }}
      />
    </div>
  );
}

function TestModal({
  open,
  subjects,
  onClose,
  onSave,
}: {
  open: boolean;
  subjects: Subject[];
  onClose: () => void;
  onSave: (test: TestResult) => void;
}) {
  const emptyForm = () => ({
    name: '',
    date: iso(0),
    score: 0,
    total: 60,
    duration: 120,
    subject: 'All subjects',
    mistakeTopic: '',
    mistakeType: 'Concept gap',
    mistakeNote: '',
  });
  const [form, setForm] = useState(emptyForm);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);

  useEffect(() => {
    if (open) {
      setForm(emptyForm());
      setMistakes([]);
    }
  }, [open]);

  const addMistake = () => {
    if (!form.mistakeTopic.trim()) return;
    setMistakes((prev) => [
      ...prev,
      {
        id: uid('mistake'),
        topic: form.mistakeTopic.trim(),
        type: form.mistakeType,
        note:
          form.mistakeNote.trim() ||
          'Review this question type before the next test.',
      },
    ]);
    setForm({ ...form, mistakeTopic: '', mistakeNote: '' });
  };

  return (
    <AnimatedModal
      open={open}
      title="Log a practice result"
      onClose={onClose}
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
          <Field label="Test name">
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Physics Model Exam 1"
            />
          </Field>
          <Field label="Date">
            <Input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Score">
            <Input
              type="number"
              min="0"
              value={form.score}
              onChange={(e) =>
                setForm({ ...form, score: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Out of">
            <Input
              type="number"
              min="1"
              value={form.total}
              onChange={(e) =>
                setForm({ ...form, total: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Duration (min)">
            <Input
              type="number"
              min="1"
              value={form.duration}
              onChange={(e) =>
                setForm({ ...form, duration: Number(e.target.value) })
              }
            />
          </Field>
        </div>
        <Field label="Subject">
          <MotionDropdown
            ariaLabel="Subject"
            value={form.subject}
            options={[
              { value: 'All subjects', label: 'All subjects' },
              ...subjects.map((s) => ({
                value: s.name,
                label: s.name,
                color: s.color,
              })),
            ]}
            onChange={(subject) => setForm({ ...form, subject })}
          />
        </Field>
        <div className="rounded-xl border bg-background/55 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="text-sm font-semibold">Mistakes to revisit</div>
            <Pill tone="orange">{mistakes.length} logged</Pill>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_144px]">
            <Input
              value={form.mistakeTopic}
              onChange={(e) =>
                setForm({ ...form, mistakeTopic: e.target.value })
              }
              placeholder="Topic"
            />
            <MotionDropdown
              ariaLabel="Mistake type"
              value={form.mistakeType}
              options={MISTAKE_TYPE_OPTIONS}
              onChange={(mistakeType) => setForm({ ...form, mistakeType })}
            />
          </div>
          <Input
            className="mt-2"
            value={form.mistakeNote}
            onChange={(e) => setForm({ ...form, mistakeNote: e.target.value })}
            placeholder="What happened? (optional)"
          />
          <Button
            variant="secondary"
            className="mt-2.5 w-full"
            onClick={addMistake}
            disabled={!form.mistakeTopic.trim()}
          >
            <Plus size={14} /> Add mistake
          </Button>
          {mistakes.length > 0 && (
            <div className="mt-3 grid gap-1.5">
              {mistakes.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold">{m.topic}</span>
                    <span className="ml-2 text-muted-foreground">{m.type}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setMistakes((prev) => prev.filter((x) => x.id !== m.id))
                    }
                    className="cursor-pointer rounded p-0.5 text-muted-foreground hover:text-destructive"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!form.name.trim() || !isCalendarDate(form.date) || !Number.isFinite(form.score) ||
              !Number.isFinite(form.total) || !Number.isFinite(form.duration) ||
              form.score < 0 || form.total < 1 || form.score > form.total || form.duration < 1}
            onClick={() =>
              onSave({
                id: uid('test'),
                date: form.date,
                name: form.name.trim(),
                score: form.score,
                total: form.total,
                duration: form.duration,
                subject: form.subject,
                mistakes,
              })
            }
          >
            Save result
          </Button>
        </div>
      </div>
    </AnimatedModal>
  );
}

/* -------------------------------------------------------------------------- */
/*  Settings                                                                  */
/* -------------------------------------------------------------------------- */

function SettingsPage({
  wallpaper,
  onWallpaper,
  root,
  activeClass,
  data,
  onSaveSettings,
  onResetClass,
  onResetAll,
  onImportRoot,
  theme,
  onSetTheme,
}: {
  wallpaper: Wallpaper | null;
  onWallpaper: (value: Wallpaper | null) => boolean;
  root: RootState;
  activeClass: ClassLevel;
  data: ClassWorkspace;
  onSaveSettings: (name: string, exam: Exam) => void;
  onResetClass: (level: ClassLevel) => void;
  onResetAll: () => void;
  onImportRoot: (next: RootState) => void;
  theme: Theme;
  onSetTheme: (next: Theme) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<'11' | '12' | 'all' | null>(
    null,
  );
  const [exam, setExam] = useState(data.exam);
  const [name, setName] = useState(root.profile.name);

  useEffect(() => {
    setExam(data.exam);
    setName(root.profile.name);
  }, [data.exam, root.profile.name, activeClass]);

  const save = () => {
    if (!isCalendarDate(exam.date) || !exam.title.trim() || !Number.isFinite(exam.targetScore) || exam.targetScore < 1 || exam.targetScore > 100) {
      setSettingsError('Enter an exam title, a valid date, and a target score from 1 to 100.');
      return;
    }
    setSettingsError('');
    onSaveSettings(name.trim(), exam);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(root, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'subzero-kerala-pcmb-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = (file?: File) => {
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!isWorkspaceBackup(parsed)) throw new Error('Invalid backup');
        onImportRoot(normalizeRoot(parsed));
        setSaved(true);
        window.setTimeout(() => setSaved(false), 2200);
      } catch {
        setImportError('That file does not look like valid Subzero JSON.');
      }
    };
    reader.onerror = () => setImportError('The selected file could not be read.');
    reader.readAsText(file);
  };

  return (
    <div>
      <PageHeading
        eyebrow={`Class ${activeClass} settings`}
        title="Settings"
        description="Manage your profile, exam date, appearance, backups, and per-class resets."
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-5">
          <Card className="p-6">
            <div className="mb-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Profile & Exam
              </div>
              <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
                Class {activeClass} details
              </h2>
            </div>

            <div className="grid gap-4">
              <Field label="Your name">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </Field>
              <Field label="Exam title">
                <Input
                  value={exam.title}
                  onChange={(e) => setExam({ ...exam, title: e.target.value })}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Exam date">
                  <Input
                    type="date"
                    value={exam.date}
                    onChange={(e) => setExam({ ...exam, date: e.target.value })}
                  />
                </Field>
                <Field label="Target score" hint="Percent">
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={exam.targetScore || ''}
                    onChange={(e) =>
                      setExam({ ...exam, targetScore: Number(e.target.value) })
                    }
                  />
                </Field>
              </div>
              <Field
                label="Daily study target"
                hint={`${exam.dailyHours}h per day`}
              >
                <div className="flex h-8 items-center">
                  <input
                    type="range"
                    min="0.5"
                    max="10"
                    step="0.5"
                    value={exam.dailyHours}
                    onChange={(e) =>
                      setExam({ ...exam, dailyHours: Number(e.target.value) })
                    }
                    className="studio-range w-full"
                  />
                </div>
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <span
                  className={`text-xs font-medium ${
                    saved ? 'text-primary' : 'text-muted-foreground'
                  }`}
                >
                  {saved ? 'Changes saved locally' : 'Click save to apply'}
                </span>
                <Button onClick={save}>
                  {saved ? <CircleCheck size={15} /> : <Check size={15} />}
                  {saved ? 'Saved' : 'Save changes'}
                </Button>
              </div>
              {settingsError && <p role="alert" className="text-xs text-destructive">{settingsError}</p>}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Appearance
                </div>
                <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight">
                  Color theme
                </h2>
              </div>
              <SegmentedControl<Theme>
                ariaLabel="Theme"
                value={theme}
                onChange={(next) => onSetTheme(next)}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </div>
            <div className="mt-5 border-t pt-5">
              <WallpaperSettings value={wallpaper} onSave={onWallpaper} />
            </div>
          </Card>

          <Card className="p-6">
            <div className="mb-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Backup
              </div>
              <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight">
                Export or restore
              </h2>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" onClick={exportData}>
                <ArrowDownToLine size={15} /> Export JSON
              </Button>
              <Button
                variant="secondary"
                onClick={() => fileInput.current?.click()}
              >
                <ArrowUpFromLine size={15} /> Import JSON
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  importData(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            {importError && (
              <p className="mt-3 text-xs font-medium text-destructive">
                {importError}
              </p>
            )}
          </Card>
        </div>

        <Card className="h-fit border-destructive/25 p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <RotateCcw size={18} />
          </div>
          <h2 className="mt-4 font-serif text-xl font-semibold tracking-tight">
            Reset progress
          </h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Reset just one class without touching the other, or wipe everything back to the starter screen.
          </p>
          <div className="mt-5 grid gap-2">
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setResetTarget('11')}
            >
              Reset Class 11 only
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setResetTarget('12')}
            >
              Reset Class 12 only
            </Button>
            <Button
              variant="danger"
              className="mt-1 w-full"
              onClick={() => setResetTarget('all')}
            >
              Clear all data
            </Button>
          </div>
          <div className="mt-3 flex items-start gap-2 text-[11px] leading-4 text-muted-foreground">
            <CircleAlert size={13} className="mt-0.5 shrink-0 text-destructive" />
            <span>Baked-in NCERT chapters stay intact when resetting a class.</span>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(resetTarget)}
        title={
          resetTarget === 'all'
            ? 'Clear all workspace data?'
            : `Reset Class ${resetTarget} progress?`
        }
        description={
          resetTarget === 'all'
            ? 'This removes progress for both Class 11 and Class 12, labs, and returns to the class picker.'
            : `This resets all chapter progress, sessions, and tests for Class ${resetTarget} only.`
        }
        confirmLabel={
          resetTarget === 'all' ? 'Clear everything' : `Reset Class ${resetTarget}`
        }
        onClose={() => setResetTarget(null)}
        onConfirm={() => {
          if (resetTarget === 'all') {
            onResetAll();
          } else if (resetTarget) {
            onResetClass(resetTarget);
          }
          setResetTarget(null);
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Confirm Dialog                                                            */
/* -------------------------------------------------------------------------- */

function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <AnimatedModal open={open} title={title} onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </AnimatedModal>
  );
}

/* -------------------------------------------------------------------------- */
/*  Soft Top-to-Bottom Linear Gradient Theme Transition                       */
/* -------------------------------------------------------------------------- */

function applyThemeWithGradient(next: Theme, setTheme: (t: Theme) => void, origin?: { x: number; y: number }) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>;
    };
  };

  if (!doc.startViewTransition || prefersReduced) {
    setTheme(next);
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  document.documentElement.style.setProperty('--theme-x', `${x}px`);
  document.documentElement.style.setProperty('--theme-y', `${y}px`);
  const transition = doc.startViewTransition(() => {
    flushSync(() => {
      setTheme(next);
    });
    document.documentElement.classList.toggle('dark', next === 'dark');
  });
  void transition.ready.catch(() => { /* Transition was skipped. */ });
}

/* -------------------------------------------------------------------------- */
/*  Router & Root App                                                         */
/* -------------------------------------------------------------------------- */

function Router({
  root,
  setRoot,
  theme,
  onSetTheme,
  wallpaper,
  onWallpaper,
}: {
  root: RootState;
  setRoot: (next: RootState) => void;
  theme: Theme;
  onSetTheme: (next: Theme, origin?: { x: number; y: number }) => void;
  wallpaper: Wallpaper | null;
  onWallpaper: (value: Wallpaper | null) => boolean;
}) {
  const [location, setLocation] = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);
  const [focusTopic, setFocusTopic] = useState<{ id: string } | null>(null);

  const activeClass = root.activeClass;
  const activeData = root.classes[activeClass];

  const updateClass = (next: ClassWorkspace) =>
    setRoot({
      ...root,
      classes: { ...root.classes, [activeClass]: next },
    });

  const switchClass = (level: ClassLevel) =>
    setRoot({ ...root, activeClass: level });

  const updateLab = (id: string, next: LabProgress) =>
    setRoot({
      ...root,
      labs: { ...root.labs, [id]: next },
    });

  // Silent keyboard navigation kept functional (no UI shortcut badges)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (inEditable) return;

      if (e.altKey && e.key >= '1' && e.key <= '7') {
        const idx = Number(e.key) - 1;
        if (navItems[idx]) {
          e.preventDefault();
          setLocation(navItems[idx].href);
        }
      } else if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        onSetTheme(theme === 'dark' ? 'light' : 'dark');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const commandItems: CommandItem[] = [
    ...navItems.map(({ href, label, icon: Icon }) => ({
      id: `nav-${href}`,
      label: `Go to ${label}`,
      group: 'Navigation',
      icon: <Icon size={15} />,
      onSelect: () => setLocation(href),
    })),
    {
      id: 'switch-class',
      label: `Switch to Class ${activeClass === '11' ? '12' : '11'}`,
      group: 'Quick actions',
      icon: <GraduationCap size={15} />,
      onSelect: () => switchClass(activeClass === '11' ? '12' : '11'),
    },
    {
      id: 'action-theme',
      label:
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
      group: 'Quick actions',
      icon: <SunMoon size={15} />,
      onSelect: () => onSetTheme(theme === 'dark' ? 'light' : 'dark'),
    },
    ...activeData.topics.map((t) => ({
      id: `topic-${t.id}`,
      label: t.name,
      group: `Class ${activeClass} chapters`,
      hint: `${t.confidence}%`,
      keywords: activeData.subjects.find((s) => s.id === t.subjectId)?.name,
      icon: <BookOpen size={14} />,
      onSelect: () => {
        setFocusTopic({ id: t.id });
        setLocation('/syllabus');
      },
    })),
  ];

  if (!root.onboarded) {
    return (
      <StarterScreen
        initialName={root.profile.name}
        theme={theme}
        onToggleTheme={(origin) =>
          onSetTheme(theme === 'dark' ? 'light' : 'dark', origin)
        }
        onStart={(level, name, examDate) => {
          const targetWs = root.classes[level];
          setRoot({
            ...root,
            onboarded: true,
            activeClass: level,
            profile: { name },
            classes: {
              ...root.classes,
              [level]: examDate
                ? { ...targetWs, exam: { ...targetWs.exam, date: examDate } }
                : targetWs,
            },
          });
        }}
      />
    );
  }

  return (
    <Shell
      root={root}
      activeClass={activeClass}
      onSwitchClass={switchClass}
      theme={theme}
      onToggleTheme={(origin) =>
        onSetTheme(theme === 'dark' ? 'light' : 'dark', origin)
      }
      onOpenCommand={() => setCommandOpen(true)}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeClass}-${location}`}
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <Switch location={location}>
            <Route path="/">
              {() => (
                <Overview
                  profileName={root.profile.name}
                  activeClass={activeClass}
                  data={activeData}
                  labs={root.labs}
                  update={updateClass}
                />
              )}
            </Route>
            <Route path="/syllabus">
              {() => (
                <Syllabus
                  activeClass={activeClass}
                  data={activeData}
                  update={updateClass}
                  focusTopic={focusTopic}
                  onFocusHandled={() => setFocusTopic(null)}
                />
              )}
            </Route>
            <Route path="/timetable">
              {() => <Timetable activeClass={activeClass} />}
            </Route>
            <Route path="/labs">
              {() => <VirtualLabs labs={root.labs} onUpdateLab={updateLab} />}
            </Route>
            <Route path="/planner">
              {() => <Planner data={activeData} update={updateClass} />}
            </Route>
            <Route path="/tests">
              {() => <Tests data={activeData} update={updateClass} />}
            </Route>
            <Route path="/settings">
              {() => (
                <SettingsPage
                  wallpaper={wallpaper}
                  onWallpaper={onWallpaper}
                  root={root}
                  activeClass={activeClass}
                  data={activeData}
                  onSaveSettings={(name, exam) =>
                    setRoot({
                      ...root,
                      profile: { name },
                      classes: { ...root.classes, [activeClass]: { ...activeData, exam } },
                    })
                  }
                  onResetClass={(level) =>
                    setRoot({
                      ...root,
                      classes: {
                        ...root.classes,
                        [level]: seedClassWorkspace(level),
                      },
                    })
                  }
                  onResetAll={() => {
                    localStorage.removeItem(STORAGE_KEY);
                    setRoot(emptyRoot());
                  }}
                  onImportRoot={(next) => setRoot({ ...next, onboarded: true })}
                  theme={theme}
                  onSetTheme={onSetTheme}
                />
              )}
            </Route>
            <Route component={NotFound} />
          </Switch>
        </motion.div>
      </AnimatePresence>
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        items={commandItems}
      />
    </Shell>
  );
}

function App() {
  const [root, setRoot] = useState<RootState>(loadRoot);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [wallpaper, setWallpaper] = useState<Wallpaper | null>(loadWallpaper);
  useEffect(() => applyImagePalette(wallpaper?.src), [wallpaper?.src]);

  const saveWallpaper = (value: Wallpaper | null) => {
    try {
      if (value) localStorage.setItem(WALLPAPER_KEY, JSON.stringify(value));
      else localStorage.removeItem(WALLPAPER_KEY);
      setWallpaper(value);
      return true;
    } catch { return false; }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(root));
    } catch {
      /* ignore */
    }
  }, [root]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const handleSetTheme = (next: Theme, origin?: { x: number; y: number }) => {
    if (next === theme) return;
    applyThemeWithGradient(next, setTheme, origin);
  };

  return (
    <MotionConfig reducedMotion="user">
      {theme === 'light' && wallpaper && (
        <div className="wallpaper-layer" aria-hidden="true">
          <img className={wallpaper.portrait ? 'wallpaper-landscape' : undefined} src={wallpaper.src} alt="" style={{
            objectPosition: `${wallpaper.x}% ${wallpaper.y}%`,
            transform: `scale(${wallpaper.zoom})`,
            transformOrigin: `${wallpaper.x}% ${wallpaper.y}%`,
          }} />
          {wallpaper.portrait && <img className="wallpaper-portrait" src={wallpaper.portrait.src} alt="" style={{
            objectPosition: `${wallpaper.portrait.x}% ${wallpaper.portrait.y}%`,
            transform: `scale(${wallpaper.portrait.zoom})`,
            transformOrigin: `${wallpaper.portrait.x}% ${wallpaper.portrait.y}%`,
          }} />}
        </div>
      )}
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <ErrorBoundary resetKey={window.location.pathname}>
              <Router
                wallpaper={wallpaper}
                onWallpaper={saveWallpaper}
                root={root}
                setRoot={setRoot}
                theme={theme}
                onSetTheme={handleSetTheme}
              />
            </ErrorBoundary>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
