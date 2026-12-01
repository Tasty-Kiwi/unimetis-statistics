import { expect, test } from 'bun:test';
import { finalGrade, type Column, type Grade } from '../src/grades';
import { personalOverview, weightedAssessments } from '../src/personal';
import { mergeExports, readStoredCourses, type IncomingCourse, type StoredCourse } from '../src/workspace';

const quiz: Column = { index: 1, name: 'Quiz', group: 'Quiz', weight: 25, item: 1, items: 1, kind: 'assessment' };
const project: Column = { index: 2, name: 'Project', group: 'Project', weight: 75, item: 1, items: 1, kind: 'assessment' };

function student(row: number, name: string, value: Grade, values: Grade[] = []) {
  return { row, name, final: finalGrade(value), values };
}

function gradeExport(name: string, modifiedAt: number, students = [student(2, 'Student 1 - Me', 8, [0, 8])]): IncomingCourse {
  return { name, filename: name + '.xls', modifiedAt, columns: [quiz, project], students };
}

test('personal averages use recorded assessment weights and separate course credits', () => {
  const first: StoredCourse = {
    ...gradeExport('One', 100, [student(2, 'Me', 8, [0, 8]), student(3, 'Student 2', 6)]),
    id: 1,
    credits: '3',
  };
  const second: StoredCourse = {
    ...gradeExport('Two', 100, [student(2, 'Me', 10, [6, null]), student(3, 'Student 2', 8)]),
    id: 2,
    credits: '6',
  };
  const third: StoredCourse = {
    ...gradeExport('Three', 100, [student(2, 'Me', 'Passed', ['Passed', null])]),
    id: 3,
    credits: '5',
  };
  expect(weightedAssessments(first, [0, 8])).toEqual({ grade: 6, gradedWeight: 100, totalWeight: 100 });
  expect(weightedAssessments(second, [6, null])).toEqual({ grade: 6, gradedWeight: 25, totalWeight: 100 });
  const overview = personalOverview([first, second, third]);
  expect(overview).toMatchObject({ averageGrade: 9, numericCourses: 2, assessmentAverage: 6, assessmentCourses: 2, averageDifference: 2, comparedCourses: 2, creditCourses: 2 });
  expect(overview.creditAverage).toBeCloseTo(28 / 3);
});

test('same-course updates preserve credits and pick the Me marker in the new roster', () => {
  const old: StoredCourse = {
    ...gradeExport('Data Design', 100),
    id: 8,
    credits: '6',
    personal: { mode: 'row', row: 2, final: '', scores: {} },
  };
  const newest = gradeExport('DATA   DESIGN', 300, [student(2, 'Student 1', 6), student(3, 'Student 2 - Me', 9)]);
  const older = gradeExport('Data Design', 200, [student(2, 'Me', 7)]);
  const result = mergeExports([old], [newest, older, newest]);
  expect(result).toMatchObject({ updated: [8], added: [], older: 1, duplicates: 1, needsRow: 0 });
  expect(result.courses).toHaveLength(1);
  expect(result.courses[0]).toMatchObject({ id: 8, credits: '6', personal: { row: 3 } });
  expect(readStoredCourses(JSON.stringify(result.courses))).toEqual(result.courses);
});

test('replacement clears anonymous row choices and remaps matching manual assessments', () => {
  const old: StoredCourse = {
    ...gradeExport('Course', 100, [student(2, 'Student 1', 8)]),
    id: 1,
    personal: { mode: 'row', row: 2, final: '7,5', scores: { 1: '4', 2: '8' } },
  };
  const newer = { ...gradeExport('Course', 200, [student(2, 'Student 1', 9)]), columns: [{ ...project, index: 7 }] };
  const result = mergeExports([old], [newer]);
  expect(result.needsRow).toBe(1);
  expect(result.courses[0].personal).toEqual({ mode: 'row', row: null, final: '7,5', scores: { 7: '8' } });
});
