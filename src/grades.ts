export type Grade = number | string | null;
export type PassFail = 'passed' | 'failed';
export type FinalGrade = number | PassFail | null;
export type ColumnKind = 'assessment' | 'retake' | 'final' | 'additional';
export const PASSING_GRADE = 5;

export interface Column {
  index: number;
  name: string;
  group: string;
  weight: number | null;
  item: number;
  items: number;
  kind: ColumnKind;
}

export interface Student {
  row: number;
  name: string;
  values: Grade[];
  final: FinalGrade;
}

export interface CourseData {
  name: string;
  filename: string;
  columns: Column[];
  students: Student[];
}

export interface Course extends CourseData {
  id: number;
}

const gradeNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const signedNumber = new Intl.NumberFormat('en', { signDisplay: 'exceptZero', maximumFractionDigits: 2 });
const percentNumber = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

export function parseGradeNumber(text: string) {
  const trimmed = text.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(trimmed)) return null;
  const value = Number(trimmed.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

export function formatGrade(value: Grade) {
  if (value === null) return '—';
  return typeof value === 'number' ? gradeNumber.format(value) : value;
}

export function formatGradeDifference(points: number | null) {
  return points === null ? '—' : signedNumber.format(points);
}

export function formatFinalGrade(value: FinalGrade) {
  return typeof value === 'string' ? outcomeLabels[value] : formatGrade(value);
}

export function formatRate(rate: number | null) {
  return rate === null ? '—' : percentNumber.format(rate);
}

export function passFail(value: Grade): PassFail | null {
  if (typeof value !== 'string') return null;
  const label = value.trim().toLocaleLowerCase('lt');
  const translation = /\(([^()]*)\)$/.exec(label)?.[1].trim();
  switch (translation ?? label) {
    case 'pass':
    case 'passed':
    case 'įskaita':
    case 'įskaityta':
      return 'passed';
    case 'fail':
    case 'failed':
    case 'not passed':
    case 'neįskaita':
    case 'neįskaityta':
      return 'failed';
    default:
      return null;
  }
}

export function formatScore(value: Grade) {
  const result = passFail(value);
  return result ? formatFinalGrade(result) : formatGrade(value);
}

export function finalGrade(value: Grade): FinalGrade {
  if (typeof value === 'number') return value >= 0 && value <= 10 ? value : null;
  return passFail(value);
}

export function outcome(grade: FinalGrade) {
  if (grade === null) return 'ungraded';
  return typeof grade === 'string' ? grade : grade >= PASSING_GRADE ? 'passed' : 'failed';
}

export const outcomeLabels = {
  passed: 'Passed',
  failed: 'Failed',
  ungraded: 'Ungraded',
} as const;

export function describeGrades(grades: number[]) {
  if (!grades.length) return { mean: null, median: null, min: null, max: null };
  const sorted = [...grades].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return {
    mean: sorted.reduce((total, grade) => total + grade, 0) / sorted.length,
    median: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

export function describeScores(scores: Grade[]) {
  const grades: number[] = [];
  let passed = 0;
  let failed = 0;
  for (const score of scores) {
    if (typeof score === 'number') {
      grades.push(score);
    } else {
      const result = passFail(score);
      if (result === 'passed') passed += 1;
      if (result === 'failed') failed += 1;
    }
  }
  const categorical = passed + failed;
  return {
    ...describeGrades(grades),
    numeric: grades.length,
    categorical,
    scored: grades.length + categorical,
    passed,
    failed,
    rate: categorical ? passed / categorical : null,
  };
}

export function summarize(students: Student[]) {
  const grades = students.flatMap(({ final }) => typeof final === 'number' ? [final] : []);
  const results = students.map(({ final }) => outcome(final));
  const passed = results.filter((result) => result === 'passed').length;
  const failed = results.filter((result) => result === 'failed').length;
  const graded = passed + failed;
  const bins: number[] = Array(11).fill(0);
  for (const grade of grades) bins[Math.floor(grade)] += 1;

  return {
    ...describeGrades(grades),
    total: students.length,
    graded,
    numeric: grades.length,
    categorical: graded - grades.length,
    passed,
    failed,
    ungraded: students.length - graded,
    rate: graded ? passed / graded : null,
    bins,
    hasDecimals: grades.some((grade) => !Number.isInteger(grade)),
  };
}

export type Summary = ReturnType<typeof summarize>;
