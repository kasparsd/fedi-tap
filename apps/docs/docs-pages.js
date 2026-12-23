// Publishes the Markdown files under docs/, except the checkpoints and plans, as pages of the
// site: docs/x.md becomes docs/x.html, with
// an index of them all. Each file starts with front matter that names its `title` and `description`.
// A link that leads nowhere on the site, or from a doc to a missing file or heading, fails the build.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { Marked } from "marked";

const root = new URL("../..", import.meta.url).pathname;
const app = new URL(".", import.meta.url).pathname;
const docs = join(root, "docs");
const GITHUB = "https://github.com/kasparsd/fedi-tap/blob/main/";
// Pages built from HTML beside this file. A doc links to the source, which the site serves by name.
const PAGES = { "apps/docs/social-web.html": "social-web.html" };

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
// Dated evidence and work in progress stay in the repository.
const published = (name) => !/^(checkpoints|plans)\//.test(name);
const files = () =>
  walk(docs)
    .map((path) => relative(docs, path).split("\\").join("/"))
    .filter(published);

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Heading anchors as GitHub writes them, so that the same link works in both places.
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");

export function readDoc(source, name) {
  const found = /^---\n([\s\S]*?)\n---\n/.exec(source);
  const meta = {};
  for (const line of found?.[1].split("\n") ?? []) {
    const [, key, value] = /^(\w+):\s*(.*)$/.exec(line) ?? [];
    if (key) meta[key] = value.trim();
  }
  if (!meta.title || !meta.description) {
    throw new Error(`docs/${name} needs front matter with a title and a description`);
  }
  return { ...meta, body: source.slice(found[0].length) };
}

// Where a link written in docs/<from> leads from the built page.
function target(href, from) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return href;
  const [, path, hash = ""] = /^([^#]*)(#.*)?$/.exec(href);
  const inRoot = posix.normalize(posix.join("docs", posix.dirname(from), path));
  const inDocs = inRoot.startsWith("docs/") ? inRoot.slice(5) : null;
  if (!existsSync(join(root, inRoot))) throw new Error(`docs/${from} links to a missing ${inRoot}`);
  if (PAGES[inRoot]) return `${posix.relative(posix.dirname(from), PAGES[inRoot])}${hash}`;
  const onSite = inDocs && published(inDocs);
  if (onSite && inDocs.endsWith(".md")) return `${path.slice(0, -3)}.html${hash}`;
  if (onSite && /\.(png|jpe?g)$/.test(inDocs)) return href;
  return `${GITHUB}${inRoot}${hash}`;
}

export function renderDoc(source, name) {
  const { title, description, body } = readDoc(source, name);
  const anchors = new Map();
  const marked = new Marked({
    walkTokens(token) {
      if (token.type === "link" || token.type === "image") token.href = target(token.href, name);
      if (token.type === "html") {
        token.text = token.text.replace(
          /\b(src|href)="([^"]*)"/g,
          (_, attribute, value) => `${attribute}="${target(value, name)}"`,
        );
      }
    },
    renderer: {
      heading({ tokens, depth, text }) {
        const base = slug(text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"));
        const seen = anchors.get(base) ?? 0;
        anchors.set(base, seen + 1);
        const id = seen ? `${base}-${seen}` : base;
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      // Diagrams need scripts and inline styles the pages do not allow, so GitHub draws them.
      code({ text, lang }) {
        if (lang !== "mermaid") return false;
        return `<p><a href="${GITHUB}docs/${name}">See this diagram on GitHub</a></p>\n<pre><code>${escapeHtml(text)}</code></pre>\n`;
      },
    },
  });
  return { title, description, html: marked.parse(body) };
}

export function page({ name, title, description, html, csp }) {
  const up = "../".repeat(name.split("/").length - 1);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">${csp ? `\n<meta http-equiv="Content-Security-Policy" content="${csp}">` : ""}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="description" content="${escapeHtml(description)}">
<title>${escapeHtml(title)} · FediTap</title>
<link rel="stylesheet" href="${up}docs.css">
</head>
<body>
<nav><a href="${up}index.html">Docs</a> <a href="${up}social-web.html">Social Web</a> <a href="${up}../index.html">FediTap</a></nav>
<main>
${html}</main>
</body>
</html>
`;
}

const GROUPS = {
  "": "Guides",
  ux: "Interface",
  research: "Research",
};

function index(pages) {
  return Object.entries(GROUPS)
    .map(([folder, heading]) => {
      const items = pages
        .filter(({ name }) => (dirname(name) === "." ? "" : dirname(name)) === folder)
        .map(
          ({ name, title, description }) =>
            `<li><a href="${name.slice(0, -3)}.html">${escapeHtml(title)}</a>: ${escapeHtml(description)}</li>`,
        );
      return items.length ? `<h2>${heading}</h2>\n<ul>\n${items.join("\n")}\n</ul>\n` : "";
    })
    .join("");
}

// Every output file, by its path under docs/ on the site.
export function build(csp) {
  const all = files();
  const pages = all
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => ({ name, ...renderDoc(readFileSync(join(docs, name), "utf8"), name) }));
  const output = new Map(
    pages.map((doc) => [`${doc.name.slice(0, -3)}.html`, page({ ...doc, csp })]),
  );
  const home = { name: "index.md", title: "Documentation", description: "FediTap documentation." };
  output.set("index.html", page({ ...home, html: `<h1>Documentation</h1>\n${index(pages)}`, csp }));
  output.set("docs.css", readFileSync(join(app, "docs.css")));
  for (const name of all.filter((file) => /\.(png|jpe?g)$/.test(file))) {
    output.set(name, readFileSync(join(docs, name)));
  }

  // A link to a heading must name one that the page has.
  for (const [name, html] of output) {
    if (!name.endsWith(".html")) continue;
    for (const [, href, hash] of String(html).matchAll(/href="([^":]*?)#([^"]+)"/g)) {
      const linked = href ? posix.normalize(posix.join(posix.dirname(name), href)) : name;
      if (output.has(linked) && !String(output.get(linked)).includes(`id="${hash}"`)) {
        throw new Error(`docs: ${name} links to a missing heading ${linked}#${hash}`);
      }
    }
  }
  return output;
}

export function docsPages(csp) {
  const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".png": "image/png" };
  return {
    name: "feditap-docs",
    generateBundle() {
      for (const [name, source] of build(csp)) {
        this.emitFile({ type: "asset", fileName: name, source });
      }
    },
    // The dev server renders them as they are asked for. Vite serves the HTML files beside this one.
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = /^\/([^?#]*)/.exec(request.url)[1] || "index.html";
        if (Object.values(PAGES).includes(path) || !/\.(html|css|png|jpe?g)$/.test(path))
          return next();
        try {
          const source = build().get(path);
          if (source === undefined) return next();
          response.setHeader("content-type", types[posix.extname(path)] ?? "image/jpeg");
          response.end(source);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
