#!/usr/bin/env node

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { POST_TAGS } from "../src/lib/post-tags.js";

const postsDirectory = resolve("src/routes/posts");
const errors = [];
let postCount = 0;

for (const entry of readdirSync(postsDirectory, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith("[")) continue;

  const postPath = resolve(postsDirectory, entry.name, "index.svx");
  let source;
  try {
    source = readFileSync(postPath, "utf8");
  } catch {
    errors.push(`${entry.name}: missing index.svx`);
    continue;
  }

  postCount += 1;
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const tag = frontmatter?.[1]
    .match(/^tags:\s*(.*?)\s*$/m)?.[1]
    .replace(/^['"]|['"]$/g, "")
    .trim();

  if (!tag) {
    errors.push(`${entry.name}: missing frontmatter tag`);
  } else if (!POST_TAGS.includes(tag)) {
    errors.push(
      `${entry.name}: unknown tag "${tag}" (allowed: ${POST_TAGS.join(", ")})`,
    );
  }
}

if (errors.length > 0) {
  console.error(`Post validation failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log(
  `Validated ${postCount} posts against tags: ${POST_TAGS.join(", ")}`,
);
