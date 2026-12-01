import { render } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import {
  ArrowUpFromLine, BookOpen, ChartNoAxesColumn, ChevronRight, CircleAlert,
  FileSpreadsheet, LayoutGrid, ShieldCheck, Trash2, Upload, X,
} from 'lucide-preact';
import '@fontsource-variable/plus-jakarta-sans';
import { CompareMe } from './compare-me';
import { Assessments, Comparison, Overview } from './dashboard';
import { demoCourses } from './demo';
import { summarize } from './grades';
import { readGradeExport } from './import';
import { MyOverview } from './my-overview';
import { defaultPersonalGrades, personalOverview, type PersonalCourse } from './personal';
import { Students } from './students';
import { useFileDrop } from './use-file-drop';
import { useWorkspace } from './use-workspace';
import { Welcome } from './welcome';
import { mergeExports } from './workspace';
import './styles.css';

type View = 'My comparison' | 'Overview' | 'Assessments' | 'Students';
const views: View[] = ['My comparison', 'Overview', 'Assessments', 'Students'];

function App() {
  const { courses, storageProblem, currentCourses, saveCourses } = useWorkspace();
  const [samples, setSamples] = useState<PersonalCourse[] | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [view, setView] = useState<View>('Overview');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const importing = useRef(false);
  const dragging = useFileDrop(importFiles, busy);

  const demo = samples !== null;
  const visibleCourses: PersonalCourse[] = samples ?? courses;
  const course = visibleCourses.find(({ id }) => id === selected);
  const currentPersonal = course ? course.personal ?? defaultPersonalGrades(course) : null;
  const summary = useMemo(
    () => summarize(course?.students ?? visibleCourses.flatMap((item) => item.students)),
    [course, visibleCourses],
  );
  const hasCourses = visibleCourses.length > 0;
  const mine = useMemo(() => personalOverview(visibleCourses), [visibleCourses]);
  const myGrades = new Map(mine.comparisons.map(({ course: item, result }) => [item.id, result]));

  function navigate(id: number | null) {
    setSelected(id);
    setView(id === null ? 'Overview' : 'My comparison');
    window.scrollTo(0, 0);
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  }

  async function importFiles(files: File[]) {
    if (importing.current || files.length === 0) return;
    importing.current = true;
    setBusy(true);
    setErrors([]);
    setNotice('');

    try {
      const results = await Promise.allSettled(files.map(async (file) => ({
        ...readGradeExport(await file.text(), file.name),
        modifiedAt: file.lastModified,
      })));
      const problems: string[] = [];
      const imports = results.flatMap((result, index) => {
        if (result.status === 'fulfilled') return [result.value];
        const reason = result.reason instanceof Error ? result.reason.message : 'The file could not be read.';
        problems.push(`${files[index].name} — ${reason}`);
        return [];
      });

      const before = currentCourses();
      const result = mergeExports(before, imports);
      if (result.changed) saveCourses(result.courses);
      if (result.added.length || result.updated.length) {
        setSamples(null);
        if (before.length === 0) navigate(result.added.length === 1 ? result.added[0] : null);
      }
      const messages = [];
      if (result.added.length) messages.push(`Imported ${result.added.length} ${result.added.length === 1 ? 'course' : 'courses'}.`);
      if (result.updated.length) messages.push(`Updated ${result.updated.length} ${result.updated.length === 1 ? 'course' : 'courses'}.`);
      if (result.duplicates) messages.push(`Skipped ${result.duplicates} duplicate ${result.duplicates === 1 ? 'export' : 'exports'}.`);
      if (result.older) messages.push(`Skipped ${result.older} older ${result.older === 1 ? 'export' : 'exports'}.`);
      if (result.needsRow) messages.push(`Choose your row again in ${result.needsRow} updated ${result.needsRow === 1 ? 'course' : 'courses'} without a unique Me marker.`);
      setNotice(messages.join(' '));
      setErrors(problems);
    } finally {
      importing.current = false;
      setBusy(false);
    }
  }

  function changeCourse(id: number, changes: Pick<PersonalCourse, 'personal' | 'credits'>) {
    const update = <T extends PersonalCourse>(items: T[]) => items.map((item) => item.id === id ? { ...item, ...changes } : item);
    if (demo) setSamples((items) => items ? update(items) : items);
    else saveCourses(update(currentCourses()));
  }

  function removeCourse(id: number) {
    saveCourses(currentCourses().filter((item) => item.id !== id));
    setNotice('Course export removed.');
    if (selected === id) navigate(null);
    else requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  }

  const chooseFiles = () => fileInput.current?.click();

  return (
    <div class="shell">
      <a class="skip-link" href="#main">Skip to content</a>
      {dragging && (
        <div class="drop-overlay" aria-hidden="true">
          <div><Upload size={27} /><strong>{busy ? 'Import in progress' : 'Drop to import grades'}</strong></div>
        </div>
      )}
      <input type="file" ref={fileInput} hidden multiple accept=".xls,.xml"
        onChange={(event) => {
          void importFiles(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }} />
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-mark"><ChartNoAxesColumn size={23} strokeWidth={2.6} aria-hidden="true" /></div>
          <div><strong>Unimetis</strong><span>Course statistics</span></div>
        </div>
        <nav class="workspace-nav" aria-label="Workspace">
          <button type="button" class={course ? 'nav-item' : 'nav-item current'} onClick={() => navigate(null)}
            aria-current={course ? undefined : 'page'}><LayoutGrid size={18} aria-hidden="true" />Overview</button>
          <div class="course-nav">
            <h2><BookOpen size={15} aria-hidden="true" />Courses{hasCourses && <span>{visibleCourses.length}</span>}</h2>
            {hasCourses ? (
              <ul>
                {visibleCourses.map((item) => (
                  <li key={item.id}>
                    <button class={course?.id === item.id ? 'nav-item current' : 'nav-item'} type="button"
                      aria-current={course?.id === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}>
                      <FileSpreadsheet size={16} aria-hidden="true" /><span>{item.name}</span>
                    </button>
                    {!demo && <button type="button" class="icon-button remove-button" disabled={busy}
                      aria-label={`Delete ${item.name}`} title={`Delete ${item.name}`} onClick={() => removeCourse(item.id)}>
                      <Trash2 size={15} aria-hidden="true" />
                    </button>}
                  </li>
                ))}
              </ul>
            ) : <p>No courses imported</p>}
          </div>
        </nav>
        <div class="privacy"><ShieldCheck size={18} aria-hidden="true" /><div><strong>Browser storage</strong><span>{storageProblem ? 'Saving is unavailable.' : 'Grades stay on this device.'}</span></div></div>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <div class="breadcrumb"><span>Workspace</span><ChevronRight size={14} aria-hidden="true" /><strong>{course ? 'Course' : 'Overview'}</strong></div>
          <button type="button" class="button button-primary" disabled={busy} onClick={chooseFiles}>
            <ArrowUpFromLine size={17} aria-hidden="true" />{busy ? 'Importing…' : 'Import files'}
          </button>
        </header>
        <main class="content" id="main">
          <div class="page-heading">
            <div class="page-title">
              <h1 ref={title} tabIndex={-1}>{course?.name ?? (hasCourses ? 'My grade overview' : 'Course analytics')}</h1>
              {course ? <p>{course.filename}</p> : !hasCourses && <p>Compare your grades with classmates and explore course results.</p>}
            </div>
          </div>
          {storageProblem && <div class="notice notice-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{storageProblem}</div>}
          {!!errors.length && (
            <div class="notice notice-error" role="alert">
              <CircleAlert size={18} aria-hidden="true" />
              <div><strong>{errors.length === 1 ? 'One file could not be imported' : `${errors.length} files could not be imported`}</strong>
                <ul>{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>
              </div>
              <button type="button" class="icon-button" aria-label="Dismiss import errors" onClick={() => setErrors([])}><X size={16} /></button>
            </div>
          )}
          {notice && (
            <div class="notice notice-info" role="status">
              <Upload size={16} aria-hidden="true" /><span>{notice}</span>
              <button type="button" class="icon-button" aria-label="Dismiss import status" onClick={() => setNotice('')}><X size={16} /></button>
            </div>
          )}
          {demo && (
            <div class="notice notice-info">
              <span><strong>Sample data</strong> · These courses use synthetic grades.</span>
              <button class="text-button" type="button" onClick={() => { setSamples(null); navigate(null); }}>Exit sample</button>
            </div>
          )}
          {course && (
            <nav class="view-nav" aria-label="Course views">
              {views.map((item) => <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}>{item}</button>)}
            </nav>
          )}
          {hasCourses && !course && (
            <>
              <MyOverview overview={mine} openCourse={navigate} setCredits={(id, credits) => changeCourse(id, { credits })} />
              <details class="panel class-statistics">
                <summary>Class statistics across all courses</summary>
                <div>
                  <Overview summary={summary} allCourses />
                  <Comparison courses={visibleCourses} openCourse={navigate} personalGrades={myGrades} />
                </div>
              </details>
            </>
          )}
          {course && currentPersonal && (
            <>
              {view === 'My comparison' && <CompareMe key={course.id} course={course} personal={currentPersonal}
                onChange={(personal) => changeCourse(course.id, { personal })} />}
              {view === 'Overview' && <Overview summary={summary} allCourses={false} />}
              {view === 'Assessments' && <Assessments course={course} />}
              {view === 'Students' && <Students key={course.id} course={course} me={currentPersonal.row} />}
            </>
          )}
          {!hasCourses && (
            <Welcome chooseFiles={chooseFiles} busy={busy}
              loadDemo={() => { setSamples(demoCourses); setNotice(''); setErrors([]); navigate(null); }} />
          )}
          <footer class="content-footer"><ShieldCheck size={15} aria-hidden="true" />{storageProblem ? 'Saving is unavailable.' : 'Grades are saved in this browser on this device.'}</footer>
        </main>
      </div>
    </div>
  );
}

render(<App />, document.getElementById('app')!);
