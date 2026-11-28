import { useCallback, useEffect, useRef, useState } from "react";
import type { Person } from "../types";
import type { QuizDirection } from "../lib/filters";
import type { Progress } from "../lib/useProgress";
import { isCorrect, scoreQuiz, type Answer, type Quiz } from "../lib/quiz";
import { plural } from "../lib/format";
import { seatLabel } from "../lib/states";
import Icon from "./Icon";
import PersonFacts from "./PersonFacts";
import Portrait from "./Portrait";
import RecordChip from "./RecordChip";

export interface QuizSession {
  activeIds: string[];
  label: string;
  direction: QuizDirection;
  quiz: Quiz;
  index: number;
  answers: (Answer | undefined)[];
  finished: boolean;
}

interface Props {
  session: QuizSession;
  people: Map<string, Person>;
  progress: Progress;
  onChange: (s: QuizSession) => void;
  onRetry: () => void;
  onReviewMissed: (ids: string[]) => void;
  onHome: () => void;
  announce: (msg: string) => void;
}

export default function QuizView({ session, people, progress, onChange, onRetry, onReviewMissed, onHome, announce }: Props) {
  const { quiz, index } = session;
  const total = quiz.questions.length;
  const q = quiz.questions[index];
  const answer = session.answers[index];
  const [unavailable, setUnavailable] = useState<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<"heading" | "next" | null>(null);
  const person = q ? people.get(q.personId) : undefined;

  const choose = useCallback((id: string) => {
    if (!q || answer || !person) return;
    const correct = isCorrect(q, id);
    const answers = session.answers.slice();
    answers[index] = { chosenId: id, correct };
    if (!correct) progress.addToReview([q.personId]);
    focusAfter.current = "next";
    onChange({ ...session, answers });
    const facts = `${person.full_name}, ${seatLabel(person)}.`;
    announce(correct ? `Correct. ${facts}` : `Not quite. You chose ${people.get(id)?.full_name ?? "another name"}. This is ${facts} Added to Review again.`);
  }, [q, answer, person, session, index, progress, onChange, announce, people]);

  const next = useCallback(() => {
    if (index + 1 >= total) {
      onChange({ ...session, finished: true });
      return;
    }
    focusAfter.current = "heading";
    onChange({ ...session, index: index + 1 });
    announce(`Question ${index + 2} of ${total}. Who is this?`);
  }, [index, total, session, onChange, announce]);

  const skip = useCallback(() => {
    const answers = session.answers.slice();
    answers[index] = { skipped: true };
    onChange({ ...session, answers });
    focusAfter.current = "next";
    announce("Question skipped because the portrait is unavailable. It is not scored.");
  }, [session, index, onChange, announce]);

  // Number keys 1–4 pick a choice.
  useEffect(() => {
    if (session.finished || !q || answer || unavailable === index) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= q.choiceIds.length) { e.preventDefault(); choose(q.choiceIds[n - 1]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session.finished, q, answer, unavailable, index, choose]);

  useEffect(() => {
    if (focusAfter.current === "heading") headingRef.current?.focus();
    if (focusAfter.current === "next") nextRef.current?.focus();
    focusAfter.current = null;
  });

  if (session.finished) {
    const score = scoreQuiz(quiz.questions, session.answers);
    const missed = score.missedIds.map((id) => people.get(id)).filter((p): p is Person => !!p);
    return (
      <section className="panel results" aria-labelledby="quiz-results">
        <p className="eyebrow">Quick quiz · {session.label}</p>
        <h2 id="quiz-results" className="view-focus" tabIndex={-1}>{score.correct} of {score.answered} correct</h2>
        {score.skipped > 0 && <p className="muted">{plural(score.skipped, "question")} skipped because the portrait was unavailable (not scored).</p>}
        <p className="muted small">A short practice round is a check-in for you, not a prediction of how an exam will go.</p>
        {missed.length > 0 ? (
          <>
            <h3>Missed this round</h3>
            <p className="small muted">These cards are now in Review again.</p>
            <ul className="person-list">
              {missed.map((p) => (
                <li key={p.id}>
                  <Portrait url={p.portrait_url} position={p.portrait_position} alt={`Portrait of ${p.full_name}`} size="thumb" />
                  <div className="pl-text"><strong>{p.full_name}</strong><br /><span className="muted small">{seatLabel(p)}</span></div>
                </li>
              ))}
            </ul>
          </>
        ) : score.answered > 0 ? <p>No misses this round.</p> : null}
        <div className="actions">
          {missed.length > 0 && <button className="btn btn-primary" onClick={() => onReviewMissed(missed.map((p) => p.id))}><Icon name="review" /> Review missed cards</button>}
          <button className={`btn ${missed.length ? "" : "btn-primary"}`} onClick={onRetry}>Try again</button>
          <button className="btn btn-quiet" onClick={onHome}><Icon name="home" /> Back to home</button>
        </div>
      </section>
    );
  }

  if (!q || !person) {
    return (
      <section className="panel" aria-labelledby="quiz-empty">
        <h2 id="quiz-empty" tabIndex={-1}>No questions</h2>
        <p>There are no cards to quiz on with these filters.</p>
        <button className="btn" onClick={onHome}><Icon name="home" /> Back to home</button>
      </section>
    );
  }

  const chosen = answer && !("skipped" in answer) ? answer : null;
  const skipped = !!answer && "skipped" in answer;
  const portraitMissing = unavailable === index;
  const nameMode = session.direction === "name";

  return (
    <section className="quiz" aria-labelledby="quiz-q">
      <div className="view-head">
        <p className="view-title">Quick quiz <span className="muted">· {nameMode ? "name → face" : "face → name"} · {session.label}</span></p>
        <p className="counter" aria-hidden="true">Question {index + 1} of {total}</p>
      </div>
      <div className="progress" aria-hidden="true"><span style={{ width: `${((index + (answer ? 1 : 0)) / total) * 100}%` }} /></div>

      <article className={`card ${nameMode ? "name-mode" : ""}`}>
        {nameMode ? (
          <div className="name-prompt">
            <div className="chip-row"><RecordChip person={person} /></div>
            <h2 id="quiz-q" className="prompt-q view-focus" ref={headingRef} tabIndex={-1}>
              <span className="sr-only">Question {index + 1} of {total}. </span>
              <span className="prompt-lead">Which one is</span> {person.full_name}?
            </h2>
            <p className="muted small">Pick the face. Names of all four appear after you answer.</p>
          </div>
        ) : (
          <div className="card-portrait">
            <div className="chip-row"><RecordChip person={person} /></div>
            <Portrait key={`${index}-${person.id}`} url={person.portrait_url} position={person.portrait_position} alt={`Portrait for question ${index + 1} of ${total}`}
              onUnavailable={() => setUnavailable(index)} />
          </div>
        )}

        <div className="card-answer">
          {!nameMode && (
            <h2 id="quiz-q" className="prompt-q view-focus" ref={headingRef} tabIndex={-1}>
              <span className="sr-only">Question {index + 1} of {total}. </span>Who is this?
            </h2>
          )}
          {quiz.smallDeck && <p className="note small">Practice fixture: this deck has only {plural(quiz.choicesPerQuestion, "person", "people")}, so every question lists all of them.</p>}

          {portraitMissing && !answer ? (
            <div className="note">
              <p>{nameMode ? "A portrait in this question didn’t load" : "This portrait didn’t load"}, so this question can’t be asked fairly.</p>
              <button className="btn" onClick={skip}>Skip question</button>
            </div>
          ) : !skipped && nameMode ? (
            <ol className="face-choices" aria-label="Choose a face">
              {q.choiceIds.map((id, i) => {
                const p = people.get(id);
                if (!p) return null;
                const isAnswer = id === q.personId;
                const picked = chosen?.chosenId === id;
                const state = !chosen ? "" : isAnswer ? "is-correct" : picked ? "is-wrong" : "is-dim";
                return (
                  <li key={id}>
                    <button className={`face-choice ${state}`} data-id={id} onClick={() => choose(id)} disabled={!!answer}
                      aria-label={chosen ? `${p.full_name}${isAnswer ? ", correct answer" : picked ? ", your answer" : ""}` : `Face ${i + 1}`}>
                      <span className="choice-num" aria-hidden="true">{i + 1}</span>
                      <Portrait key={`${index}-${id}`} url={p.portrait_url} position={p.portrait_position} alt="" size="tile" onUnavailable={() => setUnavailable(index)} />
                      {chosen && <span className="face-choice-name">{p.full_name}</span>}
                      {chosen && isAnswer && <span className="choice-tag"><Icon name="check" size={14} /> Correct answer</span>}
                      {chosen && picked && !isAnswer && <span className="choice-tag"><Icon name="x" size={14} /> Your answer</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : !skipped && (
            <ol className="choices" aria-label="Choose a name">
              {q.choiceIds.map((id, i) => {
                const p = people.get(id);
                const isAnswer = id === q.personId;
                const picked = chosen?.chosenId === id;
                const state = !chosen ? "" : isAnswer ? "is-correct" : picked ? "is-wrong" : "is-dim";
                return (
                  <li key={id}>
                    <button className={`choice ${state}`} data-id={id} onClick={() => choose(id)} disabled={!!answer}
                      aria-describedby={chosen && (isAnswer || picked) ? `tag-${id}` : undefined}>
                      <span className="choice-num" aria-hidden="true">{i + 1}</span>
                      <span className="choice-name">{p?.full_name ?? "Unknown"}</span>
                      {chosen && isAnswer && <span className="choice-tag" id={`tag-${id}`}><Icon name="check" size={16} /> Correct answer</span>}
                      {chosen && picked && !isAnswer && <span className="choice-tag" id={`tag-${id}`}><Icon name="x" size={16} /> Your answer</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {chosen && (
            <div className={`feedback ${chosen.correct ? "ok" : "bad"}`}>
              <p className="feedback-head">
                <Icon name={chosen.correct ? "check" : "x"} size={20} />
                {chosen.correct ? "Correct" : "Not quite"}
              </p>
              <PersonFacts person={person} headingLevel={3} />
              {!chosen.correct && <p className="small">Added to Review again.</p>}
            </div>
          )}

          {answer && (
            <button className="btn btn-primary btn-wide" ref={nextRef} onClick={next}>
              {index + 1 >= total ? "See results" : "Next question"} <Icon name="right" />
            </button>
          )}
          {!answer && !portraitMissing && <p className="kbd-hint">Keys: <kbd>1</kbd>–<kbd>{q.choiceIds.length}</kbd> choose · <kbd>Enter</kbd> continue</p>}
        </div>
      </article>
      <p className="quiz-exit"><button className="btn-link" onClick={onHome}>End quiz and go home</button></p>
    </section>
  );
}
