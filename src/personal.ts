import { finalGrade, parseGradeNumber, summarize, type Course, type Grade } from './grades';

export interface PersonalGrades {
  mode: 'row' | 'manual';
  row: number | null;
  final: string;
  scores: Record<number, string>;
}

export interface PersonalCourse extends Course {
  personal?: PersonalGrades;
  credits?: string;
}

export function detectMe(course: Course) {
  const marked = course.students.filter(({ name }) => /(?:^|\s[-–—]\s+)me$/i.test(name.trim()));
  return marked.length === 1 ? marked[0] : undefined;
}

export function defaultPersonalGrades(course: Course): PersonalGrades {
  return { mode: 'row', row: detectMe(course)?.row ?? null, final: '', scores: {} };
}

export function myFinalGrade(course: Course, personal: PersonalGrades) {
  if (personal.mode === 'manual') {
    const result = finalGrade(parseGradeNumber(personal.final) ?? personal.final);
    if (typeof result === 'string' && !course.students.some(({ final }) => typeof final === 'string')) return null;
    return result;
  }
  return course.students.find(({ row }) => row === personal.row)?.final ?? null;
}

export function standing(score: number, grades: number[]) {
  const lower = grades.filter((grade) => grade < score).length;
  const equal = grades.filter((grade) => grade === score).length;
  return {
    lower,
    equal,
    higher: grades.length - lower - equal,
    percentile: grades.length ? 100 * (lower + equal / 2) / grades.length : null,
  };
}

export function compareFinal(course: Course, personal: PersonalGrades) {
  const selected = personal.mode === 'row' ? course.students.find(({ row }) => row === personal.row) : undefined;
  const peers = selected ? course.students.filter(({ row }) => row !== selected.row) : course.students;
  const summary = summarize(peers);
  const result = myFinalGrade(course, personal);
  const positions = typeof result === 'number'
    ? standing(result, peers.flatMap(({ final }) => typeof final === 'number' ? [final] : []))
    : null;
  return { selected, peers, summary, result, positions };
}

export function weightedAssessments(course: Course, values: Grade[]) {
  let totalWeight = 0;
  let gradedWeight = 0;
  let points = 0;
  course.columns.forEach((column, position) => {
    if (column.kind !== 'assessment' || column.weight === null || !Number.isFinite(column.weight) || column.weight <= 0) return;
    totalWeight += column.weight;
    const grade = values[position];
    if (typeof grade !== 'number' || finalGrade(grade) === null) return;
    gradedWeight += column.weight;
    points += grade * column.weight;
  });
  return { grade: gradedWeight ? points / gradedWeight : null, gradedWeight, totalWeight };
}

export function parseCredits(text: string) {
  const value = parseGradeNumber(text);
  return value !== null && value > 0 ? value : null;
}

export function personalOverview(courses: PersonalCourse[]) {
  const comparisons = courses.map((course) => {
    const personal = course.personal ?? defaultPersonalGrades(course);
    const comparison = compareFinal(course, personal);
    const values = personal.mode === 'manual'
      ? course.columns.map(({ index }) => parseGradeNumber(personal.scores[index] ?? ''))
      : comparison.selected?.values ?? [];
    const assessments = weightedAssessments(course, values);
    const credits = parseCredits(course.credits ?? '');
    const difference = typeof comparison.result === 'number' && comparison.summary.mean !== null
      ? comparison.result - comparison.summary.mean
      : null;
    return { course, ...comparison, assessments, difference, credits };
  });

  const finals = comparisons.flatMap(({ result }) => typeof result === 'number' ? [result] : []);
  const assessments = comparisons.flatMap(({ assessments }) => assessments.grade === null ? [] : [assessments.grade]);
  const differences = comparisons.flatMap(({ difference }) => difference === null ? [] : [difference]);
  const credited = comparisons.flatMap(({ credits, result }) =>
    credits !== null && typeof result === 'number' ? [{ credits, result }] : [],
  );
  const average = (grades: number[]) => grades.length ? grades.reduce((sum, grade) => sum + grade, 0) / grades.length : null;
  const largestCredit = Math.max(1, ...credited.map(({ credits }) => credits));
  const creditTotal = credited.reduce((sum, { credits }) => sum + credits / largestCredit, 0);
  const creditPoints = credited.reduce((sum, { credits, result }) => sum + result * (credits / largestCredit), 0);

  return {
    comparisons,
    averageGrade: average(finals),
    numericCourses: finals.length,
    assessmentAverage: average(assessments),
    assessmentCourses: assessments.length,
    averageDifference: average(differences),
    comparedCourses: differences.length,
    creditAverage: creditTotal ? creditPoints / creditTotal : null,
    creditCourses: credited.length,
  };
}
