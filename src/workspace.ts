import { type Column, type CourseData } from './grades';
import { detectMe, type PersonalCourse, type PersonalGrades } from './personal';

export interface IncomingCourse extends CourseData {
  modifiedAt: number;
}

export interface StoredCourse extends PersonalCourse {
  modifiedAt: number;
}

export const storageKey = 'unimetis-statistics.courses.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isPersonal(value: unknown) {
  return isRecord(value) && (value.mode === 'row' || value.mode === 'manual')
    && (value.row === null || Number.isInteger(value.row))
    && typeof value.final === 'string' && isRecord(value.scores)
    && Object.values(value.scores).every((score) => typeof score === 'string');
}

function isStoredCourse(value: unknown): value is StoredCourse {
  return isRecord(value) && Number.isInteger(value.id)
    && typeof value.name === 'string' && typeof value.filename === 'string'
    && typeof value.modifiedAt === 'number' && Number.isFinite(value.modifiedAt)
    && (value.credits === undefined || typeof value.credits === 'string')
    && (value.personal === undefined || isPersonal(value.personal))
    && Array.isArray(value.columns) && value.columns.every((column: unknown) =>
      isRecord(column) && Number.isInteger(column.index) && typeof column.name === 'string'
      && typeof column.group === 'string' && Number.isInteger(column.item) && Number.isInteger(column.items)
      && (column.weight === null || typeof column.weight === 'number')
      && (column.kind === 'assessment' || column.kind === 'retake' || column.kind === 'final' || column.kind === 'additional'),
    )
    && Array.isArray(value.students) && value.students.every((student: unknown) =>
      isRecord(student) && Number.isInteger(student.row) && typeof student.name === 'string'
      && Array.isArray(student.values) && student.values.every((grade: unknown) => grade === null || typeof grade === 'string' || typeof grade === 'number')
      && (student.final === null || student.final === 'passed' || student.final === 'failed'
        || (typeof student.final === 'number' && student.final >= 0 && student.final <= 10)),
    );
}

export function readStoredCourses(raw: string | null): StoredCourse[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isStoredCourse)) throw new Error('Invalid saved courses.');
  return parsed;
}

function courseKey(name: string) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function sameGrades(a: CourseData, b: CourseData) {
  return JSON.stringify([a.columns, a.students]) === JSON.stringify([b.columns, b.students]);
}

function assessmentKey(column: Column) {
  return JSON.stringify([column.group, column.kind, column.item, column.items, column.weight]);
}

function remapPersonal(previous: StoredCourse, next: StoredCourse): PersonalGrades | undefined {
  if (!previous.personal) return undefined;
  const scores: Record<number, string> = {};
  const keys = next.columns.map(assessmentKey);
  const previousKeys = previous.columns.map(assessmentKey);
  next.columns.forEach((column, position) => {
    if (column.kind !== 'assessment') return;
    const key = keys[position];
    const oldPosition = previousKeys.indexOf(key);
    if (oldPosition === -1 || previousKeys.lastIndexOf(key) !== oldPosition || keys.indexOf(key) !== keys.lastIndexOf(key)) return;
    const score = previous.personal?.scores[previous.columns[oldPosition].index];
    if (score !== undefined) scores[column.index] = score;
  });
  return { ...previous.personal, row: detectMe(next)?.row ?? null, scores };
}

export function mergeExports(current: StoredCourse[], incoming: IncomingCourse[]) {
  const byName = new Map(current.map((course) => [courseKey(course.name), course]));
  const added = new Set<number>();
  const updated = new Set<number>();
  const needsRow = new Set<number>();
  let nextId = current.reduce((max, { id }) => Math.max(max, id), 0) + 1;
  let duplicates = 0;
  let older = 0;
  let changed = false;

  for (const candidate of incoming) {
    const key = courseKey(candidate.name);
    const previous = byName.get(key);
    if (!previous) {
      const course = { ...candidate, id: nextId++ };
      byName.set(key, course);
      added.add(course.id);
      changed = true;
      continue;
    }

    if (sameGrades(previous, candidate)) {
      duplicates += 1;
      if (candidate.modifiedAt > previous.modifiedAt) {
        byName.set(key, { ...previous, modifiedAt: candidate.modifiedAt });
        changed = true;
      }
      continue;
    }
    if (candidate.modifiedAt < previous.modifiedAt) {
      older += 1;
      continue;
    }

    const replacement = { ...candidate, id: previous.id, credits: previous.credits };
    const personal = remapPersonal(previous, replacement);
    const oldRow = previous.personal ? previous.personal.row : detectMe(previous)?.row;
    if ((oldRow != null || needsRow.has(previous.id)) && (previous.personal?.mode ?? 'row') === 'row' && !detectMe(replacement)) {
      needsRow.add(previous.id);
    } else {
      needsRow.delete(previous.id);
    }
    byName.set(key, { ...replacement, personal });
    if (!added.has(previous.id)) updated.add(previous.id);
    changed = true;
  }

  return { courses: Array.from(byName.values()), added: [...added], updated: [...updated], needsRow: needsRow.size, older, duplicates, changed };
}
