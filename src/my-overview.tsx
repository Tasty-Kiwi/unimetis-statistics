import { ArrowUpRight, ChartNoAxesColumn, Crosshair, GraduationCap, Layers3 } from 'lucide-preact';
import { formatFinalGrade, formatGrade, formatGradeDifference, formatRate } from './grades';
import { parseCredits, type personalOverview } from './personal';

export function MyOverview({ overview, openCourse, setCredits }: {
  overview: ReturnType<typeof personalOverview>;
  openCourse: (id: number) => void;
  setCredits: (id: number, credits: string) => void;
}) {
  const metrics = [
    { label: 'My average grade', value: formatGrade(overview.averageGrade), icon: ChartNoAxesColumn,
      detail: overview.numericCourses ? `Across ${overview.numericCourses} numeric finals` : 'Find your grades in each course' },
    { label: 'Assessment-weighted', value: formatGrade(overview.assessmentAverage), icon: Layers3,
      detail: overview.assessmentCourses ? `Across ${overview.assessmentCourses} courses with scores` : 'Uses recorded assessment scores' },
    { label: 'Credit-weighted', value: formatGrade(overview.creditAverage), icon: GraduationCap,
      detail: overview.creditCourses ? `Across ${overview.creditCourses} courses with credits and numeric finals` : 'Add ECTS credits in the table' },
    { label: 'Average vs. peers', value: formatGradeDifference(overview.averageDifference), icon: Crosshair,
      detail: overview.comparedCourses ? `Points across ${overview.comparedCourses} comparable courses` : 'Needs grades for you and your peers' },
  ];

  return (
    <>
      <dl class="metrics" aria-label="My grade averages">
        {metrics.map((metric) => (
          <div class="metric" key={metric.label}>
            <dt><metric.icon size={16} aria-hidden="true" />{metric.label}</dt>
            <dd>{metric.value}</dd><dd class="metric-detail">{metric.detail}</dd>
          </div>
        ))}
      </dl>
      <section class="panel full-table my-overview" aria-labelledby="my-overview-title">
        <div class="panel-heading">
          <div>
            <h2 id="my-overview-title">My grades by course</h2>
            <p>Open a course to see the full comparison, mark your row, or enter grades.</p>
            <p class="mobile-table-note">Scroll for weighted scores and ECTS credits.</p>
          </div>
        </div>
        <div class="table-scroll" tabIndex={0} role="region" aria-labelledby="my-overview-title">
          <table>
            <thead>
              <tr><th scope="col">Course</th><th scope="col">My final grade</th><th scope="col">Class comparison</th><th scope="col">My standing</th><th scope="col">Weighted assessments</th><th scope="col">ECTS credits</th></tr>
            </thead>
            <tbody>
              {overview.comparisons.map(({ course, selected, summary, result, positions, assessments, difference }) => {
                const passFail = typeof result === 'string' || (result === null && summary.categorical > 0 && summary.numeric === 0);
                const entered = course.credits ?? '';
                const invalidCredits = entered.trim() !== '' && parseCredits(entered) === null;
                let rank = '—';
                if (positions && selected) rank = `#${positions.higher + 1} of ${summary.numeric + 1}`;
                else if (positions?.percentile != null) rank = formatGrade(positions.percentile);
                return (
                  <tr key={course.id}>
                    <th scope="row"><button type="button" class="course-link" onClick={() => openCourse(course.id)}>{course.name}<ArrowUpRight size={14} aria-hidden="true" /></button></th>
                    <td class="my-grade-cell">{formatFinalGrade(result)}</td>
                    <td>
                      {passFail ? formatRate(summary.rate) : formatGrade(summary.mean)}
                      <span class="table-secondary">{selected ? 'Peer' : 'Export'} {passFail ? 'pass rate' : 'average'}</span>
                      {difference !== null && <span class="comparison-difference">{formatGradeDifference(difference)} points</span>}
                    </td>
                    <td>
                      {rank}
                      {selected && !!positions?.equal && <span class="table-secondary">Tied</span>}
                      {!selected && positions?.percentile != null && <span class="table-secondary">Percentile</span>}
                    </td>
                    <td>
                      {formatGrade(assessments.grade)}
                      {assessments.grade !== null && assessments.gradedWeight < assessments.totalWeight && (
                        <span class="table-secondary">{formatGrade(assessments.gradedWeight)} of {formatGrade(assessments.totalWeight)} weight recorded</span>
                      )}
                    </td>
                    <td>
                      <input class="credits-input" inputMode="decimal" aria-label={`ECTS credits for ${course.name}`} placeholder="—"
                        value={entered} aria-invalid={invalidCredits} aria-describedby={invalidCredits ? `credits-error-${course.id}` : undefined}
                        onInput={(event) => setCredits(course.id, event.currentTarget.value)} />
                      {invalidCredits && <span class="field-error" id={`credits-error-${course.id}`}>Enter positive credits.</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <details class="average-definitions">
          <summary>How averages are calculated</summary>
          <ul>
            <li>My average grade gives each course with a numeric final grade equal weight.</li>
            <li>Assessment-weighted grades use each recorded numeric score and its published weight. The overview averages the resulting course scores equally.</li>
            <li>Credit-weighted grades give more weight to courses with more ECTS credits. Only numeric finals with entered credits count.</li>
            <li>The peer comparison averages the difference from each course’s peer mean. Manually entered grades use the full export as the reference.</li>
          </ul>
        </details>
      </section>
    </>
  );
}
