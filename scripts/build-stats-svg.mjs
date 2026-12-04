#!/usr/bin/env node
/**
 * Renders assets/github-stats.svg from real GitHub REST API data
 * plus the local contribution snapshot in site/data/contributions.json.
 *
 * If the GitHub API request fails, the existing SVG is left untouched
 * and the script exits 0 so scheduled runs never break.
 *
 * Env: GH_USERNAME (default SHIVAY1510), GH_TOKEN (optional),
 *      CONTRIB_PATH (default site/data/contributions.json),
 *      OUTPUT_PATH (default assets/github-stats.svg)
 */

import fs from "node:fs";
import path from "node:path";

const LOGIN = process.env.GH_USERNAME || "SHIVAY1510";
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
const CONTRIB_PATH = process.env.CONTRIB_PATH || "site/data/contributions.json";
const OUTPUT = process.env.OUTPUT_PATH || "assets/github-stats.svg";

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

async function ghJson(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "profile-stats-svg",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res.json();
}

function readContributionTotal() {
  if (!fs.existsSync(CONTRIB_PATH)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(CONTRIB_PATH, "utf8"));
    return typeof data.total === "number" ? data.total : null;
  } catch {
    return null;
  }
}

const LANG_COLORS = {
  JavaScript: "#E5B5C7",
  TypeScript: "#C77B9B",
  Python: "#A12556",
  Java: "#F8F0F3",
  HTML: "#D488A6",
  CSS: "#8B4362",
  Shell: "#B6A3AC",
};

function fallbackColor(i) {
  const palette = ["#E5B5C7", "#C77B9B", "#A12556", "#8B4362", "#B6A3AC"];
  return palette[i % palette.length];
}

function buildSvg({ login, contributions, publicRepos, totalStars, followers, topLangs }) {
  const W = 495;
  const H = 238;

  const stats = [
    { label: "Total Contributions (1y)", value: contributions ?? "—", icon: "M12 2L14.8 8.5L22 9.3L16.5 14L18.2 21L12 17.3L5.8 21L7.5 14L2 9.3L9.2 8.5L12 2Z" },
    { label: "Public Repositories", value: publicRepos, icon: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Zm2.5 11.5H18V5H6.5a.5.5 0 0 0-.5.5v11.54c.16-.03.33-.04.5-.04Z" },
    { label: "Total Stars Earned", value: totalStars, icon: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" },
    { label: "Followers", value: followers, icon: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z" },
  ];

  const rowsXml = stats
    .map((s, idx) => {
      const y = 76 + idx * 25;
      return `
    <g transform="translate(28, ${y})">
      <svg x="0" y="-13" width="15" height="15" viewBox="0 0 24 24" fill="#C77B9B">
        <path d="${s.icon}"/>
      </svg>
      <text x="24" y="-1" fill="#B6A3AC" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="13" font-weight="500">${esc(s.label)}</text>
      <text x="439" y="-1" text-anchor="end" fill="#F8F0F3" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13.5" font-weight="700">${esc(s.value)}</text>
    </g>`;
    })
    .join("");

  const barW = 439;
  let curX = 28;
  const barSegments = topLangs
    .map((l, i) => {
      const w = i === topLangs.length - 1 ? Math.max(0, 28 + barW - curX) : Math.round((l.pct / 100) * barW);
      const rect = `<rect x="${curX}" y="176" width="${w}" height="8" fill="${l.color}"/>`;
      curX += w;
      return rect;
    })
    .join("");

  const legendXml = topLangs
    .map((l, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 28 + col * 230;
      const y = 202 + row * 19;
      return `
    <g transform="translate(${x}, ${y})">
      <circle cx="4" cy="-4" r="4" fill="${l.color}"/>
      <text x="13" y="0" fill="#B6A3AC" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="11.5">${esc(l.name)} ${l.pct}%</text>
    </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub stats for ${esc(login)}">
  <defs>
    <clipPath id="lang-bar-clip">
      <rect x="28" y="176" width="${barW}" height="8" rx="4"/>
    </clipPath>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="#190B12" stroke="#451126"/>
  <text x="28" y="36" fill="#E5B5C7" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="17" font-weight="700">GitHub at a glance</text>
  <text x="467" y="36" text-anchor="end" fill="#C77B9B" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12">@${esc(login)}</text>
  <line x1="28" y1="48" x2="467" y2="48" stroke="#451126" stroke-width="1"/>
  ${rowsXml}
  <g clip-path="url(#lang-bar-clip)">
    ${barSegments || `<rect x="28" y="176" width="${barW}" height="8" fill="#451126"/>`}
  </g>
  ${legendXml}
</svg>
`;
}

async function main() {
  let user;
  let repos;
  try {
    [user, repos] = await Promise.all([
      ghJson(`https://api.github.com/users/${LOGIN}`),
      ghJson(`https://api.github.com/users/${LOGIN}/repos?per_page=100&type=owner`),
    ]);
  } catch (err) {
    console.warn(`GitHub API fetch failed (${err.message}); leaving ${OUTPUT} unchanged.`);
    process.exit(0);
  }

  const totalStars = Array.isArray(repos)
    ? repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0)
    : 0;

  const langCounts = new Map();
  if (Array.isArray(repos)) {
    for (const r of repos) {
      if (!r.fork && r.language) {
        langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
      }
    }
  }
  const totalLangRepos = [...langCounts.values()].reduce((a, b) => a + b, 0);
  const topLangs = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, count], idx) => ({
      name,
      pct: totalLangRepos > 0 ? Math.round((count / totalLangRepos) * 100) : 0,
      color: LANG_COLORS[name] || fallbackColor(idx),
    }));

  const svg = buildSvg({
    login: user.login || LOGIN,
    contributions: readContributionTotal(),
    publicRepos: user.public_repos ?? 0,
    totalStars,
    followers: user.followers ?? 0,
    topLangs,
  });

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, svg, "utf8");
  console.log(`Wrote ${OUTPUT} for ${LOGIN} (${user.public_repos} repos, ${totalStars} stars).`);
}

main();
