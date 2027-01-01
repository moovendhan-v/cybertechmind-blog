# Rules for AI tools that work in this repository

This repository is the blog www.cybertechmind.com: its posts (`content/`), its Blogger theme (`src/`) and a private page for writing (`editor/`).
A push to `main` that changes `content/` updates the live blog within about a minute.

## Writing or changing a post

1. New posts go in `content/posts/<short-name>.md`. The file name becomes the address, so use small letters, numbers and `-`.
2. **Always put `draft: true` in the settings of a new post.** Only the owner publishes: they press Publish in the editor, or remove that line.
3. Do not change a published post (one without `draft: true`) unless the owner asked for that post. Show them the change before it goes to `main`.
4. Never change or remove `url:` and `imported:`. They connect the file to the post on the blog.
5. This repository is public, drafts included. Never write real keys, passwords, account numbers or private names.
6. Do not invent facts, numbers, test results or quotes. Mark what the owner must check with `[CHECK]`.

```markdown
---
title: Under 60 characters
labels: AWS, Security
description: 120 to 158 characters that say what the reader gets.
draft: true
---

Start with the problem the reader has. Then use ## headings.
```

- Write simple, direct English. No filler. Use one to five of these labels: API Design, AWS, Backend, Developer Tools, GitHub, Markdown, Node.js, PostgreSQL, React, Security. Ask before you add a new one.
- Give every code block a language. Everything else a post can hold is in `MARKDOWN-GUIDE.md`.
- Pictures go in `content/images/`. Use them like this: `![what it shows](../images/name.webp)`.
- Check your work: `python3 tools/blogger_sync.py --check`

## Changing the code

- `md2blog.py` and `editor/public/md.js` must give the same HTML. Change both, then run `cd editor && npm test`.
- `python3 tools/test_blogger_sync.py` tests the sync. `python3 src/build.py` builds the theme (`template.xml`).
- `editor/worker.js` holds the sign-in and the only key. Keys never go to the browser, into a file or into a log.
