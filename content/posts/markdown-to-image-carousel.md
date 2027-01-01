---
title: Markdown to Image: Make a Carousel from Text
labels: Developer Tools, Markdown
description: Write one Markdown file and get a LinkedIn carousel, a story and a link preview, each with its own layout. Free, open source, and made in your browser.
image: ../images/md2image-carousel.webp
draft: true
---

You have a good tip for other developers. Then you spend an hour in a design tool: a carousel for LinkedIn, a story for Instagram, a preview picture for the link. You find a typing mistake, and you correct it in three files.

With **Markdown to image**, you write the text once. This guide makes a four page carousel about slow SQL queries, and the same text in two other sizes.

I use [md2image](https://md2image.cybertechmind.com/), a free and open source tool that I build. It works in your browser.

![A carousel with four dark pages. The first says: Your query is slow. Check these three things](../images/md2image-carousel.webp "Four pages, made from the text below")

## The whole carousel

````markdown title="post.md"
---
app: md2image
title: Slow query checklist
sizes: carousel, story, link
background: glow
handle: "@cybertechmind"
---

# Your query is slow. Check these **three** things

@label PostgreSQL

## Does it read the whole table?

- :search: Look: Run EXPLAIN ANALYZE and find Seq Scan
- :circle-check: Fix: Add an index for the WHERE columns

## Does it ask for too much?

- :circle-x: No: SELECT * with 40 columns
- :circle-check: Yes: Only the columns that you show

## Is it one query, or 101?

- :circle-x: No: One query for each row in a loop
- :circle-check: Yes: One JOIN for all rows

```caption
Three checks before you buy a bigger database. Which one did you miss last time?
```
````

## Make the images

1. Open [the md2image app](https://md2image.cybertechmind.com/app).
2. Replace the text with your own, or with the example above.
3. Download the images.

Your browser draws everything. Your text and your pictures are not uploaded.

## How the text becomes an image

| You write | You get |
| --- | --- |
| `# Heading` or `## Heading` | The next image |
| `**three**` in a heading | The word in your colour |
| `@label PostgreSQL` | Small words above the heading |
| `- :search: Look: ...` | A card with an icon |
| A block marked `caption` | The text for your post. It is not in the image |
| `sizes: carousel, story, link` | All images in these three sizes |

## One text, every size

A carousel is tall, and a link preview is wide. If you only cut one picture, words are missing. md2image makes a new layout for each size:

![The same words as a tall story and as a wide link preview. Both show the whole text](../images/md2image-sizes.webp "The first page as a story and as a link preview")

These are the sizes that developers need most:

| Name | Pixels | For |
| --- | --- | --- |
| `linkedin` | 1200 × 1200 | A LinkedIn post |
| `carousel` | 1080 × 1350 | A LinkedIn carousel |
| `story` | 1080 × 1920 | A story, a reel or a short |
| `link` | 1200 × 630 | The preview of a link (Open Graph) |
| `github` | 1280 × 640 | The social preview of a repository |
| `youtube` | 1280 × 720 | A thumbnail |
| `devto` | 1000 × 420 | A cover on dev.to |

Do you need another one? Write it as `1200x800`.

> [!TIP] For a carousel on LinkedIn, upload the PDF as a document. md2image makes it together with the images.

## Write a carousel that people finish

- **Page one is the problem, not your topic.** "Your query is slow" is better than "PostgreSQL performance tips".
- **Say how many.** "Three things" tells people that it is short.
- **One idea on one page.** If a page needs small letters, make two pages.
- **Give something to do.** "Run EXPLAIN ANALYZE and find Seq Scan" can be tried at once.
- **End with a real question.** Ask about something that people have seen themselves.

## Make images in a script

With a command, you can keep the text in Git and make the images again after each change:

```bash
npx @cybertechmind/md2magic-image@latest make post.md
```

For our file, this writes 12 images and one PDF: four pages in three sizes. You need Node.js 22 or newer.

Have you written an article already? Start from that:

```bash
npx @cybertechmind/md2magic-image@latest from article.md
```

Look at the result before you post it. You know best which three points matter.

## When another tool is better

- **You want to place each thing by hand, or draw by yourself.** Use a design tool.
- **You want a photo or an AI picture.** md2image sets text, cards, icons, code and charts. You can add a picture that you have.
- **You want to post automatically.** md2image makes the images and the caption. You post them yourself.

## Questions

::: details Is md2image free?
Yes. It is open source with the MIT licence, and it needs no account.
:::

::: details Can I change an image later?
Yes. The PNG has its text inside, so you can open it in md2image and change it. Put `source: false` at the top of the file if you don't want that.
:::

::: details Is the npm package called md2image?
No. That name belongs to somebody else. Ours is `@cybertechmind/md2magic-image`.
:::

## Start with your last answer

Which question did you answer for a colleague this week? Write the problem on page one, and the answer on the next three.

- [Make an image](https://md2image.cybertechmind.com/app)
- [Read the guide](https://md2image.cybertechmind.com/guide)
- [See the code on GitHub](https://github.com/moovendhan-v/Md2Magic)
- Do you want to explain the query itself? Start with [PostgreSQL transactions](/2025/03/postgress-transactions.html)
