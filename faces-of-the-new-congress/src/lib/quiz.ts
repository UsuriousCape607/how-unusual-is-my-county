// Portrait → name quiz. The answer key is the person's record ID, never a display position, so shuffling the
// question order or the choice order can't change which answer is correct.

import type { Person } from "../types";
import { shuffle } from "./shuffle";

export const QUIZ_LENGTH = 10;
export const CHOICES = 4;

export interface QuizQuestion {
  personId: string; // the answer key
  choiceIds: string[]; // record IDs in display order; always contains personId exactly once
}

export interface Quiz {
  questions: QuizQuestion[];
  choicesPerQuestion: number;
  /** True when the deck has fewer than CHOICES people, so every question lists everyone (a practice fixture). */
  smallDeck: boolean;
}

/**
 * Questions come from `active` (the filtered deck). Wrong options come from `pool` (the whole deck in scope), same
 * chamber first, so a small filter such as "Review again" still gets four names when the deck has at least four people.
 */
export function buildQuiz(active: readonly Person[], pool: readonly Person[], length = QUIZ_LENGTH, rng: () => number = Math.random): Quiz {
  const byId = new Map<string, Person>();
  for (const p of [...pool, ...active]) byId.set(p.id, p);
  const everyone = [...byId.values()];
  const choicesPerQuestion = Math.min(CHOICES, everyone.length);
  const picked = shuffle(active, rng).slice(0, Math.max(0, length));
  const questions = picked.map((p) => {
    // Prefer wrong options from the same chamber (senators vs. senators is the useful distinction); top up from everyone.
    const same = shuffle(everyone.filter((o) => o.id !== p.id && o.chamber === p.chamber), rng).map((o) => o.id);
    const rest = shuffle(everyone.filter((o) => o.id !== p.id && o.chamber !== p.chamber), rng).map((o) => o.id);
    const others = [...same, ...rest].slice(0, choicesPerQuestion - 1);
    return { personId: p.id, choiceIds: shuffle([p.id, ...others], rng) };
  });
  return { questions, choicesPerQuestion, smallDeck: everyone.length < CHOICES };
}

export const isCorrect = (q: QuizQuestion, chosenId: string): boolean => chosenId === q.personId;

export type Answer = { chosenId: string; correct: boolean } | { skipped: true };

export interface QuizScore { correct: number; answered: number; skipped: number; missedIds: string[] }

export function scoreQuiz(questions: readonly QuizQuestion[], answers: readonly (Answer | undefined)[]): QuizScore {
  let correct = 0, answered = 0, skipped = 0;
  const missedIds: string[] = [];
  questions.forEach((q, i) => {
    const a = answers[i];
    if (!a) return;
    if ("skipped" in a) { skipped++; return; }
    answered++;
    if (a.correct) correct++;
    else missedIds.push(q.personId);
  });
  return { correct, answered, skipped, missedIds };
}
