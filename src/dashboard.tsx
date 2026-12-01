import { ArrowUpRight, ChartNoAxesColumn, CircleCheck, Layers3, UsersRound } from 'lucide-preact';
import { describeScores, formatFinalGrade, formatGrade, formatRate, outcomeLabels, PASSING_GRADE, summarize, type Course, type FinalGrade, type Summary } from './grades';

interface OverviewProps {
  summary: Summary;
  allCourses: boolean;
}

export function Overview({ summary, allCourses }: OverviewProps) {
  const categoricalOnly = summary.categorical > 0 && summary.numeric === 0;
  const numericDetail = summary.categorical ? `${summary.numeric} numeric grades` : 'Out of 10';
  const metrics = [
    { label: allCourses ? 'Student records' : 'Students', value: summary.total, detail: `${summary.graded} with a final grade`, icon: UsersRound },
    ...categoricalOnly ? [] : [
      { label: 'Average grade', value: formatGrade(summary.mean), detail: numericDetail, icon: ChartNoAxesColumn },
      { label: 'Median grade', value: formatGrade(summary.median), detail: numericDetail, icon: Layers3 },
    ],
    { label: 'Pass rate', value: formatRate(summary.rate), detail: `${summary.passed} of ${summary.graded} graded`, icon: CircleCheck },
  ];

  return (
    <>
      <dl class={`metrics${categoricalOnly ? ' two-metrics' : ''}`}>
        {metrics.map((metric) => (
          <div class="metric" key={metric.label}>
            <dt><metric.icon size={16} aria-hidden="true" />{metric.label}</dt>
            <dd>{typeof metric.value === 'number' ? metric.value.toLocaleString('en') : metric.value}</dd>
            <dd class="metric-detail">{metric.detail}</dd>
          </div>
        ))}
      </dl>
      <div class={`chart-layout${categoricalOnly ? ' single-chart' : ''}`}>
        {!categoricalOnly && <Distribution summary={summary} />}
        <Outcomes summary={summary} />
      </div>
    </>
  );
}

export function Distribution({ summary, myGrade = null }:
  Pick<OverviewProps, 'summary'> & { myGrade?: number | null }) {
  const myBin = myGrade === null ? null : Math.floor(myGrade);
  const comparison = myBin !== null;
  const plottedCount = summary.numeric + (comparison ? 1 : 0);
  const bins = summary.bins.map((count, grade) => count + (grade === myBin ? 1 : 0));
  const hasDecimals = summary.hasDecimals || (myGrade !== null && !Number.isInteger(myGrade));
  const maximum = Math.max(1, ...bins);
  const idealStep = maximum / 5;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, idealStep)));
  const step = Math.ceil(([1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= idealStep) ?? 10) * magnitude);
  const intervals = Math.ceil(maximum / step);
  const top = intervals * step;
  const ticks = Array.from({ length: intervals + 1 }, (_, index) => top - index * step);

  return (
    <section class="panel distribution" aria-labelledby="distribution-title">
      <div class="panel-heading">
        <div>
          <h2 id="distribution-title">{comparison ? 'Comparison grade distribution' : 'Final grade distribution'}</h2>
          <p>{comparison ? 'Numeric final grades, including yours' : 'Student records by numeric final grade'}</p>
        </div>
        {plottedCount > 0 && <span class="chart-tag">{plottedCount} {comparison ? plottedCount === 1 ? 'grade' : 'grades' : 'graded'}</span>}
      </div>
      {plottedCount === 0 ? <p class="empty-chart">No final grades on the 0–10 scale yet.</p> : (
        <div class={`plot${comparison ? ' has-highlight' : ''}`}>
          <div class="ticks" aria-hidden="true">{ticks.map((tick) => <span key={tick}>{tick}</span>)}</div>
          <div class="grid-lines" aria-hidden="true">{ticks.map((tick) => <span key={tick} />)}</div>
          <ol class="bars" aria-label="Final grade counts">
            {bins.map((count, grade) => {
              const isMine = grade === myBin;
              return (
                <li class={`bar ${comparison ? 'peer-bar' : grade >= PASSING_GRADE ? 'pass' : 'below'}${isMine ? ' my-bar' : ''}`} key={grade}>
                  <span class="sr-only">
                    Grade {grade}{hasDecimals && grade < 10 ? ` to below ${grade + 1}` : ''}, {count} {count === 1 ? 'grade' : 'grades'}{isMine ? `, including your grade of ${formatGrade(myGrade)}` : ''}
                  </span>
                  <span class="bar-track" aria-hidden="true">
                    <span class="bar-fill" style={{ height: `${count / top * 100}%` }}>
                      {isMine && <span class="bar-me-segment" style={{ height: `${100 / count}%` }} />}
                      {count > 0 && <span class="bar-value">{count}</span>}
                    </span>
                  </span>
                  <span class="bar-label" aria-hidden="true">{grade}</span>
                  {isMine && <span class="me-badge plot-marker" aria-hidden="true">Me</span>}
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {hasDecimals && <p class="chart-note">Decimal grades are grouped by their whole-number part.</p>}
    </section>
  );
}

export function Outcomes({ summary, heading = 'Grade outcomes' }: { summary: Summary; heading?: string }) {
  const categories = ['passed', 'failed', 'ungraded'] as const;
  const categoricalOnly = summary.categorical > 0 && summary.numeric === 0;
  const description = categoricalOnly ? 'Recorded pass/fail results'
    : summary.categorical ? `Scores of ${PASSING_GRADE}/10 or higher pass, alongside recorded pass results.`
    : `Passing grade is ${PASSING_GRADE} out of 10`;
  return (
    <section class="panel outcomes" aria-labelledby="outcomes-title">
      <div class="panel-heading"><div><h2 id="outcomes-title">{heading}</h2><p>{description}</p></div></div>
      <div class="outcome-strip" aria-hidden="true">
        {categories.filter((category) => summary[category] > 0).map((category) => (
          <span class={category} key={category} style={{ flexGrow: summary[category] }} />
        ))}
      </div>
      <dl class="outcome-list">
        {categories.map((category) => (
          <div key={category}>
            <dt><span class={`legend-dot ${category}`} />{outcomeLabels[category]}</dt>
            <dd>{summary[category]}</dd>
          </div>
        ))}
      </dl>
      <p class="chart-note">Pass rate uses records with a final grade or pass/fail result.</p>
    </section>
  );
}

export function Comparison({ courses, openCourse, personalGrades }: {
  courses: Course[];
  openCourse: (id: number) => void;
  personalGrades: Map<number, FinalGrade>;
}) {
  const showMine = Array.from(personalGrades.values()).some((grade) => grade !== null);
  return (
    <section class="panel full-table" aria-labelledby="comparison-title">
      <div class="panel-heading">
        <div><h2 id="comparison-title">Course comparison</h2><p>{courses.length} {courses.length === 1 ? 'course export' : 'course exports'}</p></div>
      </div>
      <div class="table-scroll" tabIndex={0} role="region" aria-labelledby="comparison-title">
        <table>
          <thead><tr><th scope="col">Course</th><th scope="col">Students</th><th scope="col">Graded</th>{showMine && <th scope="col">My grade</th>}<th scope="col">Average / 10</th><th scope="col">Pass rate</th></tr></thead>
          <tbody>
            {courses.map((course) => {
              const summary = summarize(course.students);
              return (
                <tr key={course.id}>
                  <th scope="row">
                    <button class="course-link" onClick={() => openCourse(course.id)}>{course.name}<ArrowUpRight size={14} aria-hidden="true" /></button>
                    {summary.categorical > 0 && summary.numeric === 0 && <span class="table-secondary">Pass/fail grading</span>}
                  </th>
                  <td>{summary.total}</td>
                  <td>{summary.graded}</td>
                  {showMine && <td class="my-grade-cell">{formatFinalGrade(personalGrades.get(course.id) ?? null)}</td>}
                  <td>
                    <div class="average-cell">
                      <span class="average-track" aria-hidden="true"><span style={{ width: `${(summary.mean ?? 0) * 10}%` }} /></span>
                      <span>{formatGrade(summary.mean)}</span>
                    </div>
                  </td>
                  <td>{formatRate(summary.rate)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Assessments({ course }: { course: Course }) {
  const assessments = course.columns.flatMap((column, position) => {
    if (column.kind !== 'assessment') return [];
    return [{ ...column, ...describeScores(course.students.map(({ values }) => values[position])) }];
  });
  const showResults = assessments.some(({ categorical }) => categorical > 0);
  const showNumbers = !showResults || assessments.some(({ numeric }) => numeric > 0);

  return (
    <section class="panel full-table" aria-labelledby="assessment-title">
      <div class="panel-heading">
        <div>
          <h2 id="assessment-title">Assessment performance</h2>
          <p>Each weight applies to its individual item.</p>
        </div>
      </div>
      {assessments.length === 0 ? <p class="no-results">This export has no assessment columns.</p> : (
        <div class="table-scroll" tabIndex={0} role="region" aria-labelledby="assessment-title">
          <table>
            <thead>
              <tr>
                <th scope="col">Assessment</th><th scope="col">Weight</th><th scope="col">Scored</th>
                {showNumbers && <><th scope="col">Average</th><th scope="col">Median</th><th scope="col">Range</th></>}
                {showResults && <><th scope="col">Passed</th><th scope="col">Failed</th></>}
              </tr>
            </thead>
            <tbody>
              {assessments.map((assessment) => (
                <tr key={assessment.index}>
                  <th scope="row">
                    {assessment.group}
                    {assessment.items > 1 && <span class="table-secondary">Item {assessment.item} of {assessment.items}</span>}
                  </th>
                  <td>{assessment.weight === null ? '—' : `${assessment.weight}%`}</td>
                  <td>{assessment.scored} / {course.students.length}</td>
                  {showNumbers && <>
                    <td>{formatGrade(assessment.mean)}</td>
                    <td>{formatGrade(assessment.median)}</td>
                    <td>{assessment.min === null ? '—' : `${formatGrade(assessment.min)}–${formatGrade(assessment.max)}`}</td>
                  </>}
                  {showResults && <><td>{assessment.categorical ? assessment.passed : '—'}</td><td>{assessment.categorical ? assessment.failed : '—'}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
