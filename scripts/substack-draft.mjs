#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { chromium } from "playwright";

const SITE_URL = process.env.BLOG_URL ?? "https://lcmchris.github.io";
const PROFILE_PATH = resolve(
  process.env.SUBSTACK_PROFILE_PATH ?? ".substack-profile",
);
const args = process.argv.slice(2);
const slug = args.find((arg) => !arg.startsWith("--"));
const nonInteractive = process.env.SUBSTACK_NONINTERACTIVE === "1";

if (args.includes("--help") || !slug) {
  console.log(`Usage: pnpm substack:draft <post-slug>

Environment variables:
  BLOG_URL                 Published blog URL (default: ${SITE_URL})
  SUBSTACK_PUBLICATION_URL Publication URL, e.g. https://name.substack.com
  SUBSTACK_PROFILE_PATH    Browser profile directory (default: .substack-profile)

The script creates an autosaved draft and never clicks Publish or sends email.`);
  process.exit(args.includes("--help") ? 0 : 1);
}

if (!/^[A-Za-z0-9_-]+$/.test(slug)) {
  throw new Error(
    "The post slug may only contain letters, numbers, underscores, and hyphens.",
  );
}

const publicationUrl = process.env.SUBSTACK_PUBLICATION_URL;
if (!publicationUrl) {
  throw new Error(
    "Set SUBSTACK_PUBLICATION_URL to your publication, e.g. https://name.substack.com",
  );
}

const parsedPublicationUrl = new URL(publicationUrl);
if (parsedPublicationUrl.protocol !== "https:") {
  throw new Error("SUBSTACK_PUBLICATION_URL must be an https URL.");
}

const postPath = resolve(`src/routes/posts/${slug}/index.svx`);
if (!existsSync(postPath)) {
  throw new Error(`Post not found: src/routes/posts/${slug}/index.svx`);
}

const source = readFileSync(postPath, "utf8");
const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
const titleMatch = frontmatter?.[1].match(/^title:\s*["']?(.*?)["']?\s*$/m);
const title = titleMatch?.[1]?.trim();
if (!title) throw new Error(`Missing title in ${postPath}`);

const postUrl = new URL(`/posts/${slug}`, SITE_URL).toString();
const dashboardUrl = new URL("/publish/home", parsedPublicationUrl).toString();
const prompt = createInterface({ input: stdin, output: stdout });

async function waitForEnter(message) {
  await prompt.question(`${message}\nPress Enter to continue... `);
}

const context = await chromium.launchPersistentContext(PROFILE_PATH, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
});

try {
  const sourcePage = await context.newPage();
  console.log(`Loading published post: ${postUrl}`);
  const response = await sourcePage.goto(postUrl, { waitUntil: "networkidle" });
  if (!response?.ok()) {
    throw new Error(`Could not load published post (${response?.status() ?? "no response"}).`);
  }

  const article = sourcePage.locator("article");
  await article.waitFor({ state: "visible" });
  const content = await article.evaluate((node) => {
    const clone = node.cloneNode(true);
    clone.querySelector("h1")?.remove();
    clone.querySelectorAll("script, style").forEach((element) => element.remove());
    clone.querySelectorAll("[src]").forEach((element) => {
      element.setAttribute("src", new URL(element.getAttribute("src"), location.href));
    });
    clone.querySelectorAll("a[href]").forEach((element) => {
      element.setAttribute("href", new URL(element.getAttribute("href"), location.href));
    });
    return { html: clone.innerHTML, text: clone.innerText };
  });
  await sourcePage.close();

  const page = context.pages()[0];
  await page.goto(dashboardUrl, { waitUntil: "domcontentloaded" });

  if (!page.url().includes("/publish/")) {
    await waitForEnter("Sign in to Substack in the opened browser and open your publisher dashboard.");
    await page.goto(dashboardUrl, { waitUntil: "domcontentloaded" });
  }

  const createButton = page.getByRole("button", { name: /^create$/i }).first();
  if (await createButton.isVisible().catch(() => false)) {
    await createButton.click();
    const articleOption = page.getByText(/^article$/i).first();
    await articleOption.waitFor({ state: "visible" });
    await articleOption.click();
  } else {
    const createLink = page.getByRole("link", { name: /new post|create|article/i }).first();
    if (await createLink.isVisible().catch(() => false)) {
      await createLink.click();
    } else {
      await waitForEnter("Open a new Article in Substack's editor.");
    }
  }

  await page.waitForLoadState("domcontentloaded");
  const titleEditor = page.locator('textarea[data-testid="post-title"]');
  await titleEditor.waitFor({ state: "visible", timeout: 30_000 });

  const tagName = await titleEditor.evaluate((element) => element.tagName);
  if (tagName === "INPUT" || tagName === "TEXTAREA") {
    await titleEditor.fill(title);
  } else {
    await titleEditor.click();
    await page.keyboard.insertText(title);
  }

  const bodyEditor = page.locator('[data-testid="editor"][contenteditable="true"]');
  await bodyEditor.waitFor({ state: "visible", timeout: 30_000 });
  await bodyEditor.click();
  await bodyEditor.evaluate(
    (element, payload) => {
      const transfer = new DataTransfer();
      transfer.setData("text/html", payload.html);
      transfer.setData("text/plain", payload.text);
      element.dispatchEvent(
        new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: transfer,
        }),
      );
    },
    content,
  );

  // Substack saves title and body independently; allow both autosaves to settle.
  await page.waitForTimeout(10_000);
  console.log("Draft populated. Review formatting and images in the browser.");
  console.log("The script will not click Continue, Publish, or send an email.");
  if (!nonInteractive) {
    await waitForEnter("Leave the browser open while you review the autosaved draft.");
  }
} finally {
  prompt.close();
  await context.close();
}
