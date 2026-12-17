import type { Lesson, Module } from "@/types/curriculum";
import { module01Networking } from "./modules/module01-networking";
import { module02Compute } from "./modules/module02-compute";
import { module03Storage } from "./modules/module03-storage";
import { module04Security } from "./modules/module04-security";
import { module05Reliability } from "./modules/module05-reliability";
import { module06Architectures } from "./modules/module06-architectures";

export const CURRICULUM_MODULES: Module[] = [
  module01Networking,
  module02Compute,
  module03Storage,
  module04Security,
  module05Reliability,
  module06Architectures,
];

export const ALL_LESSONS: Lesson[] = CURRICULUM_MODULES.flatMap((m) => m.lessons);

export const TOTAL_LESSONS = ALL_LESSONS.length;

export function getLessonBySlug(slug: string): {
  lesson: Lesson;
  module: Module;
  prevLesson?: Lesson;
  nextLesson?: Lesson;
} | null {
  const idx = ALL_LESSONS.findIndex((l) => l.slug === slug);
  if (idx === -1) return null;

  const lesson = ALL_LESSONS[idx];
  const mod = CURRICULUM_MODULES.find((m) => m.id === lesson.moduleId);
  if (!mod) return null;

  return {
    lesson,
    module: mod,
    prevLesson: idx > 0 ? ALL_LESSONS[idx - 1] : undefined,
    nextLesson: idx < ALL_LESSONS.length - 1 ? ALL_LESSONS[idx + 1] : undefined,
  };
}
