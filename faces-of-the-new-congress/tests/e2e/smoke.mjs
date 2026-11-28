// End-to-end check of the product brief's acceptance criteria against the production build.
// Usage: npm run build && npm run test:e2e   — starts `vite preview`, drives Chromium, saves screenshots.
// Needs Playwright with Chromium (globally installed, or: npm i --no-save playwright && npx playwright install chromium).
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4183;
const BASE = `http://127.0.0.1:${PORT}/`;
const OUT = "test-results";
const SHOTS = "docs/screenshots";
mkdirSync(OUT, { recursive: true });
mkdirSync(SHOTS, { recursive: true });

const demo = JSON.parse(readFileSync("public/data/demo-roster.json", "utf8"));
const byPortrait = new Map(demo.records.map((r) => [r.portrait_url, r]));
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok });
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? ` — ${detail}` : ""}`);
}
const personFor = async (page) => {
  const src = await page.getAttribute(".card .portrait img", "src");
  return byPortrait.get(src.replace(/^\.?\//, ""));
};
// A hash-only goto keeps the same document (and the decks already loaded); start from a blank page to force a fresh load.
const fresh = async (page, hash) => { await page.goto("about:blank"); await page.goto(`${BASE}${hash}`); };
const reviewCount = async (page) => Number((await page.textContent(".summary .stat:nth-child(3) strong")).trim());

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "pipe" });
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error("preview server did not start")), 30000);
  server.stdout.on("data", (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); resolve(); } });
});

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  let expect404 = false; // the missing-portrait check below fails images on purpose
  page.on("console", (m) => { if (m.type() === "error" && !(expect404 && m.text().includes("404"))) errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith("data:")) external.push(r.url()); });

  // 1. Real deck: unofficial roster from race calls, scope + date, opt-in chamber switchers, browse, credits.
  const roster = JSON.parse(readFileSync("public/data/roster.json", "utf8"));
  const carded = roster.records.filter((r) => r.portrait_url);
  const defaultN = carded.filter((r) => r.entry_status !== "chamber-switch").length;
  const switchN = carded.filter((r) => r.entry_status === "chamber-switch").length;
  const peopleCount = async () => Number((await page.textContent(".summary .stat:first-child strong")).trim());
  await page.goto(BASE);
  await page.waitForSelector(".summary");
  const scope = await page.textContent(".scope-line");
  check("scope line says unofficial roster from race calls, with the check date", /2026 midterms · 120th Congress · unofficial roster from race calls · checked \w+ \d+, 2026/.test(scope), scope);
  check("unofficial-roster notice is shown", (await page.textContent(".basis-note")).includes("Unofficial roster"));
  check("deck count = people with a usable portrait, switchers left out", (await peopleCount()) === defaultN, `${await peopleCount()} vs ${defaultN}`);
  if (switchN) {
    await page.click(".more-filters summary");
    await page.check(".more-filters input[type=checkbox]");
    check("ticking 'Include House members moving to the Senate' adds them", (await peopleCount()) === defaultN + switchN);
    await page.uncheck(".more-filters input[type=checkbox]");
  }
  await page.click(".about summary");
  const about = await page.textContent(".about");
  check("open seats are listed", roster.pending_seats.every((s) => about.includes(s.label)));
  check("people without a usable portrait are named (they passed every other check)", roster.records.filter((r) => !r.portrait_url).every((r) => about.includes(r.full_name)));
  await page.screenshot({ path: `${SHOTS}/real-home.png`, fullPage: true });

  await page.click(".browse-link");
  await page.waitForSelector(".face-tile");
  check("browse shows every face in scope", (await page.locator(".face-tile").count()) === defaultN);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/real-browse.png` });
  await page.check(".browse .check input");
  const hidden = await page.locator(".tile-name").allTextContents();
  check("hide-names mode hides every name", hidden.every((t) => t === "Who is this?"));
  await page.locator(".face-tile").first().click();
  check("tapping a hidden face reveals its name", (await page.locator(".face-tile").first().textContent()).includes("·"));
  await page.uncheck(".browse .check input");
  await page.locator(".face-tile").first().click();
  await page.waitForSelector(".person-name");
  check("a real card shows the race-called status with its date", /Race called · unofficial · checked/.test(await page.textContent(".answer")));
  await page.click(".sources summary");
  const links = await page.locator(".sources a").evaluateAll((as) => as.map((a) => a.href));
  check("Sources link a race-call report and the pinned Wikipedia revision", links.some((h) => /oldid=\d+/.test(h)) && links.length >= 3, `${links.length} links`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/real-card.png` });
  await fresh(page, "#congress-credits");
  await page.waitForSelector(".credits table");
  check("credits page lists a credit and license for every carded person", (await page.locator(".credits tbody tr").count()) === carded.length);

  // 2. Demo deck is separate and labeled.
  await page.goto(`${BASE}#demo`);
  await page.waitForSelector(".summary");
  check("demo URL is separate", page.url().endsWith("#demo"));
  check("demo banner is shown", /Synthetic demo.*None of them is a real member of Congress/s.test(await page.textContent(".demo-banner")));
  check("deck count matches the demo file", (await page.textContent(".summary .stat:first-child strong")).trim() === String(demo.records.length));
  await page.screenshot({ path: `${SHOTS}/demo-home.png`, fullPage: true });

  // 3. Filters.
  const houseN = demo.records.filter((r) => r.chamber === "House").length;
  const senateN = demo.records.length - houseN;
  await page.click(".segmented label:has-text('Senate')");
  check("Senate filter narrows the study set", (await page.textContent(".start-actions .btn-primary .btn-sub")).includes(`${senateN} card`));
  await page.click(".segmented label:has-text('House')");
  check("House filter narrows the study set", (await page.textContent(".start-actions .btn-primary .btn-sub")).includes(`${houseN} card`));
  await page.click(".segmented label:has-text('Review again')");
  check("empty Review again disables Study and explains why", await page.isDisabled(".start-actions .btn-primary") && (await page.textContent(".setup")).includes("Review again is empty"));
  await page.click(".segmented label:has-text('All')");

  // 4. Name search (accent-insensitive) opens that card with the answer shown.
  const accented = demo.records.find((r) => /[^\x00-\x7F]/.test(r.full_name)) ?? demo.records[0];
  const plain = accented.full_name.normalize("NFD").replace(/[̀-ͯ]/g, "").split(" ")[0].toLowerCase();
  await page.fill("input[type=search]", plain);
  await page.waitForSelector(".search-results li");
  check("search finds a name typed without accents", (await page.textContent(".search-results")).includes(accented.full_name), plain);
  await page.click(".search-results li:first-child button");
  await page.waitForSelector(".person-name");
  check("search opens that person's card, answer shown", (await page.textContent(".person-name")).trim() === accented.full_name);
  await page.click("a.brand-link");
  await page.waitForSelector(".summary");

  // 5. Study card hides the answer until reveal; keyboard works.
  await page.click(".start-actions .btn-primary");
  await page.waitForSelector(".card .portrait img");
  check("answer hidden before reveal", (await page.$(".person-name")) === null);
  const alt = await page.getAttribute(".card .portrait img", "alt");
  const p1 = await personFor(page);
  check("study alt text does not reveal the name before reveal", !alt.includes(p1.full_name), alt);
  check("record status visible on the front", (await page.textContent(".card .chip-row")).includes("Synthetic demo"));
  await page.screenshot({ path: `${SHOTS}/study-front.png` });
  await page.keyboard.press("Space");
  await page.waitForSelector(".person-name");
  check("Space reveals the right name for this portrait", (await page.textContent(".person-name")).trim() === p1.full_name, p1.full_name);
  check("alt text names the person after reveal", (await page.getAttribute(".card .portrait img", "alt")).includes(p1.full_name));
  await page.click(".sources summary");
  check("Sources disclosure shows portrait credit and use", (await page.textContent(".sources-body")).includes("Use:"));
  await page.click(".mark-row button:has-text('Review again')");
  check("Review again toggles on", (await page.getAttribute(".mark-row button:has-text('Review again')", "aria-pressed")) === "true");
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300); // let the pressed-state transition finish before the screenshot
  await page.screenshot({ path: `${SHOTS}/study-answer.png` });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.querySelector(".counter")?.textContent?.includes("Card 2"));
  check("→ moves to the next card and hides the answer", (await page.$(".person-name")) === null);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => document.querySelector(".counter")?.textContent?.includes("Card 1"));
  check("← moves back", true);
  await page.click("a.brand-link");
  await page.waitForSelector(".summary");
  check("marked card counted in Review again", (await reviewCount(page)) === 1);
  check("studied-this-session count went up", Number((await page.textContent(".summary .stat:nth-child(2) strong")).trim()) >= 1);

  // 6. Persistence after refresh.
  await page.reload();
  await page.waitForSelector(".summary");
  check("Review again survives a refresh", (await reviewCount(page)) === 1);

  // 7. Quiz: shuffled choices keyed by record ID, feedback, missed cards → review.
  await page.click(".segmented label:has-text('All')");
  await page.click(".start-actions .btn:not(.btn-primary)");
  await page.waitForSelector(".choice");
  const total = Number((await page.textContent(".quiz .counter")).match(/of (\d+)/)[1]);
  check("quiz offers four names", (await page.$$(".choice")).length === 4);
  const qAlt = await page.getAttribute(".card .portrait img", "alt");
  const firstOrder = [];
  let missedName = "";
  for (let i = 0; i < total; i++) {
    await page.waitForSelector(".choice:not([disabled])");
    const target = await personFor(page);
    check(`question ${i + 1}: alt text does not reveal the name`, !(await page.getAttribute(".card .portrait img", "alt")).includes(target.full_name));
    const ids = await page.$$eval(".choice", (els) => els.map((e) => e.dataset.id));
    if (i === 0) firstOrder.push(...ids);
    if (i === 0) {
      const wrong = ids.find((id) => id !== target.id);
      missedName = target.full_name;
      await page.click(`.choice[data-id="${wrong}"]`);
      await page.waitForSelector(".feedback.bad");
      check("wrong answer shows Not quite + the right name", (await page.textContent(".feedback")).includes("Not quite") && (await page.textContent(".feedback .person-name")).trim() === target.full_name);
      await page.waitForFunction(() => document.querySelector("[aria-live=polite]")?.textContent?.startsWith("Not quite"));
      check("wrong answer is announced to screen readers", true);
      check("feedback marks answers in text, not colour alone", (await page.textContent(".choices")).includes("Your answer") && (await page.textContent(".choices")).includes("Correct answer"));
      await page.screenshot({ path: `${SHOTS}/quiz-feedback.png` });
    } else if (i === 1) {
      const pos = ids.indexOf(target.id) + 1;
      await page.keyboard.press(String(pos));
      await page.waitForSelector(".feedback.ok");
      check("number key picks a choice; right answer shows Correct", (await page.textContent(".feedback-head")).includes("Correct"));
    } else {
      await page.click(`.choice[data-id="${target.id}"]`);
      await page.waitForSelector(".feedback");
    }
    check(`question ${i + 1}: next button has focus after answering`, await page.evaluate(() => document.activeElement?.textContent?.match(/Next question|See results/) !== null));
    await page.keyboard.press("Enter");
  }
  await page.waitForSelector(".results");
  const head = await page.textContent(".results h2");
  check("results show X of Y correct", head.trim() === `${total - 1} of ${total} correct`, head);
  check("missed card listed", (await page.textContent(".results .person-list")).includes(missedName));
  check("no leaderboard/timer/streak language", !/streak|leaderboard|seconds|rank/i.test(await page.textContent("main")));
  await page.screenshot({ path: `${SHOTS}/quiz-results.png` });
  await page.click("button:has-text('Review missed cards')");
  await page.waitForSelector(".study .card");
  check("Review missed cards opens a study set of the misses", (await page.textContent(".counter")).includes("of 1"));
  await page.keyboard.press("Enter");
  await page.waitForSelector(".person-name");
  check("…with the missed person", (await page.textContent(".person-name")).trim() === missedName);
  check("quiz alt text was non-revealing", /question 1 of/i.test(qAlt), qAlt);

  // Name → face direction: a name, four unlabeled faces, names shown only after answering.
  const byId = new Map(demo.records.map((r) => [r.id, r]));
  await page.goto(`${BASE}#demo`);
  await page.waitForSelector(".summary");
  await page.click(".mini-seg label:has-text('Name → face')");
  check("quiz button reflects the chosen direction", (await page.textContent(".start-actions .btn:not(.btn-primary)")).includes("name → face"));
  await page.click(".start-actions .btn:not(.btn-primary)");
  await page.waitForSelector(".face-choice img");
  const ids = await page.locator(".face-choice").evaluateAll((els) => els.map((e) => e.dataset.id));
  const heading = await page.textContent("#quiz-q");
  const target = ids.map((id) => byId.get(id)).find((r) => heading.includes(r.full_name));
  check("name → face shows four faces and exactly one matching name", ids.length === 4 && !!target, heading.trim());
  const labels = await page.locator(".face-choice").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") + " " + e.textContent));
  check("face choices don't reveal names before answering", ids.every((id) => !labels.some((l) => l.includes(byId.get(id).full_name))));
  await page.screenshot({ path: `${SHOTS}/quiz-name-to-face.png` });
  await page.click(`.face-choice[data-id="${target.id}"]`);
  await page.waitForSelector(".feedback.ok");
  check("picking the right face shows Correct and reveals all four names", (await page.locator(".face-choice-name").count()) === 4);
  await page.goto(`${BASE}#demo`);
  await page.waitForSelector(".summary");
  await page.click(".mini-seg label:has-text('Face → name')");

  // Choice order is shuffled per session (several fresh quizzes on the same deck).
  const orders = new Set([firstOrder.join()]);
  for (let k = 0; k < 4; k++) {
    await page.goto(`${BASE}#demo`);
    await page.waitForSelector(".summary");
    await page.click(".start-actions .btn:not(.btn-primary)");
    await page.waitForSelector(".choice");
    orders.add((await page.$$eval(".choice", (els) => els.map((e) => e.dataset.id))).join());
  }
  check("question/choice order differs between sessions", orders.size > 1, `${orders.size} distinct first questions in 5 runs`);

  // 8. Reset progress with confirmation.
  await page.goto(`${BASE}#demo`);
  await page.waitForSelector(".summary");
  check("review set includes study marks and quiz misses", (await reviewCount(page)) >= 2);
  await page.click("button:has-text('Reset progress…')");
  check("reset asks for confirmation first", (await page.textContent(".confirm")).includes("can’t be undone") && (await reviewCount(page)) >= 2);
  await page.click(".confirm button:has-text('Reset progress')");
  check("reset clears the review set", (await reviewCount(page)) === 0);
  await page.reload();
  await page.waitForSelector(".summary");
  check("reset persists after refresh", (await reviewCount(page)) === 0);

  // 9. A portrait that fails to load shows a neutral placeholder; the quiz lets you skip, unscored.
  expect404 = true;
  await page.route("**/portraits/demo/*.svg", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto(`${BASE}#demo-study`);
  await page.waitForSelector(".portrait-missing");
  check("missing portrait shows “Portrait unavailable”", (await page.textContent(".card .portrait-missing")).includes("Portrait unavailable") && (await page.$(".card .portrait img")) === null);
  await page.goto(`${BASE}#demo`);
  await page.waitForSelector(".summary");
  await page.goto(`${BASE}#demo-quiz`);
  await page.waitForSelector("button:has-text('Skip question')");
  check("quiz offers Skip when the portrait is unavailable, hiding the choices", (await page.$$(".choice")).length === 0);
  await page.unroute("**/portraits/demo/*.svg");
  expect404 = false;

  // 10. Bad records never show a false identity (fixture served in place of roster.json; never shipped).
  const ok = { id: "fixture-ok", full_name: "Fixture Person Okay", chamber: "Senate", state: "MT", district: null, entry_status: "first-time",
    portrait_url: "portraits/demo/demo-01.svg", portrait_credit: "Test fixture", portrait_use_rights: "Test only",
    sources: [{ title: "Fixture source", url: "https://example.org/fixture", supports: ["election", "office", "entry_status", "portrait"], checked: "2026-11-20" }],
    record_status: "verified", verified_on: "2026-11-20" };
  const fixture = {
    schema_version: 1, deck_id: "e2e-fixture", kind: "real", title: "Fixture", election: "2026 midterms", congress: 120, convenes: "2027-01-03",
    scope: "Fixture scope", include_entry_statuses: ["first-time", "returning-after-gap"], verified_through: "2026-11-20",
    records: [
      ok,
      { ...ok, id: "fixture-provisional", full_name: "Hidden Provisional Name", record_status: "provisional" },
      { ...ok, id: "fixture-dup", full_name: "Hidden Duplicate One" }, { ...ok, id: "fixture-dup", full_name: "Hidden Duplicate Two" },
      { ...ok, id: "fixture-chamber", full_name: "Hidden Chamber Name", chamber: "Parliament" },
      { ...ok, id: "fixture-noportrait", full_name: "Named Without Portrait", portrait_url: null },
      { ...ok, id: "fixture-synthetic", full_name: "Hidden Synthetic Name", record_status: "synthetic-demo" },
    ],
  };
  await page.route("**/data/roster.json", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fixture) }));
  await fresh(page, "#congress");
  await page.waitForSelector(".summary");
  check("only the valid verified record is in the deck", (await page.textContent(".summary .stat:first-child strong")).trim() === "1");
  check("scope line shows the verified-through date", (await page.textContent(".scope-line")).includes("roster verified through November 20, 2026"));
  await page.click(".about summary");
  const aboutText = await page.textContent(".about");
  check("records that failed checks are listed by ID", ["fixture-provisional", "fixture-dup", "fixture-chamber", "fixture-synthetic"].every((id) => aboutText.includes(id)));
  check("a record missing only its portrait is named under Not in the cards yet", (await page.textContent(".not-yet")).includes("Named Without Portrait"));
  check("no held-back name appears anywhere", !/Hidden/.test(await page.textContent("body")));
  await page.click(".start-actions .btn-primary");
  await page.waitForSelector(".card .portrait img");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".person-name");
  check("verified card shows a dated Verified chip", (await page.textContent(".answer")).includes("Verified Nov 20, 2026"));
  await page.click(".sources summary");
  check("Sources link is listed with what it supports", (await page.getAttribute(".sources a", "href")) === "https://example.org/fixture");
  await page.goto(`${BASE}#congress-quiz`);
  await page.waitForSelector(".choice");
  check("one-person deck quiz is labeled a practice fixture", (await page.textContent(".quiz")).includes("Practice fixture"));
  await page.unroute("**/data/roster.json");
  await page.route("**/data/roster.json", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...fixture, records: [] }) }));
  await fresh(page, "#congress");
  await page.waitForSelector("text=Awaiting verified roster");
  check("an empty roster shows Awaiting verified roster, not cards", (await page.locator(".card, .summary").count()) === 0 && (await page.textContent(".scope-line")).includes("awaiting verified roster"));
  await page.unroute("**/data/roster.json");
  await page.route("**/data/roster.json", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{ not json" }));
  await fresh(page, "#congress");
  await page.waitForSelector(".panel.error");
  check("a broken roster file shows an error, not cards", (await page.textContent(".panel.error")).includes("not valid JSON"));
  await page.unroute("**/data/roster.json");

  check("no console errors", errors.length === 0, errors.join(" | "));
  check("no requests to other sites", external.length === 0, external.join(", "));

  // 11. Phone: no sideways scrolling; touch taps work; portrait and controls share the first screen.
  const phone = await browser.newContext({ viewport: { width: 375, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await phone.newPage();
  for (const hash of ["#congress", "#demo", "#demo-study", "#demo-quiz"]) {
    await mp.goto(`${BASE}${hash}`);
    await mp.waitForSelector(hash.endsWith("study") || hash.endsWith("quiz") ? ".card img" : "main h2");
    const [sw, iw] = await mp.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check(`375px: no horizontal scroll on ${hash}`, sw <= iw, `${sw} vs ${iw}`);
  }
  await mp.goto(`${BASE}#demo-study`);
  await mp.waitForSelector(".card img");
  const box = await mp.$eval(".prompt .btn-primary", (el) => el.getBoundingClientRect().bottom);
  check("375×700: Show answer is visible with the portrait", box <= 700, `bottom at ${Math.round(box)}px`);
  await mp.screenshot({ path: `${SHOTS}/phone-study.png` });
  await mp.goto(`${BASE}#congress-study`);
  await mp.waitForSelector(".card img");
  await mp.waitForTimeout(400);
  const realBox = await mp.$eval(".prompt .btn-primary", (el) => el.getBoundingClientRect().bottom);
  check("375×700, real deck: Show answer is visible with the portrait", realBox <= 700, `bottom at ${Math.round(realBox)}px`);
  await mp.screenshot({ path: `${SHOTS}/phone-real-study.png` });
  await mp.goto(`${BASE}#demo-study`);
  await mp.waitForSelector(".card img");
  await mp.tap(".prompt .btn-primary");
  await mp.waitForSelector(".person-name");
  check("tap reveals the answer", true);
  await mp.tap(".card-nav button:has-text('Next')");
  await mp.waitForFunction(() => document.querySelector(".counter")?.textContent?.includes("Card 2"));
  check("tap Next moves on", true);
  await mp.goto(`${BASE}#demo-quiz`);
  await mp.waitForSelector(".choice");
  await mp.screenshot({ path: `${SHOTS}/phone-quiz.png` });
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
