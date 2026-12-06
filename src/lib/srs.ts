export type Status = "new" | "learning" | "difficult" | "almost" | "mastered";

export interface SrsState {
  ease: number;
  intervalDays: number;
  streak: number;
  correct: number;
  wrong: number;
}

/** Correct answers push the next review further out; wrong answers bring it back in ~10 minutes. */
export function review(s: SrsState, isCorrect: boolean, now = new Date()) {
  const next = { ...s };
  if (isCorrect) {
    next.correct += 1;
    next.streak += 1;
    next.ease = Math.min(3.0, s.ease + 0.1);
    next.intervalDays =
      s.streak === 0 ? 1 : s.streak === 1 ? 3 : Math.min(180, Math.round(s.intervalDays * next.ease));
  } else {
    next.wrong += 1;
    next.streak = 0;
    next.ease = Math.max(1.3, s.ease - 0.2);
    next.intervalDays = 10 / (60 * 24);
  }
  const due = new Date(now.getTime() + next.intervalDays * 86_400_000);
  return { state: next, dueAt: due.toISOString(), status: classify(next) };
}

export function classify(s: SrsState): Status {
  if (s.correct + s.wrong === 0) return "new";
  if (s.wrong >= 3 && s.wrong >= s.correct / 2 && s.streak < 2) return "difficult";
  if (s.streak >= 6 && s.intervalDays >= 21) return "mastered";
  if (s.streak >= 3) return "almost";
  return "learning";
}
