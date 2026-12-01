import { finalGrade, type Column, type Course } from './grades';

const columns: Column[] = [
  { index: 1, name: 'Coursework', group: 'Coursework', weight: 40, kind: 'assessment', item: 1, items: 1 },
  { index: 2, name: 'Final exam', group: 'Final exam', weight: 60, kind: 'assessment', item: 1, items: 1 },
  { index: 3, name: 'Final Grade', group: 'Final Grade', weight: null, kind: 'final', item: 1, items: 1 },
];

const examples = [
  ['Introduction to Data Analysis', [0, 0, 1, 0, 2, 4, 7, 11, 12, 9, 5]],
  ['Digital Media Studio', [0, 0, 0, 1, 0, 2, 6, 8, 11, 12, 8]],
  ['Software Systems', [1, 0, 1, 2, 4, 6, 9, 11, 9, 5, 2]],
] as const;

export const demoCourses: Course[] = examples.map(([name, counts], courseIndex) => {
  const finals = counts.flatMap((count, grade) => Array<number>(count).fill(grade));
  const me = Math.floor(finals.length * (0.65 + 0.1 * courseIndex));
  const students = [...finals, null, null].map((grade, index) => ({
    row: index + 2,
    name: `Student ${index + 1}${index === me ? ' - Me' : ''}`,
    final: finalGrade(grade),
    values: [
      grade === null ? null : Math.min(10, grade + (index % 3)),
      grade === null ? null : Math.max(0, grade - (index % 2)),
      grade,
    ],
  }));
  return { id: -courseIndex - 1, name, filename: 'Synthetic example', columns, students };
});
