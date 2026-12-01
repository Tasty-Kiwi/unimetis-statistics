import { expect, test } from 'bun:test';
import { describeScores, finalGrade, outcome, summarize, type Course, type Grade } from '../src/grades';
import { defaultPersonalGrades, detectMe, myFinalGrade, standing } from '../src/personal';

function courseWithGrades(rows: [string, Grade][]): Course {
  return {
    id: 1,
    name: 'Course',
    filename: 'AllGrades_Course.xls',
    columns: [],
    students: rows.map(([name, value], index) => ({
      row: index + 2,
      name,
      final: finalGrade(value),
      values: [value],
    })),
  };
}

test('numeric and recorded pass/fail grades share a pass rate', () => {
  const { students } = courseWithGrades([
    ['A', 5],
    ['B', 4.99],
    ['C', 0],
    ['D', 'Įskaita (Passed)'],
    ['E', 'Neįskaita (Failed)'],
    ['F', null],
    ['G', 'Absent'],
  ]);
  expect(students.map(({ final }) => outcome(final))).toEqual([
    'passed', 'failed', 'failed', 'passed', 'failed', 'ungraded', 'ungraded',
  ]);

  const summary = summarize(students);
  expect(summary).toMatchObject({ graded: 5, numeric: 3, categorical: 2, passed: 2, failed: 3, ungraded: 2, rate: 0.4, median: 4.99 });
  expect(summary.bins[0]).toBe(1);
  expect(summary.bins.reduce((total, count) => total + count, 0)).toBe(3);
});

test('assessment averages and categorical pass rates use their own denominators', () => {
  expect(describeScores([0, 8, 'Passed', 'Passed', 'Failed', null])).toMatchObject({
    mean: 4, numeric: 2, categorical: 3, scored: 5, passed: 2, failed: 1, rate: 2 / 3,
  });
});

test('personal comparisons use an explicit marker and handle ties', () => {
  const course = courseWithGrades([['Student 2', 6], ['Student 5 – ME', 8], ['Student 1', 9]]);
  const personal = defaultPersonalGrades(course);
  expect(personal.row).toBe(3);
  expect(myFinalGrade(course, personal)).toBe(8);
  expect(detectMe(courseWithGrades([['Student 1 - Me', 7], ['Me', 8]]))).toBeUndefined();
  expect(detectMe(courseWithGrades([['Student 1', 7]]))).toBeUndefined();
  expect(standing(8, [4, 8, 8, 9])).toEqual({ lower: 1, equal: 2, higher: 1, percentile: 50 });
  expect(standing(8, []).percentile).toBeNull();
});
