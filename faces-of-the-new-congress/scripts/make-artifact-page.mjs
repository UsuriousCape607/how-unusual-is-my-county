// Turns the Vite build (dist/) into a page fragment for hosting as a claude.ai Artifact: the host wraps the page in its
// own <html>/<head>/<body>, so the fragment carries only the title, metas, the stylesheet, the root div and the script.
// Writes dist/artifact.html and dist/artifact-files.json (every other file to publish beside it).
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const DIST = "dist";
const html = readFileSync(join(DIST, "index.html"), "utf8");
const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.?\/?([^"]+)"/g)].map((m) => m[1]);
const js = [...html.matchAll(/<script type="module"[^>]*src="\.?\/?([^"]+)"/g)].map((m) => m[1]);
if (!css.length || !js.length) throw new Error("Could not find the built stylesheet/script in dist/index.html");
const page = `<title>Faces of the New Congress</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="A face-first study tool for the people joining the 120th Congress after the 2026 midterms.">
${css.map((h) => `<link rel="stylesheet" href="${h}">`).join("\n")}
<div id="root"></div>
${js.map((s) => `<script type="module" src="${s}"></script>`).join("\n")}
`;
writeFileSync(join(DIST, "artifact.html"), page);
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(relative(DIST, p)); });
walk(DIST);
const publish = files.filter((f) => !["index.html", "artifact.html", "artifact-files.json"].includes(f) && !f.startsWith("portraits/congress-120/README"));
writeFileSync(join(DIST, "artifact-files.json"), JSON.stringify(publish, null, 1));
const bytes = publish.reduce((n, f) => n + statSync(join(DIST, f)).size, 0);
console.log(`dist/artifact.html + ${publish.length} files (${(bytes / 1e6).toFixed(1)} MB)`);
