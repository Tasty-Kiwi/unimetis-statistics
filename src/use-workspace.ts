import { useEffect, useRef, useState } from 'preact/hooks';
import { readStoredCourses, storageKey, type StoredCourse } from './workspace';

interface Workspace {
  courses: StoredCourse[];
  snapshot: string | null;
  problem: string | null;
}

function loadWorkspace(): Workspace {
  try {
    const snapshot = window.localStorage.getItem(storageKey);
    return { courses: readStoredCourses(snapshot), snapshot, problem: null };
  } catch {
    return { courses: [], snapshot: null, problem: 'Saved grades could not be loaded from this browser.' };
  }
}

export function useWorkspace() {
  const [workspace, setWorkspace] = useState(loadWorkspace);
  const latest = useRef(workspace);
  const unsaved = useRef(false);

  function apply(next: Workspace) {
    latest.current = next;
    setWorkspace(next);
  }

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (unsaved.current || (event.key !== storageKey && event.key !== null)) return;
      const current = loadWorkspace();
      apply(current.problem ? { ...latest.current, problem: current.problem } : current);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function currentCourses() {
    if (unsaved.current) return latest.current.courses;
    try {
      const snapshot = window.localStorage.getItem(storageKey);
      if (snapshot !== latest.current.snapshot) return readStoredCourses(snapshot);
    } catch {
      // The in-memory workspace remains available while storage is inaccessible.
    }
    return latest.current.courses;
  }

  function saveCourses(courses: StoredCourse[]) {
    try {
      const snapshot = JSON.stringify(courses);
      window.localStorage.setItem(storageKey, snapshot);
      unsaved.current = false;
      apply({ courses, snapshot, problem: null });
    } catch {
      unsaved.current = true;
      apply({ ...latest.current, courses, problem: 'This browser could not save your changes. They are available in this tab until you reload or close it.' });
    }
  }

  return { courses: workspace.courses, storageProblem: workspace.problem, currentCourses, saveCourses };
}
