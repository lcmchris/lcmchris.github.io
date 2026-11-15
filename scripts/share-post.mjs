#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const SITE_URL = process.env.BLOG_URL ?? "https://lcmchris.github.io";
const args = process.argv.slice(2);
const shouldOpen = args.includes("--open");
const slug = args.find((arg) => !arg.startsWith("--"));

if (!slug) {
  console.error("Usage: pnpm share <post-slug> [--open]");
  process.exit(1);
}

if (!/^[A-Za-z0-9_-]+$/.test(slug)) {
  console.error("The post slug may only contain letters, numbers, underscores, and hyphens.");
  process.exit(1);
}

const postPath = resolve(`src/routes/posts/${slug}/index.svx`);
if (!existsSync(postPath)) {
  console.error(`Post not found: src/routes/posts/${slug}/index.svx`);
  process.exit(1);
}

const source = readFileSync(postPath, "utf8");
const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
const titleMatch = frontmatter?.[1].match(/^title:\s*["']?(.*?)["']?\s*$/m);
const title = titleMatch?.[1]?.trim();

if (!title) {
  console.error(`Missing title in ${postPath}`);
  process.exit(1);
}

const postUrl = new URL(`/posts/${slug}`, SITE_URL).toString();
const destinations = [
  {
    name: "Hacker News",
    url: `https://news.ycombinator.com/submitlink?u=${encodeURIComponent(postUrl)}&t=${encodeURIComponent(title)}`,
  },
  {
    name: "Lobsters",
    url: `https://lobste.rs/stories/new?url=${encodeURIComponent(postUrl)}&title=${encodeURIComponent(title)}`,
  },
];

console.log(`\n${title}\n${postUrl}\n`);
for (const destination of destinations) {
  console.log(`${destination.name}:\n${destination.url}\n`);
}
console.log("Substack: manually import or re-import the site's Atom feed from:");
console.log(`${new URL("/rss.xml", SITE_URL)}\n`);

if (!shouldOpen) {
  console.log("Add --open to open the two pre-filled submission forms for review.");
  process.exit(0);
}

const openCommand =
  process.platform === "darwin"
    ? "open"
    : process.platform === "win32"
      ? "explorer.exe"
      : "xdg-open";

for (const destination of destinations) {
  const child = spawn(openCommand, [destination.url], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}

console.log("Opened pre-filled forms. Review tags, check for duplicates, and submit manually.");
