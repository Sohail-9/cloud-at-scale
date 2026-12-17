"use client";

import { createContext, createElement, useContext, type ReactNode, useCallback, useEffect, useState } from "react";

import { ALL_LESSONS, TOTAL_LESSONS } from "@/data/curriculum";

const validSlugs = new Set(ALL_LESSONS.map((lesson) => lesson.slug));
const STORAGE_KEY = "cloudscale_completed_lessons_v1";

function useCourseProgress(totalLessons = TOTAL_LESSONS) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCompleted([...new Set<string>(parsed.filter((item) => validSlugs.has(item)))]);
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const persist = useCallback((next: string[]) => {
    setCompleted(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleLesson = useCallback(
    (slug: string) => {
      const exists = completed.includes(slug);
      const next = exists ? completed.filter((s) => s !== slug) : [...completed, slug];
      persist(next);
    },
    [completed, persist]
  );

  const markCompleted = useCallback(
    (slug: string) => {
      if (!completed.includes(slug)) {
        persist([...completed, slug]);
      }
    },
    [completed, persist]
  );

  const resetProgress = useCallback(() => {
    persist([]);
  }, [persist]);

  const isCompleted = useCallback(
    (slug: string) => completed.includes(slug),
    [completed]
  );

  const percentage = totalLessons > 0 ? Math.round((completed.length / totalLessons) * 100) : 0;

  return {
    completed,
    hydrated,
    totalLessons,
    percentage,
    isCompleted,
    toggleLesson,
    markCompleted,
    resetProgress,
  };
}


const ProgressContext = createContext<ReturnType<typeof useCourseProgress> | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const value = useCourseProgress();
  return createElement(ProgressContext.Provider, { value }, children);
}

export function useProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error("Missing ProgressProvider");
  return progress;
}
