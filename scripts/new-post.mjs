#!/usr/bin/env node

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { POST_TAGS } from "../src/lib/post-tags.js";

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`Usage: pnpm new:post [--title "Post title"] [--tag Writing]

If title or tag is omitted, the command prompts for it.
Allowed tags: ${POST_TAGS.join(", ")}`);
  process.exit(0);
}

function option(name) {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

function slugify(title) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normaliseTag(tag) {
  return POST_TAGS.find(
    (allowedTag) => allowedTag.toLowerCase() === tag.trim().toLowerCase(),
  );
}

let title = option("--title")?.trim();
let tagInput = option("--tag")?.trim();
let prompt;

if (!title || !tagInput) {
  prompt = createInterface({ input: stdin, output: stdout });
  title ||= (await prompt.question("Title: ")).trim();
  tagInput ||= (
    await prompt.question(`Tag (${POST_TAGS.join("/ ")}): `)
  ).trim();
  prompt.close();
}

if (!title) {
  console.error("A title is required.");
  process.exit(1);
}

const tag = normaliseTag(tagInput ?? "");
if (!tag) {
  console.error(`Unknown tag "${tagInput ?? ""}". Allowed tags: ${POST_TAGS.join(", ")}`);
  process.exit(1);
}

const slug = slugify(title);
if (!slug) {
  console.error("The title must contain at least one letter or number.");
  process.exit(1);
}

const now = new Date();
const date = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, "0"),
  String(now.getDate()).padStart(2, "0"),
].join("-");
const relativeDirectory = `src/routes/posts/${slug}`;
const postDirectory = resolve(relativeDirectory);

if (existsSync(postDirectory)) {
  console.error(`Post already exists: ${relativeDirectory}`);
  process.exit(1);
}

const contents = `---
title: ${JSON.stringify(title)}
tags: ${tag}
first: ${date}
last: ${date}
uuid: ${randomUUID()}
---

`;

mkdirSync(postDirectory);
writeFileSync(resolve(postDirectory, "index.svx"), contents, "utf8");

console.log(`Created ${relativeDirectory}/index.svx`);
