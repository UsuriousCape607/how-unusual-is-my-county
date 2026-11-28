import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DeckKind, LoadedDeck, Person } from "./types";
import { loadDeck } from "./lib/deck";
import { applyFilters, filterLabel, inScope, NO_FILTERS, type Filters } from "./lib/filters";
import { formatDate } from "./lib/format";
import { buildQuiz } from "./lib/quiz";
import { parseHash, toHash, type Route } from "./lib/route";
import { studyOrder } from "./lib/shuffle";
import { useProgress } from "./lib/useProgress";
import BrowseView from "./components/BrowseView";
import CreditsView from "./components/CreditsView";
import Home from "./components/Home";
import Icon from "./components/Icon";
import QuizView, { type QuizSession } from "./components/QuizView";
import StudyView, { type StudySession } from "./components/StudyView";

type DeckState = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; deck: LoadedDeck };

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [decks, setDecks] = useState<Record<DeckKind, DeckState>>({ real: { state: "loading" }, demo: { state: "loading" } });
  const [filters, setFilters] = useState<Record<DeckKind, Filters>>({ real: NO_FILTERS, demo: NO_FILTERS });
  const [study, setStudy] = useState<(StudySession & { deck: DeckKind }) | null>(null);
  const [quiz, setQuiz] = useState<(QuizSession & { deck: DeckKind }) | null>(null);
  const [live, setLive] = useState("");

  useEffect(() => {
    (["real", "demo"] as DeckKind[]).forEach((kind) => {
      loadDeck(kind).then(
        (deck) => setDecks((d) => ({ ...d, [kind]: { state: "ready", deck } })),
        (err: unknown) => setDecks((d) => ({ ...d, [kind]: { state: "error", message: err instanceof Error ? err.message : String(err) } })),
      );
    });
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const realDeck = decks.real.state === "ready" ? decks.real.deck : undefined;
  const demoDeck = decks.demo.state === "ready" ? decks.demo.deck : undefined;
  const progress = { real: useProgress(realDeck), demo: useProgress(demoDeck) };

  const kind = route.deck;
  const current = decks[kind];
  const deck = current.state === "ready" ? current.deck : undefined;
  const prog = progress[kind];
  const people = useMemo(() => new Map<string, Person>((deck?.people ?? []).map((p) => [p.id, p])), [deck]);

  const navigate = useCallback((r: Route) => {
    const hash = toHash(r);
    if (window.location.hash !== hash) window.location.hash = hash;
    else setRoute(r);
  }, []);

  const announce = useCallback((msg: string) => {
    setLive("");
    requestAnimationFrame(() => setLive(msg));
  }, []);

  const startStudy = useCallback((ids: string[], opts: { firstId?: string; label?: string } = {}) => {
    let order = studyOrder(ids, prog.status);
    if (opts.firstId) order = [opts.firstId, ...order.filter((id) => id !== opts.firstId)];
    setStudy({ deck: kind, ids: order, index: 0, revealed: !!opts.firstId, finished: false, label: opts.label ?? filterLabel(filters[kind]) });
    navigate({ deck: kind, view: "study" });
  }, [kind, filters, navigate, prog.status]);

  const startQuiz = useCallback((ids: string[], label?: string) => {
    if (!deck) return;
    const active = ids.map((id) => people.get(id)).filter((p): p is Person => !!p);
    const q = buildQuiz(active, inScope(deck.people, filters[kind]));
    setQuiz({ deck: kind, activeIds: ids, label: label ?? filterLabel(filters[kind]), direction: filters[kind].quizDirection, quiz: q, index: 0, answers: [], finished: false });
    navigate({ deck: kind, view: "quiz" });
  }, [deck, people, kind, filters, navigate]);

  // Opening #/…/study or #/…/quiz directly (bookmark, refresh) starts a fresh session with the current filters.
  useEffect(() => {
    if (!deck) return;
    const active = applyFilters(deck.people, filters[kind], prog.status).map((p) => p.id);
    if ((route.view === "browse" && !active.length) || (route.view === "credits" && !deck.people.length)) return navigate({ deck: kind, view: "home" });
    if (route.view === "study" && (!study || study.deck !== kind)) {
      if (!active.length) return navigate({ deck: kind, view: "home" });
      setStudy({ deck: kind, ids: studyOrder(active, prog.status), index: 0, revealed: false, finished: false, label: filterLabel(filters[kind]) });
    }
    if (route.view === "quiz" && (!quiz || quiz.deck !== kind)) {
      if (!active.length) return navigate({ deck: kind, view: "home" });
      const q = buildQuiz(deck.people.filter((p) => active.includes(p.id)), inScope(deck.people, filters[kind]));
      setQuiz({ deck: kind, activeIds: active, label: filterLabel(filters[kind]), direction: filters[kind].quizDirection, quiz: q, index: 0, answers: [], finished: false });
    }
  }, [deck, route, kind, study, quiz, filters, prog.status, navigate]);

  // Move focus to the new view's heading so keyboard and screen-reader users land in the right place.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    requestAnimationFrame(() => document.querySelector<HTMLElement>("main .view-focus")?.focus());
    window.scrollTo({ top: 0 });
  }, [route.view, route.deck, study?.finished, quiz?.finished]);

  const goHome = () => navigate({ deck: kind, view: "home" });

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <Header route={route} decks={decks} navigate={navigate} />
      {kind === "demo" && <DemoBanner compact={route.view !== "home"} />}
      <main id="main" className="wrap" tabIndex={-1}>
        {current.state === "loading" && <p className="panel muted" role="status">Loading the roster…</p>}
        {current.state === "error" && (
          <section className="panel error" role="alert">
            <h2>We couldn’t open this deck</h2>
            <p>{current.message}</p>
            <p className="small">Nothing from this file is shown. If you maintain the roster, run <code>npm run validate</code> to see what to fix.</p>
            {kind === "real" && <button className="btn" onClick={() => navigate({ deck: "demo", view: "home" })}>Open the synthetic demo</button>}
          </section>
        )}
        {deck && route.view === "home" && (
          <Home deck={deck} progress={prog} filters={filters[kind]} setFilters={(f) => setFilters((all) => ({ ...all, [kind]: f }))}
            onStudy={(ids, opts) => startStudy(ids, opts)} onQuiz={(ids) => startQuiz(ids)}
            onBrowse={() => navigate({ deck: kind, view: "browse" })}
            onDemo={() => navigate({ deck: "demo", view: "home" })} />
        )}
        {deck && route.view === "browse" && (
          <BrowseView people={applyFilters(deck.people, filters[kind], prog.status)} label={filterLabel(filters[kind])} status={prog.status}
            onOpen={(id) => startStudy(applyFilters(deck.people, filters[kind], prog.status).map((p) => p.id), { firstId: id })} onHome={goHome} />
        )}
        {deck && route.view === "credits" && <CreditsView deck={deck} onHome={goHome} />}
        {deck && route.view === "study" && study && study.deck === kind && (
          <StudyView session={study} people={people} progress={prog} announce={announce}
            onChange={(s) => setStudy({ ...s, deck: kind })}
            onRestart={() => startStudy(study.ids, { label: study.label })}
            onQuiz={(ids) => startQuiz(ids, study.label)} onHome={goHome} />
        )}
        {deck && route.view === "quiz" && quiz && quiz.deck === kind && (
          <QuizView session={quiz} people={people} progress={prog} announce={announce}
            onChange={(s) => setQuiz({ ...s, deck: kind })}
            onRetry={() => startQuiz(quiz.activeIds, quiz.label)}
            onReviewMissed={(ids) => startStudy(ids, { label: "Missed in quiz" })} onHome={goHome} />
        )}
      </main>
      <footer className="site-footer wrap">
        <p>Faces of the New Congress is a study aid for a course. It is not affiliated with the U.S. House or Senate and takes no political positions.</p>
        <p>No accounts, tracking or AI features. Study progress is stored only in this browser.</p>
        {deck && deck.people.length > 0 && (
          <p>
            Portraits: Wikimedia Commons contributors and public-domain government photos, each credited on its card ·{" "}
            <a href={toHash({ deck: kind, view: "credits" })}>Photo and text credits</a>
            {kind === "real" && <> · Roster details adapted from Wikipedia (CC BY-SA 4.0)</>}
          </p>
        )}
      </footer>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{live}</div>
    </>
  );
}

function Header({ route, decks, navigate }: { route: Route; decks: Record<DeckKind, DeckState>; navigate: (r: Route) => void }) {
  const real = decks.real.state === "ready" ? decks.real.deck : undefined;
  const onHome = route.view === "home";
  let scope: string;
  if (route.deck === "demo") scope = "Synthetic demo · invented people for practice · not real members of Congress";
  else if (!real) scope = "2026 midterms · 120th Congress";
  else if (real.people.length === 0) scope = "2026 midterms · 120th Congress · awaiting verified roster";
  else if (real.people.some((p) => p.record_status === "called")) scope = `2026 midterms · 120th Congress · unofficial roster from race calls · checked ${real.meta.verified_through ? formatDate(real.meta.verified_through, "long") : "(date not recorded)"}`;
  else scope = `2026 midterms · 120th Congress · roster verified through ${real.meta.verified_through ? formatDate(real.meta.verified_through, "long") : "(date not recorded)"}`;

  return (
    <header className={`site-header ${onHome ? "" : "compact"}`}>
      <div className="wrap header-inner">
        <div className="brand">
          {onHome ? (
            <>
              <h1>Faces of the New Congress</h1>
              <p className="subtitle">Learn the faces and names of the people joining Congress.</p>
            </>
          ) : (
            <a className="brand-link" href={toHash({ deck: route.deck, view: "home" })}><Icon name="left" /> Faces of the New Congress</a>
          )}
          <p className="scope-line">{scope}</p>
        </div>
        <nav className="deck-switch" aria-label="Deck">
          {(["real", "demo"] as DeckKind[]).map((k) => (
            <a key={k} href={toHash({ deck: k, view: "home" })} aria-current={route.deck === k ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); navigate({ deck: k, view: "home" }); }}>
              {k === "real" ? "120th Congress deck" : "Synthetic demo"}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

function DemoBanner({ compact }: { compact: boolean }) {
  return (
    <div className={`demo-banner ${compact ? "compact" : ""}`} role="note">
      <div className="wrap">
        {compact ? (
          <><strong>Synthetic demo:</strong> invented people, not real members of Congress.</>
        ) : (
          <><strong>Synthetic demo.</strong> Everyone in this deck is invented for practice, and the portraits are drawings.
            None of them is a real member of Congress. This deck is kept separate from the real roster.</>
        )}
      </div>
    </div>
  );
}
