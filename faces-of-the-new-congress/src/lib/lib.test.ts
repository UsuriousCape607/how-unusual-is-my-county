import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Person } from "../types";
import { applyFilters, inScope, NO_FILTERS, searchByName } from "./filters";
import { clearProgress, loadStatus, loadStudied, progressKey, saveStatus, saveStudied } from "./progress";
import { buildQuiz, isCorrect, scoreQuiz } from "./quiz";
import { parseHash, toHash } from "./route";
import { seededRng, shuffle, studyOrder } from "./shuffle";
import { HOUSE_SEATS, ordinal, seatLabel } from "./states";
import { DeckError, isUsablePortraitPath, validateDeck } from "./validate";

// Hand-made fixtures for logic tests only. Placeholder names ("Test Person A") are deliberately not real people.
const TODAY = "2026-11-28";
const meta = (kind: "real" | "demo", extra: Record<string, unknown> = {}) => ({
  schema_version: 1, deck_id: `test-${kind}`, kind, title: "Test deck", election: "test", congress: 120,
  convenes: "2027-01-03", scope: "Test scope", include_entry_statuses: ["first-time", "returning-after-gap"],
  verified_through: "2026-11-20", ...extra,
});
const src = (supports: string[], checked = "2026-11-20") => ({ title: "Official source", url: "https://example.gov/x", supports, checked });
const verified = (over: Record<string, unknown> = {}) => ({
  id: "test-person-a", full_name: "Test Person A", chamber: "House", state: "OH", district: 7, entry_status: "first-time",
  portrait_url: "portraits/congress-120/test-a.jpg", portrait_credit: "Test credit", portrait_use_rights: "Public domain (test)",
  sources: [src(["election", "office", "entry_status"]), src(["portrait"])], record_status: "verified", verified_on: "2026-11-20",
  ...over,
});
const real = (records: unknown[], extra: Record<string, unknown> = {}) => validateDeck({ ...meta("real", extra), records }, "real", TODAY);
const reasonsFor = (records: unknown[], id: string) => real(records).heldBack.find((h) => h.id === id)?.reasons.join(" | ") ?? "";

describe("roster validation", () => {
  it("accepts a complete verified record", () => {
    const d = real([verified()]);
    expect(d.people.map((p) => p.id)).toEqual(["test-person-a"]);
    expect(d.heldBack).toEqual([]);
  });

  it("holds back provisional and synthetic records from the real deck", () => {
    const d = real([verified({ record_status: "provisional" }), verified({ id: "test-b", full_name: "Test Person B", record_status: "synthetic-demo" })]);
    expect(d.people).toEqual([]);
    expect(d.heldBack.map((h) => h.id)).toEqual(["test-person-a", "test-b"]);
    expect(d.warnings.join(" ")).toMatch(/synthetic-demo records/);
  });

  it("keeps real (verified) records out of the demo deck", () => {
    const d = validateDeck({ ...meta("demo"), records: [verified()] }, "demo", TODAY);
    expect(d.people).toEqual([]);
    expect(d.heldBack[0].reasons.join()).toMatch(/real records belong in roster.json/);
  });

  it("refuses a file loaded as the wrong kind of deck", () => {
    expect(() => validateDeck({ ...meta("demo"), records: [] }, "real", TODAY)).toThrow(DeckError);
  });

  it("holds back records with a missing portrait, credit or use rights", () => {
    expect(reasonsFor([verified({ portrait_url: "" })], "test-person-a")).toMatch(/no portrait/);
    expect(reasonsFor([verified({ portrait_credit: null })], "test-person-a")).toMatch(/portrait_credit/);
    expect(reasonsFor([verified({ portrait_use_rights: " " })], "test-person-a")).toMatch(/portrait_use_rights/);
  });

  it("rejects unsupported chambers and inconsistent seats", () => {
    expect(reasonsFor([verified({ chamber: "Assembly" })], "test-person-a")).toMatch(/unsupported chamber/);
    expect(reasonsFor([verified({ district: 16 })], "test-person-a")).toMatch(/1 to 15/);
    expect(reasonsFor([verified({ chamber: "Senate", district: 7 })], "test-person-a")).toMatch(/district null/);
    expect(reasonsFor([verified({ chamber: "Senate", state: "DC", district: null })], "test-person-a")).toMatch(/no Senate seats/);
    expect(reasonsFor([verified({ state: "WY", district: 1 })], "test-person-a")).toMatch(/"AL"/);
    expect(reasonsFor([verified({ state: "XX" })], "test-person-a")).toMatch(/unknown state/);
    expect(real([verified({ state: "WY", district: "AL" })]).people).toHaveLength(1);
    expect(real([verified({ state: "PR", district: "AL" })]).people).toHaveLength(1);
  });

  it("holds back every record sharing an id, and duplicate names", () => {
    const d = real([verified(), verified({ full_name: "Test Person Z" })]);
    expect(d.people).toEqual([]);
    expect(d.heldBack.every((h) => h.reasons.some((r) => r.includes("duplicate id")))).toBe(true);
    const n = real([verified(), verified({ id: "test-person-a2", full_name: "TEST  Person a" })]);
    expect(n.people).toEqual([]);
    expect(n.heldBack.map((h) => h.reasons.join())).toEqual([expect.stringMatching(/duplicate full_name/), expect.stringMatching(/duplicate full_name/)]);
  });

  it("requires a dated source for every claim shown", () => {
    expect(reasonsFor([verified({ party: "Test Party" })], "test-person-a")).toMatch(/no source for: party/);
    expect(real([verified({ party: "Test Party", sources: [src(["election", "office", "entry_status", "party", "portrait"])] })]).people[0].party).toBe("Test Party");
    expect(reasonsFor([verified({ context_fact: "Something" })], "test-person-a")).toMatch(/context_fact/);
    expect(reasonsFor([verified({ sources: [] })], "test-person-a")).toMatch(/no sources/);
    expect(reasonsFor([verified({ sources: [src(["election", "office", "entry_status", "portrait"], "2027-01-05")] })], "test-person-a")).toMatch(/in the future/);
    expect(reasonsFor([verified({ sources: [{ ...src(["election", "office", "entry_status", "portrait"]), url: null }] })], "test-person-a")).toMatch(/http\(s\) URL/);
    expect(reasonsFor([verified({ verified_on: undefined })], "test-person-a")).toMatch(/verified_on/);
  });

  it("applies the deck's entry-status scope", () => {
    expect(reasonsFor([verified({ entry_status: "chamber-switch" })], "test-person-a")).toMatch(/outside this deck's scope/);
    const wide = real([verified({ entry_status: "chamber-switch" })], { include_entry_statuses: ["first-time", "returning-after-gap", "chamber-switch"] });
    expect(wide.people).toHaveLength(1);
  });

  it("only accepts local relative image paths or https URLs for portraits", () => {
    expect(isUsablePortraitPath("portraits/congress-120/a.jpg")).toBe(true);
    expect(isUsablePortraitPath("https://example.gov/a.jpg")).toBe(true);
    expect(isUsablePortraitPath("/portraits/a.jpg")).toBe(false);
    expect(isUsablePortraitPath("../secret.jpg")).toBe(false);
    expect(isUsablePortraitPath("javascript:alert(1)")).toBe(false);
    expect(isUsablePortraitPath("http://example.com/a.jpg")).toBe(false);
  });

  it("accepts race-called records only when the deck allows them", () => {
    expect(reasonsFor([verified({ record_status: "called" })], "test-person-a")).toMatch(/not accepted/);
    const d = real([verified({ record_status: "called" })], { accept_record_statuses: ["verified", "called"] });
    expect(d.people.map((p) => p.record_status)).toEqual(["called"]);
    expect(() => real([], { accept_record_statuses: ["synthetic-demo"] })).toThrow(DeckError);
  });

  it("names people held back only for a missing portrait, and no one else", () => {
    const d = real([
      verified({ portrait_url: null, portrait_credit: null, portrait_use_rights: null, portrait_missing_reason: "permission pending on Commons" }),
      verified({ id: "test-b", full_name: "Test Person B", chamber: "Assembly", portrait_url: null }),
    ]);
    expect(d.heldBack[0].person).toEqual({ full_name: "Test Person A", seat: "U.S. House · Ohio's 7th District", party: undefined, chamber: "House" });
    expect(d.heldBack[0].reasons.join()).toMatch(/permission pending/);
    expect(d.heldBack[1].person).toBeUndefined();
  });

  it("checks crop positions and sources for seat notes", () => {
    expect(real([verified({ portrait_position: "50% 20%" })]).people[0].portrait_position).toBe("50% 20%");
    expect(reasonsFor([verified({ portrait_position: "top; color: red" })], "test-person-a")).toMatch(/portrait_position/);
    expect(reasonsFor([verified({ seat_note: "Open seat" })], "test-person-a")).toMatch(/no source for: seat_note/);
  });

  it("validates the shipped roster files", () => {
    const roster = validateDeck(JSON.parse(readFileSync("public/data/roster.json", "utf8")), "real", TODAY);
    expect(roster.meta.congress).toBe(120);
    expect(roster.heldBack.every((h) => h.person)).toBe(true); // only "no usable portrait" holds
    expect(roster.people.every((p) => p.record_status === "called" || p.record_status === "verified")).toBe(true);
    expect(roster.people.every((p) => p.sources.some((s) => s.supports.includes("election") && s.url))).toBe(true);
    const demo = validateDeck(JSON.parse(readFileSync("public/data/demo-roster.json", "utf8")), "demo", TODAY);
    expect(demo.people.length).toBeGreaterThanOrEqual(4);
    expect(demo.heldBack).toEqual([]);
    expect(demo.people.every((p) => p.record_status === "synthetic-demo")).toBe(true);
  });
});

const person = (id: string, chamber: "House" | "Senate" = "House", state = "OH", party?: string): Person => ({
  id, full_name: `Test ${id}`, chamber, state, district: chamber === "House" ? 1 : null, party, entry_status: "first-time",
  portrait_url: `p/${id}.svg`, portrait_credit: "c", portrait_use_rights: "r", sources: [], record_status: "synthetic-demo",
});
const deck = ["a", "b", "c", "d", "e", "f"].map((id, i) => person(id, i < 4 ? "House" : "Senate", i % 2 ? "TX" : "OH"));

describe("quiz", () => {
  it("keys answers to record IDs regardless of shuffling", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const quiz = buildQuiz(deck, deck, 10, seededRng(seed));
      expect(quiz.questions).toHaveLength(6);
      for (const q of quiz.questions) {
        expect(q.choiceIds).toHaveLength(4);
        expect(new Set(q.choiceIds).size).toBe(4);
        expect(q.choiceIds.filter((id) => id === q.personId)).toHaveLength(1);
        expect(isCorrect(q, q.personId)).toBe(true);
        expect(q.choiceIds.filter((id) => isCorrect(q, id))).toHaveLength(1);
      }
    }
  });

  it("shuffles question order and answer positions", () => {
    const orders = new Set<string>();
    const positions = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const quiz = buildQuiz(deck, deck, 10, seededRng(seed));
      orders.add(quiz.questions.map((q) => q.personId).join());
      positions.add(quiz.questions[0].choiceIds.indexOf(quiz.questions[0].personId));
    }
    expect(orders.size).toBeGreaterThan(20);
    expect(positions.size).toBe(4);
  });

  it("prefers wrong options from the same chamber", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const q of buildQuiz(deck, deck, 10, seededRng(seed)).questions) {
        const chamber = deck.find((p) => p.id === q.personId)!.chamber;
        const same = q.choiceIds.filter((id) => deck.find((p) => p.id === id)!.chamber === chamber).length;
        expect(same).toBe(chamber === "House" ? 4 : 2); // 4 House people; only 2 senators, so topped up from the House
      }
    }
  });

  it("caps the length and draws wrong options from the whole deck", () => {
    expect(buildQuiz(deck, deck, 3, seededRng(1)).questions).toHaveLength(3);
    const small = buildQuiz(deck.slice(0, 2), deck, 10, seededRng(2));
    expect(small.questions).toHaveLength(2);
    expect(small.choicesPerQuestion).toBe(4);
    expect(small.smallDeck).toBe(false);
  });

  it("lists every name when the deck has fewer than four people", () => {
    const tiny = buildQuiz(deck.slice(0, 3), deck.slice(0, 3), 10, seededRng(3));
    expect(tiny.smallDeck).toBe(true);
    expect(tiny.choicesPerQuestion).toBe(3);
    tiny.questions.forEach((q) => expect([...q.choiceIds].sort()).toEqual(["a", "b", "c"]));
  });

  it("scores answers and lists misses, leaving skipped questions unscored", () => {
    const quiz = buildQuiz(deck.slice(0, 4), deck, 4, seededRng(4));
    const [q0, q1, q2] = quiz.questions;
    const wrong = q1.choiceIds.find((id) => id !== q1.personId)!;
    const score = scoreQuiz(quiz.questions, [
      { chosenId: q0.personId, correct: true }, { chosenId: wrong, correct: false }, { skipped: true },
    ]);
    expect(score).toEqual({ correct: 1, answered: 2, skipped: 1, missedIds: [q1.personId] });
    expect(q2).toBeDefined();
  });

  it("study order puts Review again first and known cards last", () => {
    const order = studyOrder(["a", "b", "c", "d", "e"], { d: "review", a: "known", e: "review" }, seededRng(5));
    expect(order.slice(0, 2).sort()).toEqual(["d", "e"]);
    expect(order.slice(2, 4).sort()).toEqual(["b", "c"]);
    expect(order[4]).toBe("a");
  });

  it("shuffle keeps every item", () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRng(9)).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

class MemStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

describe("progress storage", () => {
  it("round-trips status, drops unknown IDs and resets per deck", () => {
    const local = new MemStorage(), session = new MemStorage();
    const ids = new Set(["a", "b"]);
    saveStatus("deck-1", { a: "review", b: "known", gone: "review" }, local);
    saveStatus("deck-2", { a: "known" }, local);
    expect(loadStatus("deck-1", ids, local)).toEqual({ a: "review", b: "known" });
    saveStudied("deck-1", ["a", "zzz"], session);
    expect(loadStudied("deck-1", ids, session)).toEqual(["a"]);
    clearProgress("deck-1", local, session);
    expect(loadStatus("deck-1", ids, local)).toEqual({});
    expect(loadStudied("deck-1", ids, session)).toEqual([]);
    expect(loadStatus("deck-2", ids, local)).toEqual({ a: "known" });
  });

  it("survives corrupt or unavailable storage", () => {
    const local = new MemStorage();
    local.setItem(progressKey("deck-1"), "{not json");
    expect(loadStatus("deck-1", new Set(["a"]), local)).toEqual({});
    expect(loadStatus("deck-1", new Set(["a"]), null)).toEqual({});
    const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
    expect(() => saveStatus("deck-1", { a: "known" }, throwing)).not.toThrow();
    expect(loadStatus("deck-1", new Set(["a"]), throwing)).toEqual({});
    expect(() => clearProgress("deck-1", throwing, throwing)).not.toThrow();
  });
});

describe("filters, search, seats and routes", () => {
  it("filters by chamber, review status, state and party", () => {
    const ppl = [person("a", "House", "OH", "P1"), person("b", "Senate", "TX", "P2"), person("c", "House", "TX")];
    expect(applyFilters(ppl, NO_FILTERS, {}).map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(applyFilters(ppl, { ...NO_FILTERS, view: "Senate" }, {}).map((p) => p.id)).toEqual(["b"]);
    expect(applyFilters(ppl, { ...NO_FILTERS, view: "review" }, { c: "review", a: "known" }).map((p) => p.id)).toEqual(["c"]);
    expect(applyFilters(ppl, { ...NO_FILTERS, state: "TX", party: "P2" }, {}).map((p) => p.id)).toEqual(["b"]);
  });

  it("leaves chamber-switchers out unless included", () => {
    const ppl = [person("a"), { ...person("b", "Senate"), entry_status: "chamber-switch" as const }];
    expect(inScope(ppl, NO_FILTERS).map((p) => p.id)).toEqual(["a"]);
    expect(inScope(ppl, { includeSwitch: true }).map((p) => p.id)).toEqual(["a", "b"]);
    expect(applyFilters(ppl, { ...NO_FILTERS, view: "Senate" }, {})).toEqual([]);
    expect(applyFilters(ppl, { ...NO_FILTERS, view: "Senate", includeSwitch: true }, {}).map((p) => p.id)).toEqual(["b"]);
  });

  it("searches names by word prefix, ignoring accents and case", () => {
    const ppl = [{ ...person("x"), full_name: "Lucía Brennan-Osei" }, { ...person("y"), full_name: "Ansel Gutiérrez-Moore" }];
    expect(searchByName(ppl, "lucia").map((p) => p.id)).toEqual(["x"]);
    expect(searchByName(ppl, "GUTIERREZ").map((p) => p.id)).toEqual(["y"]);
    expect(searchByName(ppl, "brennan osei").map((p) => p.id)).toEqual(["x"]);
    expect(searchByName(ppl, "zzz")).toEqual([]);
    expect(searchByName(ppl, "  ")).toEqual([]);
  });

  it("has 435 House seats and readable seat labels", () => {
    expect(Object.values(HOUSE_SEATS).reduce((a, b) => a + b, 0)).toBe(435);
    expect(Object.keys(HOUSE_SEATS)).toHaveLength(50);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 52].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "52nd"]);
    expect(seatLabel({ chamber: "House", state: "OH", district: 7 })).toBe("U.S. House · Ohio's 7th District");
    expect(seatLabel({ chamber: "House", state: "VT", district: "AL" })).toBe("U.S. House · Vermont (at-large)");
    expect(seatLabel({ chamber: "House", state: "PR", district: "AL" })).toBe("U.S. House · Puerto Rico (Resident Commissioner)");
    expect(seatLabel({ chamber: "Senate", state: "MT", district: null })).toBe("U.S. Senate · Montana");
  });

  it("parses and builds hash routes", () => {
    expect(parseHash("")).toEqual({ deck: "real", view: "home" });
    expect(parseHash("#/demo/quiz")).toEqual({ deck: "demo", view: "quiz" });
    expect(parseHash("#/congress/study")).toEqual({ deck: "real", view: "study" });
    expect(parseHash("#/nonsense")).toEqual({ deck: "real", view: "home" });
    expect(toHash({ deck: "demo", view: "home" })).toBe("#demo");
    expect(toHash({ deck: "real", view: "study" })).toBe("#congress-study");
    expect(parseHash("#demo-quiz")).toEqual({ deck: "demo", view: "quiz" });
    expect(parseHash("#congress-browse")).toEqual({ deck: "real", view: "browse" });
    expect(parseHash("#about")).toEqual({ deck: "real", view: "home" });
    expect(parseHash("#/congress/browse")).toEqual({ deck: "real", view: "browse" });
    expect(parseHash("#/demo/credits")).toEqual({ deck: "demo", view: "credits" });
  });
});
