// Rewrites src/data/instances.json, the servers the sign-in field suggests, most popular first.
// Run with `npm run update:instances` and commit the result. Needs network access; no dependencies.
//
// Two independent sources, so that neither one's blind spots decide the list:
//
//   FediDB (api.fedidb.org)           crawls the whole network, whatever software it runs. Ranked
//                                     by monthly active users: the registered-user count includes
//                                     abandoned accounts and servers that stopped accepting anyone.
//   joinmastodon.org directory        curated by Mastodon gGmbH. Ranked by users active last week.
//
// Only servers with a Mastodon-compatible API can be signed in to from a server name alone, so FediDB
// is asked for those kinds of software. The two rankings are merged by reciprocal rank fusion: a
// server scores 1 / (K + rank) in each source that lists it, so a top place counts for much more than
// a middle one and a big server that only one source knows still beats a small one both know. The best
// COUNT are kept. Nothing is written unless both sources answered and enough servers came out.

import { readFileSync, writeFileSync } from "node:fs";

const COUNT = 100;
const FEDIDB = "https://api.fedidb.org/v1/servers";
const JOINMASTODON = "https://api.joinmastodon.org/servers";
// FediDB software with a Mastodon-compatible API, and how many pages of 40 (by registered users,
// the only order FediDB pages in) to read before ranking by active users.
const SOFTWARE = { mastodon: 12, gotosocial: 1, pleroma: 1, akkoma: 1, hometown: 1 };
const K = 10;
const FRESH_DAYS = 14;
const MIN = 50;
const target = new URL("../../src/data/instances.json", import.meta.url);

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/u;

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

/** FediDB's servers for one kind of software, a page at a time, each following the cursor. */
async function fediDbPages(software, pages) {
  const found = [];
  let url = `${FEDIDB}?limit=40&software=${software}`;
  for (let page = 0; page < pages && url; page += 1) {
    const body = await getJson(url);
    found.push(...body.data);
    url = body.links?.next ?? null;
  }
  return found;
}

async function fediDb() {
  const cutoff = Date.now() - FRESH_DAYS * 86400000;
  const servers = [];
  for (const [software, pages] of Object.entries(SOFTWARE)) {
    servers.push(...(await fediDbPages(software, pages)));
  }
  return servers
    .filter(
      (server) =>
        DOMAIN.test(server.domain) &&
        Date.parse(server.last_seen_at) > cutoff &&
        server.stats?.monthly_active_users > 0,
    )
    .map((server) => ({ domain: server.domain, score: server.stats.monthly_active_users }));
}

async function joinMastodon() {
  const servers = await getJson(JOINMASTODON);
  return servers
    .filter((server) => DOMAIN.test(server.domain) && server.last_week_users > 0)
    .map((server) => ({ domain: server.domain, score: server.last_week_users }));
}

/** Domain to its reciprocal rank: 1 / (K + place), with the biggest server in place 1. */
function places(servers) {
  const sorted = [...new Map(servers.map((server) => [server.domain, server])).values()].sort(
    (left, right) => right.score - left.score,
  );
  return new Map(sorted.map((server, index) => [server.domain, 1 / (K + index + 1)]));
}

const [first, second] = await Promise.all([fediDb(), joinMastodon()]);
const fromFediDb = places(first);
const fromDirectory = places(second);
const activity = new Map(first.map((server) => [server.domain, server.score]));
const ranked = [...new Set([...fromFediDb.keys(), ...fromDirectory.keys()])]
  .map((domain) => ({
    domain,
    total: (fromFediDb.get(domain) ?? 0) + (fromDirectory.get(domain) ?? 0),
    active: activity.get(domain) ?? 0,
  }))
  .sort((x, y) => y.total - x.total || y.active - x.active || x.domain.localeCompare(y.domain))
  .slice(0, COUNT);

if (ranked.length < MIN) {
  console.error(`error: only ${ranked.length} servers came out; ${target.pathname} is unchanged.`);
  process.exit(1);
}

const before = new Set(JSON.parse(readFileSync(target, "utf8")));
writeFileSync(
  target,
  `${JSON.stringify(
    ranked.map((item) => item.domain),
    null,
    2,
  )}\n`,
);
const names = new Set(ranked.map((item) => item.domain));
console.log(
  `${ranked.length} servers from ${first.length} (FediDB) and ${second.length} (joinmastodon.org).`,
);
console.log(`added:   ${[...names].filter((name) => !before.has(name)).join(" ") || "none"}`);
console.log(`removed: ${[...before].filter((name) => !names.has(name)).join(" ") || "none"}`);
