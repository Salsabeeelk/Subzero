import assert from 'node:assert/strict';
import test from 'node:test';
import { isCalendarDate, isWorkspaceBackup } from './workspace-validation.ts';

const workspace = () => ({
  exam: { title: 'Public exam', date: '2027-03-08', targetScore: 90, dailyHours: 3 },
  subjects: [{ id: 'physics', name: 'Physics', color: '#123456', theoryMarks: 60, ceMarks: 20, practicalMarks: 20 }],
  topics: [{ id: 'chapter-1', subjectId: 'physics', name: 'Motion', importance: 'high', status: 'learning', confidence: 33,
    notesDone: false, pyqDone: false, revised: false, lastStudied: '2026-12-30', nextReview: '2027-01-01' }],
  sessions: [{ id: 'session-1', date: '2026-12-30', subjectId: 'physics', topic: 'Motion', duration: 45, type: 'Review', completed: true }],
  tests: [{ id: 'test-1', date: '2026-12-30', name: 'Unit test', score: 8, total: 10, duration: 30, subject: 'Physics', mistakes: [] }],
});

const backup = () => ({
  onboarded: true, activeClass: '12', profile: { name: 'Student' },
  classes: { '11': workspace(), '12': workspace() }, labs: {},
});

test('calendar dates reject invalid days and accept leap days', () => {
  assert.equal(isCalendarDate('2028-02-29'), true);
  for (const value of ['', '2027-02-29', '2027-13-01', '2027-3-08']) assert.equal(isCalendarDate(value), false);
});

test('backups accept valid workspaces, including an empty syllabus', () => {
  const data = backup();
  assert.equal(isWorkspaceBackup(data), true);
  data.classes['11'].topics = [];
  assert.equal(isWorkspaceBackup(data), true);
});

test('backups reject malformed data, invalid scores and broken references', () => {
  assert.equal(isWorkspaceBackup({}), false);
  const score = backup();
  score.classes['12'].tests[0].score = 11;
  assert.equal(isWorkspaceBackup(score), false);
  const reference = backup();
  reference.classes['12'].sessions[0].subjectId = 'missing';
  assert.equal(isWorkspaceBackup(reference), false);
  const duplicate = backup();
  duplicate.classes['12'].topics.push(duplicate.classes['12'].topics[0]);
  assert.equal(isWorkspaceBackup(duplicate), false);
});
