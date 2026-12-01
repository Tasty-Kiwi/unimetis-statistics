import { ArrowDownToLine, ChartNoAxesColumn, ChevronRight, CircleUserRound, FileSpreadsheet, Layers3, Upload } from 'lucide-preact';

export function Welcome({ chooseFiles, loadDemo, busy }: {
  chooseFiles: () => void;
  loadDemo: () => void;
  busy: boolean;
}) {
  return (
    <>
      <section class="import-panel" aria-labelledby="import-title">
        <div class="import-content">
          <div class="import-icon"><FileSpreadsheet size={22} strokeWidth={1.7} /></div>
          <h2 id="import-title">Import your grade exports</h2>
          <p>Drop Unimetis AllGrades .xls files anywhere on this page, or choose them from your device.</p>
          <div class="import-actions">
            <button type="button" class="button button-light" onClick={chooseFiles} disabled={busy}><Upload size={17} />Choose files</button>
            <button type="button" class="button button-quiet" onClick={loadDemo} disabled={busy}>Try sample data<ChevronRight size={16} /></button>
          </div>
        </div>
        <div class="sheet-illustration" aria-hidden="true">
          <div class="sheet-shadow" />
          <div class="sheet-page">
            <div class="sheet-file"><FileSpreadsheet size={15} strokeWidth={1.8} /><span>AllGrades.xls</span></div>
            <div class="sheet-graph">
              {[22, 38, 31, 56, 70, 52, 83, 64].map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
            </div>
            <div class="sheet-line" /><div class="sheet-line short" />
          </div>
          <div class="sheet-arrow"><ArrowDownToLine size={23} strokeWidth={1.8} /></div>
        </div>
      </section>
      <section class="welcome-details" aria-labelledby="explore-title">
        <h2 id="explore-title">What you can explore</h2>
        <div class="welcome-features">
          <div><span class="feature-icon"><CircleUserRound size={19} /></span><h3>My comparison</h3><p>See where you rank and how your grades compare with classmates.</p></div>
          <div><span class="feature-icon"><Layers3 size={19} /></span><h3>Course comparisons</h3><p>Compare results across exports and see how students did on each assessment.</p></div>
          <div><span class="feature-icon"><ChartNoAxesColumn size={19} /></span><h3>Final grades</h3><p>See the distribution, average, median, and pass rate for each class.</p></div>
        </div>
      </section>
    </>
  );
}
