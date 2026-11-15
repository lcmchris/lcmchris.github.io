A simple SvelteKit blog.

Each post and its assets live together:

```text
src/routes/posts/<slug>/
├── index.svx
└── image.png
```

Reference colocated images from `index.svx` with paths such as
`<img src="./image.png" alt="Description">`.

Post frontmatter must use one of the tags defined in
`src/lib/post-tags.js`. `pnpm validate:posts` checks every post, and deployment
stops before building if a tag is missing or unknown.

## Create a post

Run the interactive post generator:

```sh
pnpm new:post
```

Enter a title and one of the listed tags. It creates a snake_case post folder
with an `index.svx` containing today's date and a generated UUID. Values can
also be supplied directly:

```sh
pnpm new:post --title "My new post" --tag Writing
```

## Sharing a post

After publishing a post, generate pre-filled Hacker News and Lobsters submission
links with:

```sh
pnpm share virtual_cell_challenge
```

Pass `--open` to open both submission forms in your browser. The command never
submits automatically: review the title, choose accurate Lobsters tags, search
for duplicates, and only submit posts that fit each community.

```sh
pnpm share virtual_cell_challenge --open
```

Set `BLOG_URL` when sharing a different deployment URL. For Substack, use its
post importer manually with `https://lcmchris.github.io/rss.xml`; Substack does
not provide a supported public API for publishing posts automatically.

### Create a Substack draft

Install Playwright's browser once, then set your publication URL and create a
draft from an already-published blog post:

```sh
pnpm exec playwright install chromium
SUBSTACK_PUBLICATION_URL=https://your-publication.substack.com \
  pnpm substack:draft virtual_cell_challenge
```

The first run opens a browser for you to sign in. The login is kept in the
git-ignored `.substack-profile/` directory; no password or cookie is stored in
source control. The script transfers the title and rendered article into an
autosaved draft, then stops. It never clicks Continue or Publish and never sends
email to subscribers. Because Substack does not expose a supported article
publishing API, its editor may occasionally change and require selector updates.
