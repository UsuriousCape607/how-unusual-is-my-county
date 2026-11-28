import { useId, useMemo, useRef, useState } from "react";
import type { LoadedDeck, Person } from "../types";
import type { Progress } from "../lib/useProgress";
import { applyFilters, searchByName, type Filters, type ViewFilter } from "../lib/filters";
import { QUIZ_LENGTH } from "../lib/quiz";
import { plural } from "../lib/format";
import { seatLabel, stateName } from "../lib/states";
import AboutDeck from "./AboutDeck";
import Portrait from "./Portrait";

interface Props {
  deck: LoadedDeck;
  progress: Progress;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onStudy: (ids: string[], opts?: { firstId?: string }) => void;
  onQuiz: (ids: string[]) => void;
  onDemo: () => void;
}

export default function Home({ deck, progress, filters, setFilters, onStudy, onQuiz, onDemo }: Props) {
  const { people, meta } = deck;
  const filterName = useId();
  const reviewCount = people.filter((p) => progress.status[p.id] === "review").length;
  const active = useMemo(() => applyFilters(people, filters, progress.status), [people, filters, progress.status]);
  const states = useMemo(() => [...new Set(people.map((p) => p.state))].sort((a, b) => stateName(a).localeCompare(stateName(b))), [people]);
  const parties = useMemo(() => [...new Set(people.flatMap((p) => (p.party ? [p.party] : [])))].sort(), [people]);
  const counts: Record<ViewFilter, number> = {
    all: people.length,
    House: people.filter((p) => p.chamber === "House").length,
    Senate: people.filter((p) => p.chamber === "Senate").length,
    review: reviewCount,
  };

  if (meta.kind === "real" && people.length === 0) {
    return (
      <>
        <section className="panel awaiting" aria-labelledby="awaiting-title">
          <p className="eyebrow">120th Congress deck</p>
          <h2 id="awaiting-title" className="view-focus" tabIndex={-1}>Awaiting verified roster</h2>
          <p>
            No cards yet. A person appears here only after their election result, seat and entry status are checked
            against official sources and their portrait has a recorded credit and permission to use it.
          </p>
          <p className="muted small">
            The 120th Congress convenes on January 3, 2027. Today’s official House and Senate member lists describe the
            119th Congress, so they are not used as the incoming roster.
            {deck.heldBack.length > 0 && <> {plural(deck.heldBack.length, "record is", "records are")} on file but held back until verified and complete.</>}
          </p>
          <div className="actions">
            <button className="btn btn-primary" onClick={onDemo}>Try the synthetic demo</button>
          </div>
          <p className="tiny">The demo uses invented people with drawn portraits. It is kept separate from this deck.</p>
        </section>
        <AboutDeck deck={deck} />
      </>
    );
  }

  const quizLen = Math.min(QUIZ_LENGTH, active.length);

  return (
    <>
      <section className="summary" aria-label="This deck">
        <div className="stat"><strong>{people.length}</strong><span>{people.length === 1 ? "person" : "people"} in this deck</span></div>
        <div className="stat"><strong>{progress.studied.size}</strong><span>studied this session</span></div>
        <div className="stat"><strong>{reviewCount}</strong><span>in Review again</span></div>
      </section>

      <section className="setup" aria-labelledby="setup-title">
        <h2 id="setup-title" className="section-title view-focus" tabIndex={-1}>Choose cards</h2>
        <fieldset className="segmented">
          <legend className="sr-only">Show</legend>
          {(["all", "House", "Senate", "review"] as ViewFilter[]).map((v) => (
            <label key={v} className={filters.view === v ? "is-on" : ""}>
              <input type="radio" name={filterName} value={v} checked={filters.view === v}
                onChange={() => setFilters({ ...filters, view: v })} />
              <span>{{ all: "All", House: "House", Senate: "Senate", review: "Review again" }[v]}</span>
              <span className="seg-count">{counts[v]}</span>
            </label>
          ))}
        </fieldset>

        {(states.length > 1 || parties.length > 0) && (
          <details className="more-filters" open={!!(filters.state || filters.party)}>
            <summary>More filters{filters.state || filters.party ? " (on)" : ""}</summary>
            <div className="filter-fields">
              <label>State
                <select value={filters.state} onChange={(e) => setFilters({ ...filters, state: e.target.value })}>
                  <option value="">All states</option>
                  {states.map((s) => <option key={s} value={s}>{stateName(s)}</option>)}
                </select>
              </label>
              {parties.length > 0 && (
                <label>Party
                  <select value={filters.party} onChange={(e) => setFilters({ ...filters, party: e.target.value })}>
                    <option value="">All parties</option>
                    {parties.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
              )}
              {(filters.state || filters.party) && (
                <button className="btn-link" onClick={() => setFilters({ ...filters, state: "", party: "" })}>Clear</button>
              )}
            </div>
          </details>
        )}

        <div className="start-actions">
          <button className="btn btn-primary btn-big" disabled={!active.length} onClick={() => onStudy(active.map((p) => p.id))}>
            <span>Study cards</span><span className="btn-sub">{plural(active.length, "card")}</span>
          </button>
          <button className="btn btn-big" disabled={!active.length} onClick={() => onQuiz(active.map((p) => p.id))}>
            <span>Quick quiz</span><span className="btn-sub">{quizLen ? plural(quizLen, "question") : "no questions"} · face → name</span>
          </button>
        </div>
        {!active.length && (
          <p className="note small" role="status">
            {filters.view === "review"
              ? "Review again is empty. Mark cards with “Review again” while studying, or miss one in a quiz, and they’ll collect here."
              : "No cards match these filters. Try All or clear the state and party filters."}
          </p>
        )}
        {people.length > 0 && people.length < 4 && <p className="note small">Practice fixture: with fewer than four people, each quiz question lists every name.</p>}
      </section>

      <NameSearch people={people} onOpen={(id) => onStudy(active.some((p) => p.id === id) ? active.map((p) => p.id) : [id], { firstId: id })} />

      <ResetProgress deckTitle={meta.kind === "demo" ? "the synthetic demo deck" : "this deck"} onReset={progress.reset}
        hasProgress={Object.keys(progress.status).length > 0 || progress.studied.size > 0} />

      <AboutDeck deck={deck} />
    </>
  );
}

function NameSearch({ people, onOpen }: { people: Person[]; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const results = searchByName(people, q);
  const inputId = useId();
  return (
    <section className="search" aria-labelledby="search-title">
      <h2 id="search-title" className="section-title">Look up a name</h2>
      <p className="muted small">For reference. Recall practice works better from the face first.</p>
      <label htmlFor={inputId} className="sr-only">Name</label>
      <input id={inputId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Castellanos" autoComplete="off" spellCheck={false} />
      {q.trim() && (
        results.length ? (
          <ul className="person-list search-results" aria-label="Matching names">
            {results.map((p) => (
              <li key={p.id}>
                <Portrait url={p.portrait_url} alt={`Portrait of ${p.full_name}`} size="thumb" />
                <div className="pl-text"><strong>{p.full_name}</strong><br /><span className="muted small">{seatLabel(p)}</span></div>
                <button className="btn btn-small" onClick={() => onOpen(p.id)}>Open card</button>
              </li>
            ))}
          </ul>
        ) : <p className="small" role="status">No one in this deck matches “{q.trim()}”.</p>
      )}
    </section>
  );
}

function ResetProgress({ deckTitle, onReset, hasProgress }: { deckTitle: string; onReset: () => void; hasProgress: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <section className="reset" aria-labelledby="reset-title">
      <h2 id="reset-title" className="section-title">Your progress</h2>
      <p className="muted small">Saved only in this browser. No account, nothing sent anywhere.</p>
      {!confirming ? (
        <>
          <button className="btn btn-quiet" disabled={!hasProgress} onClick={() => { setConfirming(true); setDone(false); requestAnimationFrame(() => cancelRef.current?.focus()); }}>
            Reset progress…
          </button>
          {done && <p className="small" role="status">Progress cleared.</p>}
        </>
      ) : (
        <div className="confirm" role="group" aria-labelledby="reset-q">
          <p id="reset-q">Clear every “I know this”, “Review again” and studied mark for {deckTitle}? This can’t be undone.</p>
          <div className="actions">
            <button className="btn btn-danger" onClick={() => { onReset(); setConfirming(false); setDone(true); }}>Reset progress</button>
            <button className="btn" ref={cancelRef} onClick={() => setConfirming(false)}>Keep my progress</button>
          </div>
        </div>
      )}
    </section>
  );
}
