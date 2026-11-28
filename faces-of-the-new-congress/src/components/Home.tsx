import { useId, useMemo, useRef, useState } from "react";
import type { LoadedDeck, Person } from "../types";
import type { Progress } from "../lib/useProgress";
import { applyFilters, inScope, searchByName, type Filters, type ViewFilter } from "../lib/filters";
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
  onBrowse: () => void;
  onDemo: () => void;
}

export default function Home({ deck, progress, filters, setFilters, onStudy, onQuiz, onBrowse, onDemo }: Props) {
  const { meta } = deck;
  const people = useMemo(() => inScope(deck.people, filters), [deck.people, filters]);
  const switchers = deck.people.filter((p) => p.entry_status === "chamber-switch").length;
  const filterName = useId();
  const reviewCount = people.filter((p) => progress.status[p.id] === "review").length;
  const active = useMemo(() => applyFilters(deck.people, filters, progress.status), [deck.people, filters, progress.status]);
  const studyIds = (filters.skipKnown ? active.filter((p) => progress.status[p.id] !== "known") : active).map((p) => p.id);
  const knownInActive = active.length - active.filter((p) => progress.status[p.id] !== "known").length;
  const states = useMemo(() => [...new Set(people.map((p) => p.state))].sort((a, b) => stateName(a).localeCompare(stateName(b))), [people]);
  const parties = useMemo(() => [...new Set(people.flatMap((p) => (p.party ? [p.party] : [])))].sort(), [people]);
  const counts: Record<ViewFilter, number> = {
    all: people.length,
    House: people.filter((p) => p.chamber === "House").length,
    Senate: people.filter((p) => p.chamber === "Senate").length,
    review: reviewCount,
  };
  const noPortrait = deck.heldBack.filter((h) => h.person).length;
  const moreOn = !!(filters.state || filters.party || filters.includeSwitch);

  if (meta.kind === "real" && deck.people.length === 0) {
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
      {meta.basis_note && (
        <section className="basis-note" aria-label="About this roster">
          <p><strong>Unofficial roster.</strong> {meta.basis_note.replace(/^Unofficial roster\.\s*/, "")}</p>
          {(noPortrait > 0 || meta.pending_seats.length > 0) && (
            <p className="small">
              {[noPortrait ? `${plural(noPortrait, "person", "people")} without a usable portrait yet` : "",
                meta.pending_seats.length ? `${plural(meta.pending_seats.length, "seat")} still open` : ""].filter(Boolean).join(" and ")} — listed
              under <a href="#about" onClick={(e) => { e.preventDefault(); const d = document.getElementById("about") as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth" }); } }}>About this deck</a>.
            </p>
          )}
        </section>
      )}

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

        {(states.length > 1 || parties.length > 0 || switchers > 0) && (
          <details className="more-filters" open={moreOn}>
            <summary>More filters{moreOn ? " (on)" : ""}</summary>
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
            {switchers > 0 && (
              <label className="check">
                <input type="checkbox" checked={filters.includeSwitch} onChange={(e) => setFilters({ ...filters, includeSwitch: e.target.checked })} />
                <span>Include {plural(switchers, "House member")} moving to the Senate <span className="muted">(already in Congress, so left out by default)</span></span>
              </label>
            )}
          </details>
        )}

        <div className="start-actions">
          <button className="btn btn-primary btn-big" disabled={!studyIds.length} onClick={() => onStudy(studyIds)}>
            <span>Study cards</span><span className="btn-sub">{plural(studyIds.length, "card")}</span>
          </button>
          <button className="btn btn-big" disabled={!active.length} onClick={() => onQuiz(active.map((p) => p.id))}>
            <span>Quick quiz</span><span className="btn-sub">{quizLen ? plural(quizLen, "question") : "no questions"} · {filters.quizDirection === "name" ? "name → face" : "face → name"}</span>
          </button>
        </div>
        <fieldset className="mini-seg">
          <legend>Quiz direction</legend>
          {([["face", "Face → name"], ["name", "Name → face"]] as const).map(([v, label]) => (
            <label key={v} className={filters.quizDirection === v ? "is-on" : ""}>
              <input type="radio" name={`${filterName}-dir`} value={v} checked={filters.quizDirection === v}
                onChange={() => setFilters({ ...filters, quizDirection: v })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <div className="study-options">
          {knownInActive > 0 && (
            <label className="check">
              <input type="checkbox" checked={filters.skipKnown} onChange={(e) => setFilters({ ...filters, skipKnown: e.target.checked })} />
              <span>Skip the {plural(knownInActive, "card")} marked “I know this” when studying</span>
            </label>
          )}
          <button className="btn btn-quiet btn-small browse-link" disabled={!active.length} onClick={onBrowse}>Browse all {active.length} faces →</button>
        </div>
        {active.length > 0 && !studyIds.length && <p className="note small" role="status">You’ve marked every card here “I know this”. Untick “Skip” to study them again, or take a quiz.</p>}
        {!active.length && (
          <p className="note small" role="status">
            {filters.view === "review"
              ? "Review again is empty. Mark cards with “Review again” while studying, or miss one in a quiz, and they’ll collect here."
              : "No cards match these filters. Try All or clear the state and party filters."}
          </p>
        )}
        {people.length > 0 && people.length < 4 && <p className="note small">Practice fixture: with fewer than four people, each quiz question lists every name.</p>}
      </section>

      <NameSearch people={deck.people} onOpen={(id) => onStudy(active.some((p) => p.id === id) ? active.map((p) => p.id) : [id], { firstId: id })} />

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
      <input id={inputId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={people.length ? `e.g. ${[...people].sort((a, b) => a.full_name.localeCompare(b.full_name))[0].full_name.split(" ").slice(-1)[0]}` : ""} autoComplete="off" spellCheck={false} />
      {q.trim() && (
        results.length ? (
          <ul className="person-list search-results" aria-label="Matching names">
            {results.map((p) => (
              <li key={p.id}>
                <Portrait url={p.portrait_url} position={p.portrait_position} alt={`Portrait of ${p.full_name}`} size="thumb" />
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
