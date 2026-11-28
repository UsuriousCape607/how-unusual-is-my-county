// Draws the illustrated portraits for the SYNTHETIC DEMO deck (public/portraits/demo/demo-NN.svg).
// They are flat, obviously drawn figures of invented people, never photos and never based on a real person,
// so testers can practise face → name recall without any real identity involved.
// Re-run with `npm run portraits:demo` after changing the specs below; output is deterministic.
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("../public/portraits/demo/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// Each spec gives one illustrated figure. Hair, skin, glasses, beard, clothes and background differ between
// figures so the faces can be told apart.
const SPECS = [
  { skin: "#f1d0b5", hair: "bob", hairColor: "#9c4a26", clothes: "jacket", cloth: "#6e2b3a", tie: null, bg: "#dfe7ef", earrings: true, mouth: "smile", brows: "arch" },
  { skin: "#e9c29f", hair: "sidePart", hairColor: "#1b1b1b", glasses: "round", clothes: "jacket", cloth: "#24324d", tie: "#1f6f73", bg: "#ece3d3", mouth: "neutral", brows: "flat" },
  { skin: "#8d5a3b", hair: "afro", hairColor: "#1b1410", clothes: "crew", cloth: "#1f5f63", bg: "#f0dfda", earrings: true, mouth: "smile", brows: "arch" },
  { skin: "#f0cdb0", hair: "bald", hairColor: "#9a9a9a", beard: "full", glasses: "rect", clothes: "jacket", cloth: "#3a3f47", tie: "#7a2d3a", bg: "#e1eadf", mouth: "neutral", brows: "flat" },
  { skin: "#f6dcc6", hair: "long", hairColor: "#d6b062", clothes: "crew", cloth: "#4a5d85", bg: "#e6e3ef", mouth: "smile", brows: "arch", necklace: true },
  { skin: "#6b4429", hair: "crop", hairColor: "#141010", beard: "short", clothes: "crew", cloth: "#55603a", bg: "#dbe9ea", mouth: "smile", brows: "flat" },
  { skin: "#c68a5e", hair: "bun", hairColor: "#2a1a10", glasses: "rect", clothes: "crew", cloth: "#5b3d63", bg: "#efe6d6", mouth: "neutral", brows: "arch", earrings: true },
  { skin: "#e2b48f", hair: "sidePart", hairColor: "#d9d4ca", clothes: "jacket", cloth: "#1e2a44", tie: "#b88a2e", bg: "#dde4f0", mouth: "neutral", brows: "flat", wrinkles: true },
  { skin: "#b07850", hair: "wavy", hairColor: "#4a2c1a", clothes: "crew", cloth: "#9c7a4e", bg: "#e0ebe2", mouth: "smile", brows: "arch", earrings: true },
  { skin: "#7a4b2f", hair: "buzz", hairColor: "#1a1412", glasses: "rect", clothes: "jacket", cloth: "#4a5d85", tie: null, bg: "#f2e0dc", mouth: "smile", brows: "flat" },
  { skin: "#f0c9a4", hair: "bobFringe", hairColor: "#161616", clothes: "jacket", cloth: "#1f5f63", tie: null, bg: "#e7e2f0", earrings: true, mouth: "neutral", brows: "arch" },
  { skin: "#d6a27a", hair: "curlyShort", hairColor: "#3b2414", beard: "short", clothes: "jacket", cloth: "#8a6a42", tie: "#24324d", bg: "#d9e8e9", mouth: "smile", brows: "flat" },
];

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c : 255 - c) * amt)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const HEAD = { cx: 150, cy: 168, rx: 58, ry: 72 };

function backHair(s) {
  const c = s.hairColor;
  switch (s.hair) {
    case "long":
      return `<path d="M82 150 C 78 82 118 72 150 72 C 182 72 222 82 218 150 L 228 318 C 200 330 100 330 72 318 Z" fill="${c}"/>`;
    case "wavy":
      return `<path d="M80 150 C 76 80 118 70 150 70 C 182 70 224 80 220 150 C 232 190 214 220 230 252 C 240 280 220 304 228 322 L 72 322 C 80 304 60 280 70 252 C 86 220 68 190 80 150 Z" fill="${c}"/>`;
    case "afro": {
      const dots = [];
      for (let i = 0; i < 15; i++) {
        const a = Math.PI * (0.95 + (i / 14) * 1.1);
        dots.push(`<circle cx="${(150 + Math.cos(a) * 78).toFixed(1)}" cy="${(148 + Math.sin(a) * 74).toFixed(1)}" r="30"/>`);
      }
      return `<g fill="${c}"><ellipse cx="150" cy="128" rx="88" ry="70"/>${dots.join("")}</g>`;
    }
    case "bun":
      return `<circle cx="150" cy="84" r="28" fill="${c}"/>`;
    default:
      return "";
  }
}

function frontHair(s) {
  const c = s.hairColor;
  switch (s.hair) {
    case "crop":
      return `<path d="M93 156 C 88 104 118 92 150 92 C 182 92 212 104 207 156 C 200 130 182 116 150 116 C 118 116 100 130 93 156 Z" fill="${c}"/>`;
    case "buzz":
      return `<path d="M94 150 C 92 108 118 96 150 96 C 182 96 208 108 206 150 C 198 124 180 112 150 112 C 120 112 102 124 94 150 Z" fill="${c}" opacity="0.92"/>`;
    case "sidePart":
      return `<path d="M92 166 C 84 100 122 84 160 86 C 198 90 218 116 208 166 C 204 136 192 118 168 112 C 146 124 118 122 102 140 C 96 148 94 156 92 166 Z" fill="${c}"/><path d="M168 112 C 150 102 128 102 112 112" stroke="${shade(c, 0.25)}" stroke-width="2" fill="none" opacity="0.6"/>`;
    case "long":
    case "wavy":
      return `<path d="M92 170 C 88 104 118 86 150 86 C 182 86 212 104 208 170 C 202 132 182 112 156 108 C 158 122 150 132 140 138 C 120 146 100 152 92 170 Z" fill="${c}"/>`;
    case "bob":
      return `<path d="M84 170 C 78 92 118 78 150 78 C 182 78 222 92 216 170 L 220 238 C 206 244 196 240 192 232 L 194 150 C 180 118 160 108 132 112 C 116 120 108 136 106 152 L 108 232 C 104 240 94 244 80 238 Z" fill="${c}"/>`;
    case "bobFringe":
      return `<path d="M84 170 C 78 92 118 78 150 78 C 182 78 222 92 216 170 L 220 236 C 206 242 196 238 192 230 L 196 136 L 104 136 L 108 230 C 104 238 94 242 80 236 Z" fill="${c}"/>`;
    case "bun":
      return `<path d="M93 160 C 88 104 118 90 150 90 C 182 90 212 104 207 160 C 198 124 176 110 150 110 C 124 110 102 124 93 160 Z" fill="${c}"/>`;
    case "afro":
      return `<path d="M94 150 C 100 116 124 104 150 104 C 176 104 200 116 206 150 C 192 130 172 122 150 122 C 128 122 108 130 94 150 Z" fill="${c}"/>`;
    case "curlyShort": {
      const dots = [];
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (1.08 + (i / 10) * 0.84);
        dots.push(`<circle cx="${(150 + Math.cos(a) * 54).toFixed(1)}" cy="${(150 + Math.sin(a) * 52).toFixed(1)}" r="15"/>`);
      }
      return `<g fill="${c}">${dots.join("")}<path d="M98 140 C 104 108 126 96 150 96 C 174 96 196 108 202 140 C 186 126 170 122 150 122 C 130 122 114 126 98 140 Z"/></g>`;
    }
    case "bald":
      return `<path d="M92 176 C 92 160 94 150 98 142 L 104 160 Z M208 176 C 208 160 206 150 202 142 L 196 160 Z" fill="${c}"/>`;
    default:
      return "";
  }
}

function clothes(s) {
  const base = `<path d="M26 400 C 34 318 88 284 150 282 C 212 284 266 318 274 400 Z" fill="${s.cloth}"/>`;
  if (s.clothes === "crew") {
    return base + `<path d="M120 286 Q 150 312 180 286" stroke="${shade(s.cloth, -0.3)}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
      (s.necklace ? `<path d="M122 292 Q 150 330 178 292" stroke="#d4a640" stroke-width="3" fill="none"/><circle cx="150" cy="316" r="5" fill="#d4a640"/>` : "");
  }
  const lapelL = `<path d="M122 286 L 146 356 L 120 330 L 104 300 Z" fill="${shade(s.cloth, -0.25)}"/>`;
  const lapelR = `<path d="M178 286 L 154 356 L 180 330 L 196 300 Z" fill="${shade(s.cloth, -0.25)}"/>`;
  const shirt = `<path d="M124 284 L 150 352 L 176 284 Q 150 300 124 284 Z" fill="#f4f1ea"/>`;
  const tie = s.tie ? `<path d="M145 294 L 155 294 L 160 344 L 150 358 L 140 344 Z" fill="${s.tie}"/><path d="M144 288 L 156 288 L 155 298 L 145 298 Z" fill="${shade(s.tie, -0.2)}"/>` : "";
  return base + shirt + tie + lapelL + lapelR;
}

function face(s) {
  const skinDark = shade(s.skin, -0.18);
  const ink = "#2a211c";
  const browColor = s.hair === "bald" ? shade(s.hairColor, -0.2) : shade(s.hairColor, s.hairColor === "#d9d4ca" ? -0.25 : -0.05);
  const browY = 150;
  const brows = s.brows === "arch"
    ? `<path d="M116 ${browY + 2} Q 128 ${browY - 7} 140 ${browY}" /><path d="M160 ${browY} Q 172 ${browY - 7} 184 ${browY + 2}" />`
    : `<path d="M115 ${browY} L 140 ${browY - 2}" /><path d="M160 ${browY - 2} L 185 ${browY}" />`;
  const mouth = s.mouth === "smile"
    ? `<path d="M132 208 Q 150 224 168 208" stroke="#7a3b32" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<path d="M136 212 Q 150 216 164 212" stroke="#7a3b32" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  let beard = "";
  if (s.beard === "full") {
    beard = `<path d="M94 182 C 96 238 124 258 150 258 C 176 258 204 238 206 182 C 198 206 182 214 168 204 L 132 204 C 118 214 102 206 94 182 Z" fill="${s.hairColor}"/>`;
  } else if (s.beard === "short") {
    beard = `<path d="M98 190 C 104 232 128 246 150 246 C 172 246 196 232 202 190 C 194 214 178 222 150 224 C 122 222 106 214 98 190 Z" fill="${s.hairColor}" opacity="0.85"/><path d="M130 202 Q 150 194 170 202 Q 150 208 130 202 Z" fill="${s.hairColor}"/>`;
  }
  let glasses = "";
  if (s.glasses === "round") {
    glasses = `<g stroke="#2b2b2b" stroke-width="3" fill="rgba(255,255,255,0.18)"><circle cx="128" cy="170" r="16"/><circle cx="172" cy="170" r="16"/></g><path d="M144 168 Q 150 164 156 168" stroke="#2b2b2b" stroke-width="3" fill="none"/>`;
  } else if (s.glasses === "rect") {
    glasses = `<g stroke="#2b2b2b" stroke-width="3" fill="rgba(255,255,255,0.18)"><rect x="110" y="158" width="34" height="24" rx="6"/><rect x="156" y="158" width="34" height="24" rx="6"/></g><path d="M144 168 L 156 168" stroke="#2b2b2b" stroke-width="3"/>`;
  }
  const earrings = s.earrings ? `<circle cx="93" cy="190" r="4.5" fill="#d4a640"/><circle cx="207" cy="190" r="4.5" fill="#d4a640"/>` : "";
  const wrinkles = s.wrinkles ? `<g stroke="${skinDark}" stroke-width="2" fill="none" stroke-linecap="round"><path d="M126 132 L 174 132"/><path d="M130 140 L 170 140"/><path d="M106 176 L 112 178"/><path d="M194 178 L 188 176"/></g>` : "";
  return [
    `<ellipse cx="${HEAD.cx - HEAD.rx}" cy="172" rx="10" ry="16" fill="${skinDark}"/>`,
    `<ellipse cx="${HEAD.cx + HEAD.rx}" cy="172" rx="10" ry="16" fill="${skinDark}"/>`,
    `<ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="${s.skin}"/>`,
    wrinkles,
    frontHair(s),
    `<g stroke="${browColor}" stroke-width="4.5" fill="none" stroke-linecap="round">${brows}</g>`,
    `<g fill="${ink}"><ellipse cx="128" cy="170" rx="5" ry="6"/><ellipse cx="172" cy="170" rx="5" ry="6"/></g>`,
    `<g fill="#fff"><circle cx="130" cy="168" r="1.6"/><circle cx="174" cy="168" r="1.6"/></g>`,
    `<path d="M151 174 Q 145 192 153 196" stroke="${skinDark}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    beard,
    mouth,
    glasses,
    earrings,
  ].join("");
}

function svg(s) {
  const neck = `<path d="M128 214 L 128 290 Q 150 304 172 290 L 172 214 Z" fill="${shade(s.skin, -0.1)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="600" height="800">` +
    `<rect width="300" height="400" fill="${s.bg}"/>` +
    `<circle cx="150" cy="170" r="128" fill="${shade(s.bg, 0.35)}"/>` +
    backHair(s) + neck + clothes(s) + face(s) +
    `</svg>\n`;
}

SPECS.forEach((s, i) => {
  const name = `demo-${String(i + 1).padStart(2, "0")}.svg`;
  writeFileSync(new URL(name, OUT), svg(s));
});
console.log(`Wrote ${SPECS.length} synthetic demo portraits to public/portraits/demo/`);
