import { ChevronLeft, ChevronRight, Search } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { formatScore, outcome, outcomeLabels, type Course } from './grades';

const pageSize = 15;
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function Students({ course, me }: { course: Course; me: number | null }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('source');
  const [showScores, setShowScores] = useState(false);
  const [page, setPage] = useState(0);

  const categoricalOnly = course.students.some(({ final }) => typeof final === 'string') &&
    !course.students.some(({ final }) => typeof final === 'number');
  const sortKey = ({ final }: Course['students'][number]) => {
    if (categoricalOnly && final !== null) return final === 'passed' ? 1 : 0;
    return typeof final === 'number' ? final : null;
  };
  const found = course.students.filter((student) =>
    student.name.toLowerCase().includes(query.trim().toLowerCase())
    && (status === 'all' || outcome(student.final) === status),
  );
  if (sort === 'name') found.sort((a, b) => collator.compare(a.name, b.name));
  if (sort === 'high') found.sort((a, b) => (sortKey(b) ?? -Infinity) - (sortKey(a) ?? -Infinity));
  if (sort === 'low') found.sort((a, b) => (sortKey(a) ?? Infinity) - (sortKey(b) ?? Infinity));

  const currentPage = Math.min(page, Math.max(0, Math.ceil(found.length / pageSize) - 1));
  const offset = currentPage * pageSize;
  const finalPosition = course.columns.findIndex((column) => column.kind === 'final');
  const scoreColumns = course.columns.flatMap((column, position) =>
    column.kind === 'final' ? [] : [{ ...column, position }],
  );

  return (
    <section class="panel full-table" aria-labelledby="students-title">
      <div class="panel-heading">
        <div><h2 id="students-title">Student grades</h2><p>{course.students.length} students in this export</p></div>
      </div>
      <div class="table-controls">
        <label class="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" aria-label="Search students" placeholder="Search students"
            value={query} onInput={(event) => { setQuery(event.currentTarget.value); setPage(0); }} />
        </label>
        <select aria-label="Grade outcome" value={status} onChange={(event) => { setStatus(event.currentTarget.value); setPage(0); }}>
          <option value="all">All outcomes</option>
          {Object.entries(outcomeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        <select aria-label="Sort students" value={sort} onChange={(event) => { setSort(event.currentTarget.value); setPage(0); }}>
          <option value="source">Export order</option>
          <option value="name">Student name</option>
          <option value="high">{categoricalOnly ? 'Passed first' : 'Highest grade'}</option>
          <option value="low">{categoricalOnly ? 'Failed first' : 'Lowest grade'}</option>
        </select>
        {scoreColumns.length > 0 && (
          <label class="check-control"><input type="checkbox" checked={showScores}
            onChange={(event) => setShowScores(event.currentTarget.checked)} />Show all scores</label>
        )}
      </div>
      {found.length > 0 ? (
        <div class={`table-scroll ${showScores ? 'wide-table' : ''}`} tabIndex={0} role="region" aria-labelledby="students-title">
          <table>
            <thead>
              <tr>
                <th scope="col">Student</th><th scope="col">Final grade</th><th scope="col">Outcome</th>
                {showScores && scoreColumns.map((column) => (
                  <th scope="col" key={column.index}>
                    {column.name}
                    {column.weight !== null && <span class="table-secondary">{column.weight}%</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {found.slice(offset, offset + pageSize).map((student) => {
                const studentOutcome = outcome(student.final);
                return (
                  <tr key={student.row}>
                    <th scope="row">{student.name}{student.row === me && <span class="me-badge table-me">Me</span>}</th>
                    <td>{formatScore(student.values[finalPosition])}</td>
                    <td><span class={`outcome-label ${studentOutcome}`}><span class="legend-dot" />{outcomeLabels[studentOutcome]}</span></td>
                    {showScores && scoreColumns.map((column) => <td key={column.index}>{formatScore(student.values[column.position])}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p class="no-results">No students match these filters.</p>}
      <div class="pagination">
        <span aria-live="polite">{found.length ? `${offset + 1}–${Math.min(offset + pageSize, found.length)} of ${found.length}` : '0 students'}</span>
        <div>
          <button type="button" class="icon-button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} aria-label="Previous page"><ChevronLeft size={17} /></button>
          <button type="button" class="icon-button" disabled={offset + pageSize >= found.length} onClick={() => setPage(currentPage + 1)} aria-label="Next page"><ChevronRight size={17} /></button>
        </div>
      </div>
    </section>
  );
}
