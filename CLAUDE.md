# CLAUDE.md — public site repo

This repository publishes the **Website Privacy Compliance Explorer** — a set of
prebuilt, standalone HTML explorers — to GitHub Pages. It is a published, curated
repository; keep its history clean and its contents limited to the site itself.

## Rules

- **The explorers are prebuilt, committed artifacts.** Do not add a build step,
  build tooling, or source/data files — GitHub Pages serves the repo root as-is.
- **Keep this repo to the published site plus the docs listed below.** Don't add
  unrelated tooling, notes, or working files.
- **Curated history** — intentional, well-messaged commits; no force-push rewrites
  after publishing.

## What lives here

The site at the repo **root**: the 8 prebuilt explorer HTML files + `index.html`,
`_shared/toolkit.js`, `site.config.json`, and `.nojekyll`. Plus `.github/ISSUE_TEMPLATE/` ·
`README.md` · `CONTACT.md` · `SECURITY.md` · `LICENSE` · `LICENSE-CONTENT.md` ·
this file · `.gitignore`.

## Deploy

GitHub Pages → Source: **Deploy from a branch** → `main` `/ (root)`. No workflow, no
build step. The `.nojekyll` file is required — it stops Jekyll from dropping the
underscore-prefixed `_shared/` folder.

## Tone

Everything here is an educational reference, **not legal advice** — keep that framing
in all copy. For methodology, data, or collaboration questions, point to `CONTACT.md`.
