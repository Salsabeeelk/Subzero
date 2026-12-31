import { z } from 'zod/v4';
import { safeLabUrl } from './lab-resources';

export const isCalendarDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const date = z.string().refine(isCalendarDate);
const number = z.number().finite();
const id = z.string().min(1);
const subject = z.object({
  id, name: z.string().min(1), color: z.string(),
  theoryMarks: number.nonnegative(), ceMarks: number.nonnegative(), practicalMarks: number.nonnegative(),
});
const topic = z.object({
  id, subjectId: id, name: z.string().min(1),
  importance: z.enum(['high', 'medium', 'low']),
  status: z.enum(['not-started', 'learning', 'practicing', 'strong']),
  confidence: number.min(0).max(100),
  notesDone: z.boolean(), revised: z.boolean(),
  lastStudied: date, nextReview: date,
});
const session = z.object({
  id, date, subjectId: id, topic: z.string().min(1), duration: number.positive(),
  type: z.enum(['Deep work', 'Review', 'Practice', 'Mock test']), completed: z.boolean(),
});
const mistake = z.object({ id, topic: z.string(), type: z.string(), note: z.string() });
const test = z.object({
  id, date, name: z.string().min(1), score: number.nonnegative(), total: number.positive(),
  duration: number.positive(), subject: z.string(), mistakes: z.array(mistake),
}).refine((result) => result.score <= result.total);
const workspace = z.object({
  exam: z.object({ title: z.string(), date, targetScore: number.min(1).max(100), dailyHours: number.positive() }),
  subjects: z.array(subject).min(1), topics: z.array(topic), sessions: z.array(session), tests: z.array(test),
}).refine((data) => {
  const subjectIds = new Set(data.subjects.map((item) => item.id));
  const uniqueIds = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length;
  return uniqueIds(data.subjects) && uniqueIds(data.topics) && uniqueIds(data.sessions) && uniqueIds(data.tests)
    && data.topics.every((item) => subjectIds.has(item.subjectId))
    && data.sessions.every((item) => subjectIds.has(item.subjectId));
});

const backup = z.object({
  onboarded: z.boolean(), activeClass: z.enum(['11', '12']), profile: z.object({ name: z.string() }),
  classes: z.object({ '11': workspace, '12': workspace }),
  labs: z.record(z.string(), z.object({ practiced: z.boolean(), record: z.boolean(), viva: z.boolean() })),
  labResources: z.array(z.object({ id, name: z.string().trim().min(1).max(100), url: z.string().refine((url) => !!safeLabUrl(url)) })).optional(),
});

export const isWorkspaceBackup = (value: unknown): boolean => backup.safeParse(value).success;
