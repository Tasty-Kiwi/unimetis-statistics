import { ChartNoAxesColumn, CircleUserRound, Crosshair, ListOrdered, UserRoundCheck } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { Distribution, Outcomes } from './dashboard';
import { describeScores, formatFinalGrade, formatGrade, formatGradeDifference, formatRate, formatScore, parseGradeNumber, passFail, type Course } from './grades';
import { compareFinal, detectMe, type PersonalGrades } from './personal';

function difference(score: number | null, average: number | null) {
  return formatGradeDifference(score === null || average === null ? null : score - average);
}

export function CompareMe({ course, personal, onChange }: {
  course: Course;
  personal: PersonalGrades;
  onChange: (value: PersonalGrades) => void;
}) {
  const [draft, setDraft] = useState<{ students: Course['students']; savedRow: number | null; value: string } | null>(null);
  const candidate = draft?.students === course.students && draft.savedRow === personal.row
    ? draft.value
    : personal.row?.toString() ?? '';
  const fromRow = personal.mode === 'row';
  const { selected, peers, summary: peerResults, result: ownResult, positions: ownStanding } = compareFinal(course, personal);
  const automatic = selected !== undefined && selected.row === detectMe(course)?.row;
  const ownFinal = typeof ownResult === 'number' ? ownResult : null;
  const peerCount = peerResults.numeric;
  const hasCategorical = course.students.some(({ final }) => typeof final === 'string');
  const categoricalOnly = hasCategorical && !course.students.some(({ final }) => typeof final === 'number');
  const nameCounts = new Map<string, number>();
  for (const { name } of course.students) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  const invalidFinal = !fromRow && personal.final.trim() !== '' && ownResult === null;

  return (
    <div class="personal-view">
      <section class="panel personal-setup" aria-labelledby="mine-title">
        <div class="panel-heading">
          <div><h2 id="mine-title">My comparison</h2><p>Use your row in this export or enter the grades you know.</p></div>
          <div class="mode-switch" role="group" aria-label="Where to get my grades">
            <button type="button" aria-pressed={fromRow} onClick={() => onChange({ ...personal, mode: 'row' })}>Export row</button>
            <button type="button" aria-pressed={!fromRow} onClick={() => onChange({ ...personal, mode: 'manual' })}>Enter grades</button>
          </div>
        </div>
        {fromRow ? (
          <>
            <div class="me-controls">
              <label class="personal-label">
                Your student row
                <select value={candidate} onChange={(event) => setDraft({
                  students: course.students, savedRow: personal.row, value: event.currentTarget.value,
                })}>
                  <option value="">Select your row</option>
                  {course.students.map(({ row, name }) => (
                    <option value={row} key={row}>{name}{(nameCounts.get(name) ?? 0) > 1 ? ` (row ${row})` : ''}</option>
                  ))}
                </select>
              </label>
              <button type="button" class="button button-primary" disabled={!candidate || Number(candidate) === personal.row}
                onClick={() => onChange({ ...personal, row: Number(candidate) })}><UserRoundCheck size={16} aria-hidden="true" />Mark as me</button>
              {selected && <button type="button" class="text-button" onClick={() => {
                setDraft(null);
                onChange({ ...personal, row: null });
              }}>Clear selection</button>}
            </div>
            {selected ? (
              <p class="personal-note" role="status"><span class="me-badge">Me</span>
                <span>{automatic ? 'Found your Me marker in the export.' : `${selected.name} is marked as Me.`} Peer averages exclude your row.</span>
              </p>
            ) : <p class="personal-note">Student labels can vary by course. Choose the row you recognize in this export.</p>}
          </>
        ) : (
          <>
            {categoricalOnly ? (
              <label class="personal-label final-entry">
                Your final result
                <select value={personal.final} aria-describedby="manual-final-hint"
                  onChange={(event) => onChange({ ...personal, final: event.currentTarget.value })}>
                  <option value="">Select a result</option><option>Passed</option><option>Failed</option>
                </select>
              </label>
            ) : (
              <label class="personal-label final-entry">
                {hasCategorical ? 'Your final grade or result' : 'Your final grade (0–10)'}
                <input inputMode={hasCategorical ? 'text' : 'decimal'} value={personal.final}
                  placeholder={hasCategorical ? 'e.g. 8.5 or Passed' : 'e.g. 8.5'} aria-invalid={invalidFinal}
                  aria-describedby={invalidFinal ? 'manual-final-error' : 'manual-final-hint'}
                  onInput={(event) => onChange({ ...personal, final: event.currentTarget.value })} />
              </label>
            )}
            {invalidFinal && <p class="field-error" id="manual-final-error">{hasCategorical ? 'Enter a number from 0 to 10, Passed, or Failed.' : 'Enter a number from 0 to 10.'}</p>}
            <p class="personal-note" id="manual-final-hint">
              Entered grades are compared with the full export, which may include your row.
              {!categoricalOnly && ' Numeric grades have a class rank when you select your row.'}
            </p>
          </>
        )}
      </section>
      {ownFinal !== null && ownStanding && (
        <>
          <dl class="metrics personal-metrics" aria-label="My final grade comparison">
            <div class="metric">
              <dt><CircleUserRound size={16} aria-hidden="true" />My final grade</dt>
              <dd>{formatGrade(ownFinal)}</dd><dd class="metric-detail">Out of 10</dd>
            </div>
            <div class="metric">
              <dt><ChartNoAxesColumn size={16} aria-hidden="true" />{fromRow ? 'Peer average' : 'Export average'}</dt>
              <dd>{formatGrade(peerResults.mean)}</dd><dd class="metric-detail">{peerCount} numeric {peerCount === 1 ? 'grade' : 'grades'}</dd>
            </div>
            <div class="metric">
              <dt><Crosshair size={16} aria-hidden="true" />Difference</dt>
              <dd>{difference(ownFinal, peerResults.mean)}</dd><dd class="metric-detail">Points from average</dd>
            </div>
            <div class="metric">
              <dt><ListOrdered size={16} aria-hidden="true" />{fromRow ? 'Class rank' : 'Percentile'}</dt>
              <dd>{fromRow ? `#${ownStanding.higher + 1}` : formatGrade(ownStanding.percentile)}</dd>
              <dd class="metric-detail">{fromRow ? `Of ${peerCount + 1} graded${ownStanding.equal > 0 ? ' (tied)' : ''}` : `Among ${peerCount} exported grades`}</dd>
            </div>
          </dl>
          <div class="chart-layout">
            <Distribution summary={peerResults} myGrade={ownFinal} />
            <section class="panel outcomes" aria-labelledby="standing-title">
              <div class="panel-heading"><div><h2 id="standing-title">My standing</h2><p>{fromRow ? 'Classmates' : 'Exported records'} with a numeric final grade</p></div></div>
              <dl class="outcome-list">
                <div><dt>Below my grade</dt><dd>{ownStanding.lower}</dd></div>
                <div><dt>Same grade</dt><dd>{ownStanding.equal}</dd></div>
                <div><dt>Above my grade</dt><dd>{ownStanding.higher}</dd></div>
                <div><dt>{fromRow ? 'Peer median' : 'Export median'}</dt><dd>{formatGrade(peerResults.median)}</dd></div>
                {fromRow && <div><dt>Percentile</dt><dd>{formatGrade(ownStanding.percentile)}</dd></div>}
              </dl>
              <p class="chart-note">Percentile counts grades below yours plus half of any ties.</p>
            </section>
          </div>
        </>
      )}
      {typeof ownResult === 'string' && (
        <>
          <dl class="metrics personal-metrics two-metrics" aria-label="My final result comparison">
            <div class="metric">
              <dt><CircleUserRound size={16} aria-hidden="true" />My final result</dt>
              <dd>{formatFinalGrade(ownResult)}</dd>
            </div>
            <div class="metric">
              <dt><ChartNoAxesColumn size={16} aria-hidden="true" />{fromRow ? 'Peer pass rate' : 'Export pass rate'}</dt>
              <dd>{formatRate(peerResults.rate)}</dd><dd class="metric-detail">{peerResults.passed} of {peerResults.graded} graded</dd>
            </div>
          </dl>
          <Outcomes summary={peerResults} heading={fromRow ? 'Classmate outcomes' : 'Export outcomes'} />
        </>
      )}
      {selected && ownResult === null && <p class="personal-callout">Your selected row has no recorded final result. You can still compare its assessment scores.</p>}
      {(!fromRow || selected) && (
        <MyAssessments course={course} peers={peers} selected={selected} categoricalOnly={categoricalOnly} personal={personal} onChange={onChange} />
      )}
    </div>
  );
}

function MyAssessments({ course, peers, selected, categoricalOnly, personal, onChange }: {
  course: Course;
  peers: Course['students'];
  selected: Course['students'][number] | undefined;
  categoricalOnly: boolean;
  personal: PersonalGrades;
  onChange: (value: PersonalGrades) => void;
}) {
  const assessments = course.columns.flatMap((column, position) => {
    if (column.kind !== 'assessment') return [];
    const userScore = selected?.values[position] ?? null;
    const scores = describeScores(peers.map(({ values }) => values[position]));
    const hasNumeric = scores.numeric > 0 || typeof userScore === 'number';
    const reportsResult = scores.categorical > 0 || passFail(userScore) !== null || (categoricalOnly && !hasNumeric);
    return [{ ...column, ...scores, position, reportsResult, reportsNumber: hasNumeric || !reportsResult }];
  });
  if (!assessments.length) return null;
  const showResults = assessments.some(({ reportsResult }) => reportsResult);
  const showNumbers = assessments.some(({ reportsNumber }) => reportsNumber);

  return (
    <section class="panel full-table" aria-labelledby="my-assessments-title">
      <div class="panel-heading">
        <div>
          <h2 id="my-assessments-title">My assessment scores</h2>
          <p>{selected ? 'See how each of your recorded results compares.' : 'Enter any scores or results you want to compare.'}</p>
        </div>
      </div>
      <div class="table-scroll" tabIndex={0} role="region" aria-labelledby="my-assessments-title">
        <table class="my-assessments">
          <thead><tr>
            <th scope="col">Assessment</th><th scope="col">{showNumbers ? 'My score' : 'My result'}</th>
            {showNumbers && <><th scope="col">{selected ? 'Peer average' : 'Export average'}</th><th scope="col">Difference</th></>}
            {showResults && <th scope="col">{selected ? 'Peer pass rate' : 'Export pass rate'}</th>}
            <th scope="col">Records compared</th>
          </tr></thead>
          <tbody>
            {assessments.map((assessment) => {
              const entry = personal.scores[assessment.index] ?? '';
              const label = `My ${assessment.reportsNumber ? 'score' : 'result'} for ${assessment.name}${assessment.weight === null ? '' : `, ${assessment.weight}% weight`}`;
              const own = selected ? selected.values[assessment.position]
                : parseGradeNumber(entry) ?? (assessment.reportsResult && passFail(entry) ? entry : null);
              const invalid = !selected && entry.trim() !== '' && own === null;
              const updateScore = (value: string) => onChange({ ...personal, scores: { ...personal.scores, [assessment.index]: value } });
              return (
                <tr key={assessment.index}>
                  <th scope="row">
                    {assessment.group}
                    {assessment.items > 1 && <span class="table-secondary">Item {assessment.item} of {assessment.items}</span>}
                    {assessment.weight !== null && <span class="table-secondary">{assessment.weight}%</span>}
                  </th>
                  <td class="my-grade-cell">
                    {selected ? formatScore(own) : !assessment.reportsNumber ? (
                      <select aria-label={label} value={entry} onChange={(event) => updateScore(event.currentTarget.value)}>
                        <option value="">—</option><option>Passed</option><option>Failed</option>
                      </select>
                    ) : (
                      <>
                        <input inputMode={assessment.reportsResult ? 'text' : 'decimal'} aria-label={label}
                          value={entry} placeholder="—" aria-invalid={invalid} aria-describedby={invalid ? `score-error-${assessment.index}` : undefined}
                          onInput={(event) => updateScore(event.currentTarget.value)} />
                        {invalid && <span class="field-error" id={`score-error-${assessment.index}`}>
                          {assessment.reportsResult ? 'Enter a number, Passed, or Failed.' : 'Enter a number.'}
                        </span>}
                      </>
                    )}
                  </td>
                  {showNumbers && <><td>{formatGrade(assessment.mean)}</td><td>{difference(typeof own === 'number' ? own : null, assessment.mean)}</td></>}
                  {showResults && <td>{formatRate(assessment.rate)}</td>}
                  <td>{assessment.scored}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
