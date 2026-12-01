import { finalGrade, parseGradeNumber, type Column, type ColumnKind, type CourseData, type Grade } from './grades';

const spreadsheet = 'urn:schemas-microsoft-com:office:spreadsheet';

function elements(parent: Element, name: string) {
  return Array.from(parent.children).filter(
    (element) => element.namespaceURI === spreadsheet && element.localName === name,
  );
}

function cellText(cell: Element) {
  return elements(cell, 'Data')[0]?.textContent?.trim() ?? '';
}

function integerAttribute(cell: Element, name: string, fallback: number) {
  const value = cell.getAttributeNS(spreadsheet, name);
  if (value === null) return fallback;
  if (!/^\d+$/.test(value) || Number(value) > 16_384) {
    throw new Error('The spreadsheet contains an invalid column position.');
  }
  return Number(value);
}

function positionedCells(row: Element) {
  let next = 0;
  return elements(row, 'Cell').map((cell) => {
    const index = integerAttribute(cell, 'Index', next + 1) - 1;
    const span = integerAttribute(cell, 'MergeAcross', 0) + 1;
    if (index < next || index + span > 16_384) {
      throw new Error('The spreadsheet contains overlapping or invalid columns.');
    }
    next = index + span;
    return { index, span, text: cellText(cell) };
  });
}

function gradeValue(text: string): Grade {
  return text ? parseGradeNumber(text) ?? text : null;
}

function headerKind(header: string): ColumnKind {
  switch (header.toLowerCase()) {
    case 'final grade': return 'final';
    case 'retake': return 'retake';
    case 'additional score': return 'additional';
    default: return 'assessment';
  }
}

function courseName(filename: string) {
  return filename
    .replace(/\.(?:xls|xml)$/i, '')
    .replace(/^AllGrades[_\s-]*/i, '')
    .replace(/\s*\(\d+\)$/, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Untitled course';
}

export function readGradeExport(xml: string, filename: string): CourseData {
  if (!xml.trimStart().startsWith('<')) {
    throw new Error('Choose an AllGrades .xls export from Unimetis.');
  }
  if (/<!DOCTYPE/i.test(xml)) {
    throw new Error('Choose an original AllGrades export without an XML document type.');
  }
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const root = document.documentElement;
  if (root.localName === 'parsererror' || document.getElementsByTagNameNS('*', 'parsererror').length) {
    throw new Error('This export contains invalid XML. Download a fresh copy from Unimetis.');
  }
  if (root.namespaceURI !== spreadsheet || root.localName !== 'Workbook') {
    throw new Error('Choose an AllGrades .xls export from Unimetis.');
  }

  const sheets = elements(root, 'Worksheet');
  const gradesSheet = sheets.find((sheet) => sheet.getAttributeNS(spreadsheet, 'Name')?.toLowerCase() === 'grades');
  const sheet = gradesSheet ?? (sheets.length === 1 ? sheets[0] : null);
  const table = sheet && elements(sheet, 'Table')[0];
  if (!table) throw new Error('This workbook is missing its Grades worksheet.');
  const rows = elements(table, 'Row');
  const headerRow = rows.findIndex((row) => {
    const labels = elements(row, 'Cell').map((cell) => cellText(cell).toLowerCase());
    return labels.includes('student') && labels.includes('final grade');
  });
  if (headerRow === -1) throw new Error('The Grades worksheet needs Student and Final Grade columns.');

  const headers = positionedCells(rows[headerRow]);
  const identifiers = headers.filter(({ text }) => text.toLowerCase() === 'student');
  const finals = headers.filter(({ text }) => headerKind(text) === 'final');
  if (identifiers.length !== 1 || finals.length !== 1 || finals[0].span !== 1) {
    throw new Error('The Grades worksheet needs one Student and one Final Grade column.');
  }
  const studentIndex = identifiers[0].index;
  const records = rows.slice(headerRow + 1).flatMap((row, index) => {
    const cells = new Map(positionedCells(row).map((cell) => [cell.index, cell.text]));
    const name = cells.get(studentIndex);
    return name ? [{ row: headerRow + index + 2, name, cells }] : [];
  });

  if (!records.length) throw new Error('The Grades worksheet has no student rows.');

  const columns = headers.flatMap(({ index, span, text }): Column[] => {
    if (index === studentIndex || !text) return [];
    const kind = headerKind(text);
    const weighted = kind === 'assessment' ? /^(.*?),\s*(\d+(?:[.,]\d+)?)\s*(?:\(%\)|%)$/.exec(text) : null;
    const group = weighted?.[1].trim() || text;
    const weight = weighted ? Number(weighted[2].replace(',', '.')) : null;
    return Array.from({ length: span }, (_, offset) => ({
      index: index + offset,
      name: span > 1 ? `${group} · Item ${offset + 1}` : group,
      group,
      weight,
      item: offset + 1,
      items: span,
      kind,
    }));
  });

  const finalIndex = columns.findIndex(({ kind }) => kind === 'final');
  const students = records.map(({ row, name, cells }) => {
    const values = columns.map(({ index }) => gradeValue(cells.get(index) ?? ''));
    return { row, name, values, final: finalGrade(values[finalIndex]) };
  });
  return { name: courseName(filename), filename, columns, students };
}
