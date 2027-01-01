/*
 * Generates media/og-image.jpg (1200 × 630) from the portrait and a vector card.
 * Usage (macOS, uses the built-in sips SVG/JPEG rasteriser): node scripts/make-og.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const portrait = await readFile(path.join(ROOT, "media", "rudra-roshan.jpg"));
const portraitUri = `data:image/jpeg;base64,${portrait.toString("base64")}`;
const scalesFile = await readFile(path.join(ROOT, "assets", "scales.svg"), "utf8");
const scalesPaths = scalesFile.match(
  /<g transform="translate\(0 1280\) scale\(0\.1 -0\.1\)"[^>]*>([\s\S]*?)<\/g>/
)[1];
const scalesMark = (x, y, size, fill) =>
  `<g transform="translate(${x} ${y}) scale(${size / 1280})"><g transform="translate(0 1280) scale(0.1 -0.1)" fill="${fill}" stroke="none">${scalesPaths}</g></g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="82%" cy="8%" r="72%">
      <stop offset="0" stop-color="#d8a84e" stop-opacity=".24"/>
      <stop offset=".58" stop-color="#d8a84e" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ox" cx="0%" cy="100%" r="62%">
      <stop offset="0" stop-color="#8f2d35" stop-opacity=".42"/>
      <stop offset="1" stop-color="#8f2d35" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset=".55" stop-color="#090f0c" stop-opacity="0"/>
      <stop offset="1" stop-color="#090f0c" stop-opacity=".72"/>
    </linearGradient>
    <pattern id="grid" width="62" height="62" patternUnits="userSpaceOnUse">
      <path d="M62 0H0V62" fill="none" stroke="#f3ede0" stroke-opacity=".055" stroke-width="1"/>
    </pattern>
    <filter id="mono" x="0" y="0" width="100%" height="100%">
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncR type="linear" slope=".94"/>
        <feFuncG type="linear" slope=".94"/>
        <feFuncB type="linear" slope=".92"/>
      </feComponentTransfer>
    </filter>
    <clipPath id="photo">
      <rect x="850" y="124" width="270" height="270"/>
    </clipPath>
  </defs>

  <rect width="1200" height="630" fill="#0d1411"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect width="1200" height="630" fill="url(#ox)"/>

  ${scalesMark(700, 160, 640, "#151e1a")}
  <circle cx="990" cy="302" r="286" fill="none" stroke="#d8a84e" stroke-opacity=".2" stroke-width="1.5"/>
  <circle cx="990" cy="302" r="248" fill="none" stroke="#d8a84e" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="2 10"/>

  <!-- Brand -->
  <circle cx="93" cy="88" r="20" fill="none" stroke="#d8a84e" stroke-width="1.5"/>
  <circle cx="93" cy="88" r="16" fill="none" stroke="#d8a84e" stroke-opacity=".35" stroke-width="1"/>
  <text x="93" y="94" text-anchor="middle" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="16" font-weight="600" fill="#f0cb86" letter-spacing="-.5">RR</text>
  <text x="126" y="86" font-family="'Avenir Next', 'Helvetica Neue', sans-serif" font-size="15" font-weight="600" fill="#f3ede0" letter-spacing="2.6">RUDRA ROSHAN</text>
  <text x="126" y="103" font-family="Menlo, monospace" font-size="8.2" fill="#a8946c" letter-spacing="1.9">LAW PROFESSOR, AUTHOR AND RESEARCHER</text>

  <!-- Hero copy -->
  <line x1="72" y1="168" x2="100" y2="168" stroke="#d8a84e" stroke-width="1.2"/>
  <text x="112" y="172" font-family="Menlo, monospace" font-size="10.2" fill="#e4bb6c" letter-spacing="2.1">LAW PROFESSOR  ·  PH.D. SCHOLAR  ·  ADVOCATE</text>

  <text x="70" y="262" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="72" fill="#f3ede0" letter-spacing="-2.4">Law, taught with</text>
  <text x="70" y="334" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="72" font-style="italic" fill="#f0cb86" letter-spacing="-2">conscience.</text>
  <text x="72" y="388" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="33" font-style="italic" fill="#f3ede0" fill-opacity=".86" letter-spacing="-.4">Research, written with consequence.</text>
  <text x="72" y="426" font-family="'Avenir Next', 'Helvetica Neue', sans-serif" font-size="14.5" fill="#f3ede0" fill-opacity=".6">Constitutional law · Criminal justice · Technology &amp; governance</text>

  <!-- Record -->
  <line x1="72" y1="470" x2="796" y2="470" stroke="#f3ede0" stroke-opacity=".2" stroke-width="1"/>

  <text x="72" y="524" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="34" fill="#f0cb86">97.2</text>
  <text x="72" y="543" font-family="Menlo, monospace" font-size="7.8" fill="#f3ede0" fill-opacity=".45" letter-spacing="1.5">UGC-NET PERCENTILE</text>

  <text x="270" y="524" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="34" fill="#f0cb86">02</text>
  <text x="270" y="543" font-family="Menlo, monospace" font-size="7.8" fill="#f3ede0" fill-opacity=".45" letter-spacing="1.5">ISBN-REGISTERED BOOKS</text>

  <text x="500" y="524" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="34" fill="#f0cb86">08</text>
  <text x="500" y="543" font-family="Menlo, monospace" font-size="7.8" fill="#f3ede0" fill-opacity=".45" letter-spacing="1.5">PUBLICATIONS</text>

  <text x="72" y="586" font-family="Menlo, monospace" font-size="8.2" fill="#f3ede0" fill-opacity=".34" letter-spacing="1.6">ASSISTANT PROFESSOR (LAW) · ASIAN LAW COLLEGE, CCSU, NOIDA</text>
  <text x="796" y="586" text-anchor="end" font-family="Menlo, monospace" font-size="8.2" fill="#e4bb6c" letter-spacing="1.4">RUDRAROSHAN.PAGES.DEV</text>

  <!-- Portrait plate -->
  <rect x="838" y="82" width="294" height="424" fill="#131d18" stroke="#f3ede0" stroke-opacity=".28" stroke-width="1"/>
  <path d="M838 100V82H856" fill="none" stroke="#d8a84e" stroke-width="2"/>
  <path d="M1114 506H1132V488" fill="none" stroke="#d8a84e" stroke-width="2"/>
  <text x="852" y="109" font-family="Menlo, monospace" font-size="7.4" fill="#f3ede0" fill-opacity=".46" letter-spacing="1.2">PLATE 01 / THE ACADEMIC</text>
  <text x="1118" y="109" text-anchor="end" font-family="Menlo, monospace" font-size="7.4" fill="#e4bb6c" letter-spacing="1.2">2026</text>
  <image href="${portraitUri}" x="850" y="124" width="270" height="270" preserveAspectRatio="xMidYMid slice" clip-path="url(#photo)" filter="url(#mono)"/>
  <rect x="850" y="124" width="270" height="270" fill="url(#fade)"/>
  <rect x="850" y="124" width="270" height="270" fill="#d8a84e" fill-opacity=".1"/>
  <rect x="850" y="124" width="270" height="270" fill="none" stroke="#f3ede0" stroke-opacity=".2"/>

  <rect x="1074" y="348" width="38" height="38" rx="7" fill="#000000"/>
  ${scalesMark(1079, 353, 28, "#f0cb86")}

  <g transform="translate(852, 414)">
    <rect x="0" y="2" width="3" height="11" fill="#d8a84e" fill-opacity=".45"/>
    <rect x="5" y="0" width="3" height="13" fill="#d8a84e" fill-opacity=".65"/>
    <rect x="10" y="-3" width="3" height="16" fill="#d8a84e"/>
    <rect x="15" y="1" width="3" height="12" fill="#d8a84e" fill-opacity=".55"/>
  </g>
  <text x="878" y="419" font-family="Menlo, monospace" font-size="7.2" fill="#f3ede0" fill-opacity=".45" letter-spacing="1.3">DOCTORAL STUDY</text>
  <text x="878" y="439" font-family="'Iowan Old Style', Palatino, Georgia, serif" font-size="18" fill="#f3ede0">Ph.D. in Law</text>
  <text x="1118" y="438" text-anchor="end" font-family="Menlo, monospace" font-size="17" fill="#e4bb6c">+</text>
  <line x1="852" y1="458" x2="1118" y2="458" stroke="#f3ede0" stroke-opacity=".14" stroke-width="1"/>
  <text x="852" y="478" font-family="Menlo, monospace" font-size="7.2" fill="#f3ede0" fill-opacity=".46" letter-spacing="1.1">CONSTITUTIONAL LAW</text>
  <text x="1118" y="478" text-anchor="end" font-family="Menlo, monospace" font-size="7.2" fill="#e4bb6c" letter-spacing="1.1">CRIMINAL JUSTICE</text>
</svg>`;

const tmp = await mkdtemp(path.join(os.tmpdir(), "rudra-og-"));
const svgFile = path.join(tmp, "og.svg");
const pngFile = path.join(tmp, "og.png");
const out = path.join(ROOT, "media", "og-image.jpg");

await writeFile(svgFile, svg, "utf8");
execFileSync("sips", ["-s", "format", "png", svgFile, "--out", pngFile], { stdio: "ignore" });
execFileSync(
  "sips",
  ["-s", "format", "jpeg", "-s", "formatOptions", "92", pngFile, "--out", out],
  { stdio: "ignore" }
);
await rm(tmp, { recursive: true, force: true });
console.log("Wrote media/og-image.jpg (1200×630)");
