import { useCallback, useEffect, useRef } from "react";
import type { CardStatus, Person } from "../types";
import type { Progress } from "../lib/useProgress";
import { plural } from "../lib/format";
import { portraitSrc } from "../lib/deck";
import Icon from "./Icon";
import PersonFacts from "./PersonFacts";
import Portrait from "./Portrait";
import RecordChip from "./RecordChip";
import Sources from "./Sources";

export interface StudySession {
  ids: string[];
  index: number;
  revealed: boolean;
  finished: boolean;
  label: string;
}

interface Props {
  session: StudySession;
  people: Map<string, Person>;
  progress: Progress;
  onChange: (s: StudySession) => void;
  onRestart: () => void;
  onQuiz: (ids: string[]) => void;
  onHome: () => void;
  announce: (msg: string) => void;
}

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("input, textarea, select, [contenteditable='true']");
const isControl = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("button, a, summary");

export default function StudyView({ session, people, progress, onChange, onRestart, onQuiz, onHome, announce }: Props) {
  const cards = session.ids.map((id) => people.get(id)).filter((p): p is Person => !!p);
  const total = cards.length;
  const index = Math.min(session.index, Math.max(0, total - 1));
  const person = cards[index];
  const cardRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const focusAfter = useRef<"card" | "name" | null>(null);

  const status: CardStatus | undefined = person ? progress.status[person.id] : undefined;

  const go = useCallback((delta: number) => {
    if (!person) return;
    const next = index + delta;
    if (next < 0) return;
    if (next >= total) { onChange({ ...session, finished: true }); return; }
    focusAfter.current = "card";
    onChange({ ...session, index: next, revealed: false });
    announce(`Card ${next + 1} of ${total}. Who is this?`);
  }, [person, index, total, session, onChange, announce]);

  const reveal = useCallback(() => {
    if (!person || session.revealed) return;
    focusAfter.current = "name";
    progress.markStudied(person.id);
    onChange({ ...session, revealed: true });
  }, [person, session, onChange, progress]);

  const mark = useCallback((s: CardStatus) => {
    if (!person) return;
    const next = status === s ? null : s;
    progress.setStatus(person.id, next);
    progress.markStudied(person.id);
    if (!session.revealed) {
      focusAfter.current = "name";
      onChange({ ...session, revealed: true });
    }
    announce(next === "review" ? "Added to Review again." : next === "known" ? "Marked as known." : "Mark removed.");
  }, [person, status, progress, session, onChange, announce]);

  // Keyboard: ←/→ move, Enter/Space reveal (unless a button or link has focus), K = I know this, R = Review again.
  useEffect(() => {
    if (session.finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
      else if ((e.key === "Enter" || e.key === " ") && !isControl(e.target)) { e.preventDefault(); reveal(); }
      else if (e.key === "k" || e.key === "K") mark("known");
      else if (e.key === "r" || e.key === "R") mark("review");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, reveal, mark, session.finished]);

  useEffect(() => {
    if (focusAfter.current === "card") cardRef.current?.focus();
    if (focusAfter.current === "name") nameRef.current?.focus();
    focusAfter.current = null;
  });

  // Warm the next portrait so the next card appears without a blank frame.
  useEffect(() => {
    const next = cards[index + 1];
    if (next) new Image().src = portraitSrc(next.portrait_url);
  }, [cards, index]);

  if (!total) {
    return (
      <section className="panel" aria-labelledby="study-empty">
        <h2 id="study-empty" tabIndex={-1}>No cards to study</h2>
        <p>None of the cards in this set are in the deck any more.</p>
        <button className="btn" onClick={onHome}><Icon name="home" /> Back to home</button>
      </section>
    );
  }

  if (session.finished) {
    const known = cards.filter((p) => progress.status[p.id] === "known").length;
    const review = cards.filter((p) => progress.status[p.id] === "review").length;
    return (
      <section className="panel end-panel" aria-labelledby="study-done">
        <h2 id="study-done" tabIndex={-1} className="view-focus">End of this set</h2>
        <p>{plural(total, "card")} · {known} marked “I know this” · {review} in Review again</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => onQuiz(cards.map((p) => p.id))}>Quiz me on these</button>
          <button className="btn" onClick={onRestart}><Icon name="review" /> Study again (new order)</button>
          <button className="btn btn-quiet" onClick={onHome}><Icon name="home" /> Back to home</button>
        </div>
      </section>
    );
  }

  const revealed = session.revealed;
  return (
    <section className="study" aria-labelledby="study-title">
      <div className="view-head">
        <h2 id="study-title" className="view-title view-focus" tabIndex={-1}>Study cards <span className="muted">· {session.label}</span></h2>
        <p className="counter" aria-hidden="true">Card {index + 1} of {total}</p>
      </div>
      <div className="progress" aria-hidden="true"><span style={{ width: `${((index + 1) / total) * 100}%` }} /></div>

      <article className="card" ref={cardRef} tabIndex={-1} aria-label={`Card ${index + 1} of ${total}`}>
        <div className="card-portrait">
          <div className="chip-row"><RecordChip person={person} /></div>
          <Portrait key={person.id} url={person.portrait_url} position={person.portrait_position}
            alt={revealed ? `Portrait of ${person.full_name}` : `Portrait for card ${index + 1}; name hidden until you show the answer`} />
        </div>

        <div className="card-answer">
          {revealed ? (
            <div className="answer">
              <PersonFacts person={person} ref={nameRef} />
              {person.record_status !== "synthetic-demo" && <RecordChip person={person} withDate />}
              <Sources person={person} />
            </div>
          ) : (
            <div className="prompt">
              <p className="prompt-q">Who is this?</p>
              <p className="muted small">Say the name to yourself, then check.</p>
              <button className="btn btn-primary btn-wide" onClick={reveal}><Icon name="eye" /> Show answer</button>
            </div>
          )}

          <div className="mark-row" role="group" aria-label="How well do you know this person?">
            <button className={`btn btn-toggle ${status === "known" ? "is-on known" : ""}`} aria-pressed={status === "known"} onClick={() => mark("known")}>
              <Icon name="check" /> I know this
            </button>
            <button className={`btn btn-toggle ${status === "review" ? "is-on review" : ""}`} aria-pressed={status === "review"} onClick={() => mark("review")}>
              <Icon name="review" /> Review again
            </button>
          </div>
          <p className="mark-status" aria-hidden="true">
            {status === "review" ? "In your Review again set. Tap it again to take it out." : status === "known" ? "Marked “I know this”." : "\u00a0"}
          </p>
        </div>
      </article>

      <nav className="card-nav" aria-label="Cards">
        <button className="btn" onClick={() => go(-1)} disabled={index === 0}><Icon name="left" /> Previous</button>
        <span className="counter-mid" aria-live="off">{index + 1} / {total}</span>
        <button className="btn" onClick={() => go(1)}>{index === total - 1 ? "Finish" : "Next"} <Icon name="right" /></button>
      </nav>
      <p className="kbd-hint">Keys: <kbd>←</kbd> <kbd>→</kbd> move · <kbd>Space</kbd> or <kbd>Enter</kbd> show answer · <kbd>K</kbd> I know this · <kbd>R</kbd> Review again</p>
    </section>
  );
}
