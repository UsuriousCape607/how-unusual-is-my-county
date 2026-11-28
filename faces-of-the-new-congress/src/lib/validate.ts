// Load-time checks for a roster file. Used by the page (src/lib/deck.ts) and by the curator report
// (scripts/validate-roster.ts), so both apply exactly the same rules.
//
// A record that fails any check is held back: it never appears in study or quiz, and the page shows only its ID
// (never an unverified name). Deck-level problems that make the whole file unusable throw DeckError.

import type { Chamber, DeckKind, DeckMeta, District, EntryStatus, HeldBack, LoadedDeck, PendingSeat, Person, RecordStatus, Source, SourceClaim } from "../types";
import { HOUSE_SEATS, NON_STATE_SEATS, STATE_NAMES, seatLabel } from "./states";

export class DeckError extends Error {}

export const ENTRY_STATUSES: EntryStatus[] = ["first-time", "returning-after-gap", "chamber-switch"];
export const DEFAULT_ENTRY_STATUSES: EntryStatus[] = ["first-time", "returning-after-gap"];
const RECORD_STATUSES: RecordStatus[] = ["verified", "called", "provisional", "synthetic-demo"];
const CLAIMS: SourceClaim[] = ["election", "office", "entry_status", "party", "portrait", "context_fact", "seat_note"];
const POSITION_RE = /^\d{1,3}% \d{1,3}%$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,63}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NAME = 80;
const MAX_CONTEXT = 160;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !DATE_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Local calendar date as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Lowercase, strip accents, drop apostrophes and periods, other punctuation to spaces: "José O'Neil-Ruiz Jr." → "jose oneil ruiz jr". */
export function normalizeName(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['\u2019.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Relative asset path inside public/ (no leading slash, no "..") or an https URL. */
export function isUsablePortraitPath(v: string): boolean {
  if (/^https:\/\/[^\s]+$/i.test(v)) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) || v.startsWith("/") || v.startsWith("\\")) return false;
  return !v.split("/").some((seg) => seg === ".." || seg === "") && /\.(jpe?g|png|webp|avif|svg)$/i.test(v);
}

function readMeta(raw: Obj, expected: DeckKind): { meta: DeckMeta; warnings: string[] } {
  const warnings: string[] = [];
  const need = (k: string) => {
    if (!isStr(raw[k])) throw new DeckError(`Roster file is missing "${k}".`);
    return (raw[k] as string).trim();
  };
  if (raw.schema_version !== 1) throw new DeckError(`Unsupported schema_version ${JSON.stringify(raw.schema_version)} (expected 1).`);
  const kind = need("kind");
  if (kind !== expected) {
    throw new DeckError(`This file is marked kind "${kind}" but was loaded as the ${expected === "real" ? "real" : "demo"} deck. Real and synthetic records must stay in separate files.`);
  }
  if (typeof raw.congress !== "number") throw new DeckError(`Roster file is missing "congress".`);
  const convenes = need("convenes");
  if (!isIsoDate(convenes)) throw new DeckError(`"convenes" must be a YYYY-MM-DD date.`);

  let include = DEFAULT_ENTRY_STATUSES;
  if (raw.include_entry_statuses === undefined) {
    warnings.push(`"include_entry_statuses" not set; using ${DEFAULT_ENTRY_STATUSES.join(" + ")}.`);
  } else if (Array.isArray(raw.include_entry_statuses) && raw.include_entry_statuses.length > 0 &&
    raw.include_entry_statuses.every((s) => ENTRY_STATUSES.includes(s as EntryStatus))) {
    include = raw.include_entry_statuses as EntryStatus[];
  } else {
    throw new DeckError(`"include_entry_statuses" must list one or more of: ${ENTRY_STATUSES.join(", ")}.`);
  }

  const vt = raw.verified_through;
  if (vt !== null && vt !== undefined && !isIsoDate(vt)) throw new DeckError(`"verified_through" must be null or a YYYY-MM-DD date.`);

  let accept: RecordStatus[] = expected === "demo" ? ["synthetic-demo"] : ["verified"];
  if (raw.accept_record_statuses !== undefined) {
    const a = raw.accept_record_statuses;
    const allowed: RecordStatus[] = expected === "demo" ? ["synthetic-demo"] : ["verified", "called"];
    if (!Array.isArray(a) || !a.length || !a.every((x) => allowed.includes(x as RecordStatus))) {
      throw new DeckError(`"accept_record_statuses" must list one or more of: ${allowed.join(", ")}.`);
    }
    accept = a as RecordStatus[];
  }

  const pending: PendingSeat[] = [];
  if (raw.pending_seats !== undefined) {
    if (!Array.isArray(raw.pending_seats)) throw new DeckError(`"pending_seats" must be a list.`);
    for (const ps of raw.pending_seats) {
      if (!isObj(ps) || !isStr(ps.label)) throw new DeckError(`Each pending seat needs a "label".`);
      pending.push({ label: ps.label.trim(), note: isStr(ps.note) ? ps.note.trim() : "" });
    }
  }

  return {
    warnings,
    meta: {
      schema_version: 1,
      deck_id: need("deck_id"),
      kind: expected,
      title: need("title"),
      election: need("election"),
      congress: raw.congress,
      convenes,
      scope: need("scope"),
      scope_note: isStr(raw.scope_note) ? raw.scope_note.trim() : undefined,
      include_entry_statuses: include,
      accept_record_statuses: accept,
      verified_through: (vt as string | null | undefined) ?? null,
      basis_note: isStr(raw.basis_note) ? raw.basis_note.trim() : undefined,
      pending_seats: pending,
    },
  };
}

function checkSeat(chamber: Chamber, state: string, district: unknown, reasons: string[]): District {
  if (!STATE_NAMES[state]) {
    reasons.push(`unknown state code "${state}"`);
    return null;
  }
  if (chamber === "Senate") {
    if (!(state in HOUSE_SEATS)) reasons.push(`${state} has no Senate seats`);
    if (district !== null && district !== undefined) reasons.push("Senate records must have district null");
    return null;
  }
  const seats = HOUSE_SEATS[state];
  if (NON_STATE_SEATS[state] || seats === 1) {
    if (district !== "AL") reasons.push(`${state} has one House seat: district must be "AL"`);
    return "AL";
  }
  if (typeof district !== "number" || !Number.isInteger(district) || district < 1 || district > seats) {
    reasons.push(`House district must be a whole number from 1 to ${seats} for ${state} (got ${JSON.stringify(district)})`);
    return null;
  }
  return district;
}

function readSources(raw: unknown, kind: DeckKind, today: string, reasons: string[]): Source[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    if (kind === "real") reasons.push("no sources");
    return [];
  }
  const out: Source[] = [];
  raw.forEach((s, i) => {
    const where = `source ${i + 1}`;
    if (!isObj(s)) return void reasons.push(`${where} is not an object`);
    if (!isStr(s.title)) reasons.push(`${where} has no title`);
    const url = s.url ?? null;
    if (kind === "real" && !(typeof url === "string" && /^https?:\/\/\S+$/i.test(url))) reasons.push(`${where} needs an http(s) URL`);
    if (url !== null && typeof url !== "string") reasons.push(`${where} url must be a string or null`);
    const supports = Array.isArray(s.supports) ? s.supports : [];
    const bad = supports.filter((c) => !CLAIMS.includes(c as SourceClaim));
    if (supports.length === 0) reasons.push(`${where} must say what it supports`);
    if (bad.length) reasons.push(`${where} lists unknown claims: ${bad.join(", ")}`);
    const checked = s.checked ?? null;
    if (kind === "real") {
      if (!isIsoDate(checked)) reasons.push(`${where} needs a "checked" date (YYYY-MM-DD)`);
      else if (checked > today) reasons.push(`${where} "checked" date ${checked} is in the future`);
    }
    out.push({
      title: isStr(s.title) ? s.title.trim() : "Untitled source",
      url: typeof url === "string" ? url : null,
      supports: supports.filter((c): c is SourceClaim => CLAIMS.includes(c as SourceClaim)),
      checked: isIsoDate(checked) ? checked : null,
    });
  });
  return out;
}

interface Candidate { id: string; person?: Person; reasons: string[]; portraitOnly?: HeldBack["person"] }
const PORTRAIT_REASON = /^(no portrait|missing portrait_credit|missing portrait_use_rights|no source for: portrait)/;

function readRecord(r: unknown, index: number, meta: DeckMeta, today: string): Candidate {
  const reasons: string[] = [];
  if (!isObj(r)) return { id: `record #${index + 1}`, reasons: ["not an object"] };
  const id = typeof r.id === "string" && ID_RE.test(r.id) ? r.id : `record #${index + 1}`;
  if (id.startsWith("record #")) reasons.push(`missing or malformed id (use lowercase letters, digits and hyphens)`);

  const status = r.record_status as RecordStatus;
  if (!RECORD_STATUSES.includes(status)) reasons.push(`unknown record_status ${JSON.stringify(r.record_status)}`);
  else if (meta.kind === "real" && status === "provisional") reasons.push("provisional: not yet verified");
  else if (meta.kind === "real" && status === "synthetic-demo") reasons.push("synthetic-demo record in the real roster (move it to demo-roster.json)");
  else if (meta.kind === "demo" && status !== "synthetic-demo") reasons.push(`${status} record in the synthetic demo deck (real records belong in roster.json)`);
  else if (!meta.accept_record_statuses.includes(status)) reasons.push(`record_status "${status}" is not accepted by this deck (accept_record_statuses)`);

  const name = isStr(r.full_name) ? r.full_name.trim().replace(/\s+/g, " ") : "";
  if (!name) reasons.push("missing full_name");
  else if (name.length > MAX_NAME) reasons.push(`full_name longer than ${MAX_NAME} characters`);

  const chamber = r.chamber;
  let district: District = null;
  const state = typeof r.state === "string" ? r.state.trim().toUpperCase() : "";
  if (chamber !== "House" && chamber !== "Senate") reasons.push(`unsupported chamber ${JSON.stringify(chamber)} (use "House" or "Senate")`);
  else district = checkSeat(chamber, state, r.district, reasons);

  const entry = r.entry_status as EntryStatus;
  if (!ENTRY_STATUSES.includes(entry)) reasons.push(`unknown entry_status ${JSON.stringify(r.entry_status)}`);
  else if (!meta.include_entry_statuses.includes(entry)) reasons.push(`outside this deck's scope (entry_status "${entry}")`);

  let party: string | undefined;
  if (r.party !== undefined && r.party !== null) {
    if (isStr(r.party)) party = r.party.trim();
    else reasons.push("party must be text when present");
  }

  const portrait = isStr(r.portrait_url) ? r.portrait_url.trim() : "";
  if (!portrait) reasons.push(isStr(r.portrait_missing_reason) ? `no portrait (${r.portrait_missing_reason.trim()})` : "no portrait");
  else if (!isUsablePortraitPath(portrait)) reasons.push(`portrait_url "${portrait}" is not a relative image path in public/ or an https URL`);
  if (!isStr(r.portrait_credit)) reasons.push("missing portrait_credit");
  if (!isStr(r.portrait_use_rights)) reasons.push("missing portrait_use_rights");

  const optLine = (key: "context_fact" | "seat_note"): string | undefined => {
    const v = r[key];
    if (v === undefined || v === null) return undefined;
    if (!isStr(v)) { reasons.push(`${key} must be text when present`); return undefined; }
    if (v.trim().length > MAX_CONTEXT) { reasons.push(`${key} longer than ${MAX_CONTEXT} characters`); return undefined; }
    return v.trim();
  };
  const context = optLine("context_fact");
  const seatNote = optLine("seat_note");
  let position: string | undefined;
  if (r.portrait_position !== undefined && r.portrait_position !== null) {
    if (typeof r.portrait_position === "string" && POSITION_RE.test(r.portrait_position.trim())) position = r.portrait_position.trim();
    else reasons.push(`portrait_position must look like "50% 20%"`);
  }

  const sources = readSources(r.sources, meta.kind, today, reasons);
  let verifiedOn: string | undefined;
  if (meta.kind === "real") {
    const covered = new Set(sources.flatMap((s) => s.supports));
    const needed: SourceClaim[] = ["election", "office", "entry_status"];
    if (party) needed.push("party");
    if (portrait) needed.push("portrait");
    if (context) needed.push("context_fact");
    if (seatNote) needed.push("seat_note");
    const missing = needed.filter((c) => !covered.has(c));
    if (missing.length) reasons.push(`no source for: ${missing.join(", ")}`);
    if (!isIsoDate(r.verified_on)) reasons.push(`needs "verified_on" (YYYY-MM-DD)`);
    else if (r.verified_on > today) reasons.push(`"verified_on" ${r.verified_on} is in the future`);
    else verifiedOn = r.verified_on;
  }

  if (reasons.length) {
    // Everything but the portrait checks out: the person can be named, just not shown as a card.
    const onlyPortrait = reasons.every((x) => PORTRAIT_REASON.test(x));
    const portraitOnly = onlyPortrait && (chamber === "House" || chamber === "Senate")
      ? { full_name: name, seat: seatLabel({ chamber: chamber as Chamber, state, district }), party, chamber: chamber as Chamber } : undefined;
    return { id, reasons, portraitOnly };
  }
  return {
    id,
    reasons,
    person: {
      id, full_name: name, chamber: chamber as Chamber, state, district, party, entry_status: entry,
      portrait_url: portrait, portrait_credit: (r.portrait_credit as string).trim(),
      portrait_use_rights: (r.portrait_use_rights as string).trim(), portrait_position: position, seat_note: seatNote, context_fact: context, sources,
      record_status: status, verified_on: verifiedOn,
    },
  };
}

/** Validate a parsed roster file. `kind` is what the caller expects the file to be; a mismatch is fatal. */
export function validateDeck(raw: unknown, kind: DeckKind, today = todayIso()): LoadedDeck {
  if (!isObj(raw)) throw new DeckError("Roster file is not a JSON object.");
  const { meta, warnings } = readMeta(raw, kind);
  if (!Array.isArray(raw.records)) throw new DeckError(`Roster file needs a "records" list (it can be empty).`);

  const candidates = raw.records.map((r, i) => readRecord(r, i, meta, today));

  // Duplicate IDs: hold back every record that shares the ID, so neither can show under the other's identity.
  const idCount = new Map<string, number>();
  for (const c of candidates) idCount.set(c.id, (idCount.get(c.id) ?? 0) + 1);
  for (const c of candidates) {
    if ((idCount.get(c.id) ?? 0) > 1 && !c.id.startsWith("record #")) {
      c.reasons.push(`duplicate id "${c.id}"`);
      c.person = undefined;
    }
  }
  // Duplicate names among records that would be shown: a quiz could not tell them apart.
  const nameCount = new Map<string, number>();
  for (const c of candidates) if (c.person) nameCount.set(normalizeName(c.person.full_name), (nameCount.get(normalizeName(c.person.full_name)) ?? 0) + 1);
  for (const c of candidates) {
    if (c.person && (nameCount.get(normalizeName(c.person.full_name)) ?? 0) > 1) {
      c.reasons.push("duplicate full_name in this deck (add a middle initial or suffix as officially listed)");
      c.person = undefined;
    }
  }

  const people = candidates.flatMap((c) => (c.person ? [c.person] : []));
  const heldBack: HeldBack[] = candidates.filter((c) => !c.person).map((c) => {
    const portraitOnly = c.portraitOnly && c.reasons.every((x) => PORTRAIT_REASON.test(x)) ? c.portraitOnly : undefined; // not after duplicate checks
    return portraitOnly ? { id: c.id, reasons: c.reasons, person: portraitOnly } : { id: c.id, reasons: c.reasons };
  });

  if (candidates.some((c) => c.reasons.some((x) => x.startsWith("synthetic-demo record in the real roster")))) {
    warnings.push("The real roster contains synthetic-demo records. They are held back and never shown.");
  }
  if (meta.kind === "real" && people.length > 0 && !meta.verified_through) {
    warnings.push(`"verified_through" is not set; the page will say the verification date is missing.`);
  }
  if (meta.kind === "real" && meta.verified_through) {
    if (meta.verified_through > today) warnings.push(`"verified_through" ${meta.verified_through} is in the future.`);
    const later = people.filter((p) => p.verified_on && p.verified_on > meta.verified_through!).map((p) => p.id);
    if (later.length) warnings.push(`verified_on is later than verified_through for: ${later.join(", ")}.`);
  }
  return { meta, people, heldBack, warnings };
}
