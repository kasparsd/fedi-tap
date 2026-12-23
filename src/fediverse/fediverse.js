// ActivityPub and RSS logos are from Simple Icons (CC0). The other marks are drawn here.
const ICONS = {
  play: { fill: true, d: "M7 4.5l13 7.5-13 7.5z" },
  stop: { fill: true, d: "M6 6h12v12H6z" },
  globe: {
    d: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  },
  activitypub: {
    fill: true,
    d: "M10.91 4.442L0 10.74v2.52L8.727 8.22v10.077l2.182 1.26zM6.545 12l-4.364 2.52 4.364 2.518zm6.545-2.52L17.455 12l-4.364 2.52zm0-5.038L24 10.74v2.52l-10.91 6.298v-2.52L21.819 12 13.091 6.96z",
  },
  at: { d: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-4 7.5" },
  nostr: {
    d: "M7.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M21.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M14.5 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M7.5 6h9M6.2 8.2l4.6 8.6M17.8 8.2l-4.6 8.6",
  },
  feed: {
    fill: true,
    d: "M19.199 24C19.199 13.467 10.533 4.8 0 4.8V0c13.165 0 24 10.835 24 24h-4.801zM3.291 17.415c1.814 0 3.293 1.479 3.293 3.295 0 1.813-1.485 3.29-3.301 3.29C1.47 24 0 22.526 0 20.71s1.475-3.294 3.291-3.295zM15.909 24h-4.665c0-6.169-5.075-11.245-11.244-11.245V8.09c8.727 0 15.909 7.184 15.909 15.91z",
  },
  atom: {
    d: "M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M2 12c0-6 20-6 20 0S2 18 2 12M7 3.300c5.200-3 15.200 14.300 10 17.400S1.800 6.300 7 3.300M17 3.300c5.200 3-4.800 20.400-10 17.400S11.800.3 17 3.300",
  },
  json: {
    d: "M9 3c-3 0-3 2-3 4.5S6 12 3 12c3 0 3 2 3 4.500S6 21 9 21M15 3c3 0 3 2 3 4.500S18 12 21 12c-3 0-3 2-3 4.500S18 21 15 21",
  },
  indieweb: { d: "M4 5h16v14H4zM8 10h.01M11 10h5M8 14h8" },
  email: { d: "M3 6h18v12H3zM3 7l9 7 9-7" },
  matrix: { d: "M6 4H3v16h3M18 4h3v16h-3M8 16v-6M8 12c1-3 4-3 4 0v4M12 12c1-3 4-3 4 0v4" },
  xmpp: { d: "M4 4h16v11H11l-5 5v-5H4zM8 9.5h.01M12 9.5h.01M16 9.5h.01" },
  markdown: { d: "M2 5h20v14H2zM6 15V9l3 3 3-3v6M17 9v6M14.500 12.500L17 15l2.500-2.500" },
  person: { d: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c1-5 4-7 8-7s7 2 8 7" },
};

// A type of null means there is no media type to name. "to" forms are only ever a destination.
const FORMS = [
  { id: "web", name: "Web", icon: "globe", type: "text/html" },
  { id: "ap", name: "ActivityPub", icon: "activitypub", type: "application/activity+json" },
  { id: "at", name: "ATproto", icon: "at", type: null },
  { id: "nostr", name: "Nostr", icon: "nostr", type: null },
  { id: "rss", name: "RSS", icon: "feed", type: "application/rss+xml" },
  { id: "atom", name: "Atom", icon: "atom", type: "application/atom+xml" },
  { id: "jsonfeed", name: "JSON Feed", icon: "json", type: "application/feed+json" },
  { id: "markdown", name: "Markdown", icon: "markdown", type: "text/markdown" },
  // The web page itself, read through its IndieWeb classes.
  {
    id: "indieweb",
    name: "IndieWeb",
    icon: "indieweb",
    type: "text/html",
    to: ["Post", "Profile"],
  },
  { id: "email", name: "Email", icon: "email", type: null, to: ["Profile"] },
  { id: "matrix", name: "Matrix", icon: "matrix", type: null, to: ["Profile"] },
  { id: "xmpp", name: "XMPP", icon: "xmpp", type: null, to: ["Profile"] },
];
const CONTACTS = ["email", "matrix", "xmpp"];

const SITE = "https://dana.example";
const DID = "did:plc:dana";
const PUBLICATION = `at://${DID}/site.standard.publication/self`;
const THINGS = [
  {
    name: "Post",
    path: "/tomatoes",
    ap: `${SITE}/?p=41`,
    at: `at://${DID}/site.standard.document/3ktomato`,
    nostr: "nostr:naddr1tomato",
  },
  {
    name: "Profile",
    path: "/",
    ap: `${SITE}/@dana`,
    at: `at://${DID}`,
    nostr: "nostr:nprofile1dana",
  },
];

function address(item, id) {
  const page = SITE + item.path;
  const under = SITE + (item.path === "/" ? "" : item.path);
  return {
    web: page,
    indieweb: page,
    ap: item.ap,
    at: item.at,
    nostr: item.nostr,
    rss: `${under}/feed.xml`,
    atom: `${under}/atom.xml`,
    jsonfeed: `${under}/feed.json`,
    markdown: `${under}/index.md`,
    email: "mailto:dana@dana.example",
    matrix: "matrix:u/dana:dana.example",
    xmpp: "xmpp:dana@dana.example",
  }[id];
}

const GENERIC = "Generic web linking (RFC 8288)";
const PROPOSED = "Proposed: no specification defines this";
const BRIDGED = "NIP-48, only for events bridged from the original";
const AP_DRAFT = "ActivityPub HTML discovery (draft)";
const attribute = (to) => (to.type ? `\n  type="${to.type}"` : "");
const htmlLink = (rel, to, href) => `<link\n  rel="${rel}"${attribute(to)}\n  href="${href}">`;
const headerLink = (rel, to, href) =>
  `Link: <${href}>;\n  rel="${rel}"${to.type ? `;\n  type="${to.type}"` : ""}`;

// The link that each non-web form carries inside itself. Returns [code, note, rel].
function inside(item, from, to, href) {
  const profile = item.name === "Profile";
  const web = to.id === "web";
  if (from.id === "ap") {
    const code = `"url": {\n  "type": "Link",\n  "mediaType": "${to.type}",\n  "href": "${href}"\n}`;
    if (web) return [code, `ActivityStreams url; ${AP_DRAFT}`];
    return to.type
      ? [code, "ActivityStreams url"]
      : [`"url": {\n  "type": "Link",\n  "href": "${href}"\n}`, PROPOSED];
  }
  if (from.id === "at") {
    if (web && profile)
      return [`"website": "${href}"`, "The website field of the Bluesky profile record"];
    if (web)
      return [
        `"site": "${PUBLICATION}",\n"path": "${item.path}"`,
        "standard.site: the publication's url plus this path",
      ];
    return [`"alternates": [\n  { "uri": "${href}" }\n]`, PROPOSED];
  }
  if (from.id === "nostr") {
    if (web && profile) return [`"website": "${href}"`, "NIP-24 profile metadata"];
    const protocol = { web: "web", ap: "activitypub", at: "atproto", rss: "rss" }[to.id];
    if (protocol) return [`["proxy",\n  "${href}",\n  "${protocol}"]`, BRIDGED];
    return [`["alternate",\n  "${href}"]`, PROPOSED];
  }
  if (from.id === "atom") return [htmlLink("alternate", to, href), "Atom, RFC 4287"];
  if (web && from.id === "rss") return [`<link>${href}</link>`, "RSS 2.0 item link"];
  if (web && from.id === "jsonfeed") return [`"url": "${href}"`, "JSON Feed item url"];
}

// Each way of publishing is [code or null, note]. rel names the link's relation.
function mappings(item, from, to) {
  const href = address(item, to.id);
  const profile = item.name === "Profile";
  const kind = item.name.toLowerCase();
  const none = [null, ""];
  const result = {
    rel: "alternate",
    head: none,
    header: none,
    inside: none,
    known: none,
    same: none,
  };

  if (to.id === "indieweb") {
    result.rel = profile ? "h-card" : "h-entry";
    result.same = [
      profile
        ? `<div class="h-card">\n  <a class="p-name u-url"\n    href="${href}">Dana Writer</a>\n</div>`
        : `<article class="h-entry">\n  <a class="u-url"\n    href="${href}">…</a>\n</article>`,
      "microformats2: the page itself is the data",
    ];
    return result;
  }
  if (CONTACTS.includes(to.id)) {
    result.rel = "me";
    result.head = [htmlLink("me", to, href), "rel=me"];
    result.header = [headerLink("me", to, href), GENERIC];
    return result;
  }

  if (from.id !== "web") {
    const found = inside(item, from, to, href);
    if (found) result.inside = found;
    // Records and events are not served over HTTP with headers of their own.
    if (from.id !== "at" && from.id !== "nostr")
      result.header = [headerLink("alternate", to, href), GENERIC];
    if (from.id === "ap" && to.id === "web") {
      result.same = [`GET ${item.ap}\nAccept: text/html`, "HTTP content negotiation"];
      if (profile)
        result.known = [
          `GET /.well-known/webfinger\n  ?resource=acct:dana@dana.example\n\n{ "rel":\n  "http://webfinger.net/rel/profile-page",\n  "href": "${href}" }`,
          "WebFinger profile page",
        ];
    }
    return result;
  }

  // From the web page.
  result.head = [htmlLink("alternate", to, href), "Feed autodiscovery"];
  result.header = [headerLink("alternate", to, href), GENERIC];
  if (to.id === "jsonfeed") result.head[1] = "JSON Feed discovery";
  if (to.id === "markdown") result.head[1] = GENERIC;
  if (to.id === "ap") {
    result.head[1] = AP_DRAFT;
    result.header[1] = AP_DRAFT;
    result.known = [
      `GET /.well-known/webfinger\n  ?resource=acct:dana@dana.example\n\n{ "rel": "self",\n  "type": "${to.type}",\n  "href": "${SITE}/@dana" }`,
      profile ? "WebFinger finds this profile" : `WebFinger finds the author, not one ${kind}`,
    ];
  }
  if (to.id === "at") {
    if (profile) {
      result.head[1] = PROPOSED;
      result.header[1] = PROPOSED;
      result.known = [
        `GET /.well-known/atproto-did\n${DID}`,
        "Names the account that uses this domain as its handle",
      ];
    } else {
      result.rel = "site.standard.document";
      result.head = [htmlLink(result.rel, to, href), "standard.site"];
      result.header = [headerLink(result.rel, to, href), PROPOSED];
      result.known = [
        `GET /.well-known/\n  site.standard.publication\n${PUBLICATION}`,
        "Names the publication the document belongs to",
      ];
    }
  }
  if (to.id === "nostr") {
    if (profile) result.rel = "me";
    result.head = [htmlLink(result.rel, to, href), "NIP-21"];
    result.header = [headerLink(result.rel, to, href), GENERIC];
    result.known = [
      `GET /.well-known/nostr.json?name=dana\n{ "names":\n  { "dana": "<public key>" } }`,
      profile ? "NIP-05 finds this profile" : `NIP-05 finds the author, not one ${kind}`,
    ];
  }
  if (to.id === "ap" || to.id === "markdown") {
    result.same = [
      `GET ${item.path === "/" ? `${SITE}/` : SITE + item.path}\nAccept: ${to.type}`,
      "HTTP content negotiation",
    ];
  }
  return result;
}

// Listed with the most direct way first.
const CARRIERS = [
  { key: "head", label: "<link>" },
  { key: "header", label: "Link: header" },
  { key: "inside", label: "Inside the document" },
  { key: "same", label: "The same URL" },
  { key: "known", label: "/.well-known/" },
];

const NS = "http://www.w3.org/2000/svg";
function icon(name, stroke = 2) {
  const { d, fill, size = [24, 24], view = "0 0 24 24" } = ICONS[name];
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", size[0]);
  svg.setAttribute("height", size[1]);
  svg.setAttribute("viewBox", view);
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", fill ? "currentColor" : "none");
  if (!fill) {
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", stroke);
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
  }
  svg.append(path);
  return svg;
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const form = (id) => FORMS.find((f) => f.id === id);
let thing = 0;
let playing = !reduced.matches;
let hovering = false;
let shown = "";

function avatar(size) {
  const svg = icon("person", 1.5);
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  return svg;
}

// How each protocol writes who this is. The rest go by the domain.
const HANDLES = { ap: "@dana@dana.example", at: "@dana.example", nostr: "dana@dana.example" };

function card(kind, source) {
  const handle = HANDLES[source] ?? "dana.example";
  const object = $("object");
  object.className = `object ${{ Post: "post", Profile: "profile" }[kind]}`;
  object.setAttribute("aria-label", kind);
  if (kind === "Profile") {
    object.replaceChildren(
      avatar(36),
      el("strong", "Dana Writer"),
      el("span", handle, "handle"),
      el("p", "Grows things. Writes about most of them."),
    );
  } else {
    const who = el("div", "", "who");
    const name = el("div");
    name.append(el("strong", "Dana Writer"), el("small", handle));
    who.append(avatar(36), name);
    object.replaceChildren(
      who,
      el("p", "The garden finally has tomatoes. Forty days late and worth it.", "body"),
    );
  }
}

// A row of forms that scrolls sideways and loops. The one in the middle is chosen.
// The forms are listed three times so there is always more in both directions.
function makeRow(id) {
  const node = $(id);
  const row = { node, ids: [], chosen: "", settle: 0 };

  row.middle = (leaf) => leaf.offsetLeft + leaf.offsetWidth / 2 - node.scrollLeft;
  row.lap = () => node.children[row.ids.length].offsetLeft - node.children[0].offsetLeft;
  row.nearest = () => {
    const away = (leaf) => Math.abs(row.middle(leaf) - node.clientWidth / 2);
    return [...node.children].reduce((a, b) => (away(b) < away(a) ? b : a));
  };

  // Scrolls to the copy of a form that is closest to where the row already is.
  row.center = (formId, smooth) => {
    const copies = [...node.children].filter((each) => each.dataset.id === formId);
    const away = (each) => Math.abs(row.middle(each) - node.clientWidth / 2);
    const closest = copies.reduce((a, b) => (away(b) < away(a) ? b : a));
    node.scrollTo({
      left: closest.offsetLeft + closest.offsetWidth / 2 - node.clientWidth / 2,
      behavior: smooth && !reduced.matches ? "smooth" : "instant",
    });
    return closest;
  };

  // Of each form's three copies, screen readers get the one nearest the middle, which is the one on
  // screen. The chosen form is the row's only tab stop; the arrow keys move between forms.
  row.expose = () => {
    const away = (each) => Math.abs(row.middle(each) - node.clientWidth / 2);
    const shownCopy = new Map();
    for (const each of node.children) {
      const best = shownCopy.get(each.dataset.id);
      if (!best || away(each) < away(best)) shownCopy.set(each.dataset.id, each);
    }
    for (const each of node.children) {
      const exposed = shownCopy.get(each.dataset.id) === each;
      each.tabIndex = exposed && each.dataset.id === row.chosen ? 0 : -1;
      if (exposed) each.removeAttribute("aria-hidden");
      else each.setAttribute("aria-hidden", "true");
    }
  };

  row.fill = (ids, chosen) => {
    row.ids = ids;
    node.replaceChildren(
      ...[0, 1, 2].flatMap(() =>
        ids.map((formId) => {
          const f = form(formId);
          const leaf = el("button", "", "form");
          leaf.type = "button";
          leaf.dataset.id = formId;
          leaf.setAttribute("aria-label", f.name);
          leaf.append(icon(f.icon), el("span", f.name));
          leaf.addEventListener("click", () => {
            if (row.dragged) return;
            stop();
            node.scrollTo({
              left: leaf.offsetLeft + leaf.offsetWidth / 2 - node.clientWidth / 2,
              behavior: reduced.matches ? "instant" : "smooth",
            });
          });
          return leaf;
        }),
      ),
    );
    row.chosen = chosen;
    const leaf = node.children[ids.length + ids.indexOf(chosen)];
    node.scrollLeft = leaf.offsetLeft + leaf.offsetWidth / 2 - node.clientWidth / 2;
  };

  // Once scrolling stops, move back to the middle copy without any visible jump.
  row.recentre = () => {
    if (row.drag || moving) return;
    const lap = row.lap();
    const index = [...node.children].indexOf(row.nearest());
    if (index < row.ids.length) node.scrollLeft += lap;
    else if (index >= row.ids.length * 2) node.scrollLeft -= lap;
    else return;
    // The focus stays with the card that is now in the middle.
    const focused = node.contains(document.activeElement);
    follow();
    if (focused) node.querySelector('[tabindex="0"]').focus({ preventScroll: true });
  };

  const ends = "onscrollend" in window;
  if (ends) node.addEventListener("scrollend", row.recentre);
  node.addEventListener("scroll", () => {
    // Older browsers do not say when a scroll ends, so a short pause stands for it.
    if (!ends) {
      clearTimeout(row.settle);
      row.settle = setTimeout(row.recentre, 120);
    }
    follow();
  });
  // Touch and trackpad scrolling are the browser's own. These only stop the playing.
  node.addEventListener("touchstart", () => stop(), { passive: true });
  node.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) stop();
    },
    { passive: true },
  );

  // A mouse can drag the row sideways, or drag a form onto the other row to choose it there.
  node.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    row.dragged = false;
    row.drag = {
      x: event.clientX,
      y: event.clientY,
      scroll: node.scrollLeft,
      id: event.target.closest(".form")?.dataset.id,
    };
  });
  return row;
}

const rows = { from: makeRow("from"), to: makeRow("to") };
const sources = FORMS.filter((f) => !f.to).map((f) => f.id);
// IndieWeb and the contact addresses are linked from the web page only.
const destinations = (from) =>
  FORMS.filter((f) =>
    f.to ? from === "web" && f.to.includes(THINGS[thing].name) : f.id !== from,
  ).map((f) => f.id);
let lastFrom = "web";

// The rows take turns while playing: the top one steps backwards, the bottom one forwards.
const GLIDE = 1400; // milliseconds a step takes
const REST = 4000; // milliseconds from one step to the next
let gliding = 0; // counts steps, so that a newer one or a stop cancels an older one
let moving = false;
let turn = "from";

const around = (list, id, by) => list[(list.indexOf(id) + by + list.length) % list.length];

// The next form along the row, passing over any the other row could not be paired with.
function upcoming(name) {
  if (name === "to") {
    const ids = destinations(rows.from.chosen);
    return around(ids, rows.to.chosen, 1);
  }
  let from = around(sources, rows.from.chosen, -1);
  // The form below stays put, so it must still be allowed under the new source.
  while (!destinations(from).includes(rows.to.chosen) && from !== rows.from.chosen)
    from = around(sources, from, -1);
  return from;
}

function glide() {
  // A form only the web page links to would hold the top row still, so the bottom row moves on instead.
  const name = turn === "from" && upcoming("from") !== rows.from.chosen ? "from" : "to";
  turn = name === "from" ? "to" : "from";
  const row = rows[name];
  const id = upcoming(name);
  const { node } = row;
  const places =
    (row.ids.indexOf(id) - row.ids.indexOf(row.chosen) + row.ids.length) % row.ids.length;
  const count = name === "to" ? places : places - row.ids.length;
  moving = true;
  node.classList.add("dragging"); // snapping would fight the movement
  const start = node.scrollLeft;
  const by = (count * row.lap()) / row.ids.length;
  const run = ++gliding;
  const began = performance.now();
  const frame = (now) => {
    if (run !== gliding) return;
    const t = Math.min((now - began) / GLIDE, 1);
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    node.scrollLeft = start + by * eased;
    if (t < 1) return requestAnimationFrame(frame);
    halt();
    follow();
  };
  requestAnimationFrame(frame);
}

function halt() {
  gliding++;
  moving = false;
  for (const row of Object.values(rows)) if (!row.drag) row.node.classList.remove("dragging");
}

// Keeps the address bar as a link to what is on screen, except while it changes by itself.
function remember() {
  const url = new URL(location.href);
  const pair = {
    kind: THINGS[thing].name.toLowerCase(),
    from: rows.from.chosen,
    to: rows.to.chosen,
  };
  for (const [name, value] of Object.entries(pair)) {
    if (playing) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  if (url.href === location.href) return;
  try {
    history.replaceState(null, "", url);
  } catch {
    // A page shown inside another document may not change its address. The link is only a convenience.
  }
}

// Tells screen readers the pair once it has stopped changing, but not while it changes by itself.
let saying = 0;
let loaded = false;
function announce(pair) {
  clearTimeout(saying);
  if (!loaded || playing) return;
  saying = setTimeout(() => {
    $("status").textContent = pair;
  }, 400);
}

// Marks the form in the middle of each row, and describes the pair when it changes.
function follow() {
  for (const row of Object.values(rows)) {
    const leaf = row.nearest();
    row.chosen = leaf.dataset.id;
    for (const each of row.node.children)
      each.setAttribute("aria-current", String(each.dataset.id === row.chosen));
    row.expose();
  }
  // Which forms can be linked to depends on the source and the kind of thing.
  const ids = destinations(rows.from.chosen);
  if (!moving && ids.join() !== rows.to.ids.join()) {
    let wanted = rows.to.chosen;
    if (wanted === rows.from.chosen) wanted = lastFrom;
    rows.to.fill(ids, ids.includes(wanted) ? wanted : ids[0]);
    return follow();
  }
  if (!moving) lastFrom = rows.from.chosen;
  const now = `${thing} ${rows.from.chosen} ${rows.to.chosen}`;
  if (now !== shown) {
    shown = now;
    card(THINGS[thing].name, rows.from.chosen);
    explain(form(rows.from.chosen), form(rows.to.chosen));
    remember();
    announce(
      `${THINGS[thing].name}: ${form(rows.from.chosen).name} to ${form(rows.to.chosen).name}`,
    );
  }
}

// Long addresses wrap after a slash or before a query where they can.
const wrapped = (url) =>
  url.split(/(?<=[^/]\/)(?=[^/])|(?=\?)/).flatMap((part) => [part, el("wbr")]);

const GUIDE = "https://github.com/kasparsd/fedi-tap/blob/main/docs/discovery.md";
const SECTIONS = { ap: ["ActivityPub", "fediverse-activitypub"], at: ["atproto", "atproto"] };

// What the link box shows: the first way that works.
const CARRIED = {
  head: "<link>",
  header: "Link: header",
  inside: { ap: "In the object:", at: "In the record:", nostr: "In the event:" },
  same: "Same URL:",
  known: "/.well-known/",
};

function explain(from, to) {
  const found = mappings(THINGS[thing], from, to);
  const working = CARRIERS.filter((c) => found[c.key][0]);
  const missing = CARRIERS.filter((c) => !found[c.key][0] && c.key !== "known" && c.key !== "same");
  const first = working[0];
  const carried = first ? CARRIED[first.key] : "No link";
  const proposed = Boolean(first) && found[first.key][1] === PROPOSED;
  $("address").replaceChildren(el("span"));
  $("address").firstChild.append(...wrapped(address(THINGS[thing], from.id)));
  $("prefix").textContent =
    (typeof carried === "object" ? (carried[from.id] ?? "In the document:") : carried) +
    (proposed ? " (proposed)" : "");
  $("links").classList.toggle("proposed", proposed);
  // IndieWeb marks up the page with class names, not a link relation.
  $("rel-name").textContent = to.id === "indieweb" ? "class" : "rel";
  $("rel").textContent = found.rel;
  $("type").textContent = to.type ?? "none";
  $("href").replaceChildren(...wrapped(address(THINGS[thing], to.id)));

  const items = working.map((c) => {
    const item = el("li");
    const heading =
      c.key === "inside" && from.id === "at"
        ? "Inside the record"
        : c.key === "inside" && from.id === "nostr"
          ? "Inside the event"
          : c.label;
    item.append(el("b", heading), el("small", found[c.key][1]), el("code", found[c.key][0]));
    return item;
  });
  if (missing.length)
    items.push(
      el(
        "li",
        `Not used here: ${missing.map((c) => (c.key === "inside" ? "inside the page" : c.label)).join(", ")}`,
        "off",
      ),
    );
  // The guide has a section for some protocols: the destination's first, else the source's.
  const section = SECTIONS[to.id] ?? SECTIONS[from.id];
  $("more").href = section ? `${GUIDE}#${section[1]}` : GUIDE;
  $("more").textContent = section
    ? `More on ${section[0]} discovery`
    : "More on how discovery works";
  $("bubble-title").textContent = `${from.name} to ${to.name}`;
  $("how").replaceChildren(...items);
}

function update() {
  const symbol = icon(playing ? "stop" : "play");
  symbol.setAttribute("width", 14);
  symbol.setAttribute("height", 14);
  $("pause").setAttribute("aria-label", `Animate: ${playing ? "stop" : "play"}`);
  $("pause").replaceChildren(symbol, el("span", playing ? "Stop" : "Play", "word"));
  for (const button of $("kinds").children) {
    button.setAttribute("aria-pressed", String(button.textContent === THINGS[thing].name));
  }
  shown = "";
  follow();
}

function stop() {
  if (!playing) return;
  playing = false;
  halt();
  update();
}

// Moves a row on by some number of places.
function step(row, places) {
  const list = row.ids;
  const next = list[(list.indexOf(row.chosen) + places + list.length) % list.length];
  const focused = row.node.contains(document.activeElement);
  const target = row.center(next, true);
  if (focused) target.focus({ preventScroll: true });
}

ICONS.back = { d: "M15 5l-7 7 7 7" };
ICONS.on = { d: "M9 5l7 7-7 7" };
for (const button of document.querySelectorAll(".side")) {
  button.append(icon(button.classList.contains("back") ? "back" : "on"));
  button.addEventListener("click", () => {
    stop();
    step(rows[button.dataset.row], Number(button.dataset.places));
  });
}
$("pause").addEventListener("click", () => {
  if (playing) return stop();
  playing = true;
  bubble(false);
  update();
});
reduced.addEventListener("change", () => {
  playing = !reduced.matches;
  halt();
  update();
});
$("kinds").append(
  ...THINGS.map((t, i) => {
    const button = el("button", t.name);
    button.type = "button";
    button.addEventListener("click", () => {
      thing = i;
      update();
    });
    return button;
  }),
);
// The arrow keys move the row that has the focus, and otherwise the destination.
document.addEventListener("keydown", (event) => {
  const places = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (
    !places ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    $("bubble").contains(event.target) ||
    $("about").open
  )
    return;
  event.preventDefault();
  stop();
  step($("from").contains(event.target) ? rows.from : rows.to, places);
});

// Mouse dragging. The source can be dropped below only if the destination can take its place.
const accepts = (row, id) =>
  row.ids.includes(id) ||
  (row === rows.to && id === rows.from.chosen && sources.includes(rows.to.chosen));
const over = (event) =>
  Object.values(rows).find((row) => {
    const box = row.node.getBoundingClientRect();
    return event.clientY >= box.top && event.clientY <= box.bottom;
  });
window.addEventListener("pointermove", (event) => {
  for (const row of Object.values(rows)) {
    const drag = row.drag;
    if (!drag) continue;
    const moved = event.clientX - drag.x;
    if (!row.dragged && Math.hypot(moved, event.clientY - drag.y) > 6) {
      row.dragged = true;
      row.node.classList.add("dragging");
      stop();
    }
    if (!row.dragged) continue;
    const onto = over(event);
    for (const each of Object.values(rows))
      each.node.parentElement.toggleAttribute(
        "data-drop",
        each === onto && each !== row && accepts(each, drag.id),
      );
    if (onto === row) row.node.scrollLeft = drag.scroll - moved;
  }
});
window.addEventListener("pointerup", (event) => {
  for (const row of Object.values(rows)) {
    const drag = row.drag;
    if (!drag) continue;
    row.drag = null;
    row.node.classList.remove("dragging");
    for (const each of Object.values(rows)) each.node.parentElement.removeAttribute("data-drop");
    if (!row.dragged) continue;
    const onto = over(event);
    if (onto && onto !== row && accepts(onto, drag.id)) {
      // Dropping the source on the bottom row first moves the source along, so it can be a destination.
      if (onto === rows.to && drag.id === rows.from.chosen) {
        const old = rows.to.chosen;
        rows.from.center(old, false);
        follow();
      }
      onto.center(drag.id, true);
    } else {
      row.center(row.nearest().dataset.id, true);
    }
  }
});

window.addEventListener("pointercancel", () => {
  for (const row of Object.values(rows)) {
    if (!row.drag) continue;
    row.drag = null;
    row.node.classList.remove("dragging");
    for (const each of Object.values(rows)) each.node.parentElement.removeAttribute("data-drop");
    row.center(row.nearest().dataset.id, true);
  }
});

// What this page is. It stops the playing, and closes with Escape, its button or a click outside it.
$("about-open").addEventListener("click", () => {
  stop();
  bubble(false);
  $("about").showModal();
});
$("about-close").addEventListener("click", () => $("about").close());
$("about").addEventListener("click", (event) => {
  if (event.target === $("about")) $("about").close();
});

// The bubble stops the playing, so that what it says holds still.
function bubble(open) {
  const dialog = $("bubble");
  if (!open) return dialog.close();
  stop();
  dialog.show();
  $("how").scrollTop = 0;
  dialog.scrollIntoView({ block: "nearest", behavior: reduced.matches ? "instant" : "smooth" });
}
// Closing can happen in several ways, so the button follows the dialog itself.
$("bubble").addEventListener("close", () => $("info").setAttribute("aria-expanded", "false"));
$("close").addEventListener("click", () => {
  bubble(false);
  $("info").focus();
});
$("info").addEventListener("click", () => {
  const open = !$("bubble").open;
  $("info").setAttribute("aria-expanded", String(open));
  bubble(open);
});
document.querySelector(".linkwrap").addEventListener("focusout", (event) => {
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) bubble(false);
});
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".linkwrap")) bubble(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !$("bubble").open) return;
  bubble(false);
  $("info").focus();
});
for (const row of Object.values(rows)) {
  row.node.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") hovering = true;
  });
  row.node.addEventListener("pointerleave", () => {
    hovering = false;
  });
}
window.addEventListener("resize", () => {
  for (const row of Object.values(rows)) row.center(row.chosen, false);
  follow();
});

setInterval(() => {
  if (playing && !hovering && !moving && !document.hidden) glide();
}, REST);

// A link can name a pair, as ?kind=profile&from=web&to=email. It then holds still.
const asked = new URLSearchParams(location.search);
let start = { from: "web", to: "ap" };
if (["kind", "from", "to"].some((name) => asked.has(name))) {
  playing = false;
  thing = Math.max(
    0,
    THINGS.findIndex((t) => t.name.toLowerCase() === asked.get("kind")),
  );
  const from = sources.includes(asked.get("from")) ? asked.get("from") : "web";
  const ids = destinations(from);
  const to = [asked.get("to"), "ap", "web"].find((id) => ids.includes(id));
  start = { from, to };
}

rows.from.fill(sources, start.from);
rows.to.fill(destinations(start.from), start.to);
update();
loaded = true;
