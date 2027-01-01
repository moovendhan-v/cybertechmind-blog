---
title: Markdown to Video: Make an MP4 in Your Browser
labels: Developer Tools, Markdown
description: Turn a Markdown file into an animated explainer video with subtitles and a voice. Your browser makes the MP4. Free, open source, and no upload needed.
image: ../images/md2video-film-scenes.webp
draft: true
---

You want to explain one idea in 30 seconds. In a video editor, that is an evening of work: boxes, arrows, timing and subtitles. Then a name changes, and you do half of it again.

With **Markdown to video**, the film is a text file. You change a word and make the video again. This guide makes a 26 second film about message queues from about 35 lines of text.

I use [md2video](https://md2video.cybertechmind.com/), a free and open source tool that I build. It works in your browser.

![Four scenes of the film: the title, two steps of an AWS diagram, and three cards with the results](../images/md2video-film-scenes.webp "Four moments of the film that the text below makes")

## The whole film

````markdown title="film.md"
---
app: md2video
title: Why a queue helps
voice: none
---

# Why a **queue** helps

@say Ten thousand orders arrive in one minute. What now?

## Follow one order

```md2arch
diagram architecture
direction right

app "Shop" [icon: web]
api "Orders" [icon: aws-lambda]
queue "Queue" [icon: aws-sqs]
mail "Send email" [icon: aws-lambda]

1. app -> api : new order
2. api -> queue : email job
3. queue -> mail : one at a time
```

@step 1: The shop sends the order.
@step 2: The order is saved, and the email becomes a job in the queue.
@step 3: Emails go out at their own speed. Nobody waits for them.

## What you get

- :zap: Speed: The customer does not wait for the email
- :repeat: Retry: A failed email is sent again
- :shield: Safety: A busy minute loses nothing

@say The customer is done in a moment, and nothing gets lost.
````

## Make the video

1. Open [the md2video app](https://md2video.cybertechmind.com/app).
2. Open **Script** and replace the text with the film above.
3. Press play and watch it.
4. Download the MP4.

Your browser makes the pictures, the voice and the MP4. Your text is not sent to a server.

## How the text becomes a film

| You write | In the film |
| --- | --- |
| `# Heading` or `## Heading` | A new scene |
| `@say ...` | A sentence for the voice and the subtitles |
| A list with `:zap: Speed: ...` | Cards with icons |
| A code block marked `md2arch` | A diagram that builds itself |
| `@step 2: ...` | What is said when arrow 2 appears |
| `voice: none` | Only subtitles, without a voice |

You don't set any times. The length of a scene comes from its words.

Delete the line `voice: none`, and the film speaks. The voice runs in your browser too. It is downloaded once.

## Write for the ear

A sentence can be good to read and hard to listen to. These rules help:

- **One idea in one sentence.** The viewer cannot go back as easily as a reader.
- **Begin with the problem.** "Ten thousand orders arrive in one minute. What now?" is better than "In this video, I will explain queues."
- **Do not read the screen aloud.** The card says "Retry". The voice says why that matters.
- **Show one diagram.** Three to five arrows are enough for a short film.
- **Read it aloud before you make it.** If you need a breath in the middle, make two sentences.

## Make it from the terminal

This is useful when you change a film often, or want to make it in a script:

```bash
npx @cybertechmind/md2magic-video@latest check film.md
```

```text
film.md: ready, 3 scenes, about 0:26
```

`check` names each mistake with its line. Then make the MP4:

```bash
npx @cybertechmind/md2magic-video@latest make film.md --srt
```

You need Node.js and Chrome or Edge. `--srt` also saves the subtitles as a file, which you can upload to YouTube.

The MP4 is 1920 × 1080. It also has the Markdown text inside. If you lose the file, you can get it back from the video:

```bash
npx @cybertechmind/md2magic-video@latest source film.mp4
```

Put `source: false` at the top of the film if you don't want that.

## Which browser do you need?

| Browser | Play | Save the MP4 |
| --- | --- | --- |
| Chrome, Edge | Yes | Yes |
| Firefox on a computer | Yes | From version 130 |
| Safari | Yes | From version 26 |

## When another tool is better

- **You want to show your app.** Record your screen. You can put the recording into the film with `![The new page](demo.mp4)`.
- **You want your face in the video.** Use a camera and a normal editor.
- **You want realistic scenes.** md2video draws text, cards, diagrams and charts. It does not invent film scenes with AI.

## Questions

::: details Is md2video free?
Yes. It is open source with the MIT licence, and it needs no account.
:::

::: details Can an AI write the film?
Yes. Give [the guide](https://md2video.cybertechmind.com/guide) to Claude, ChatGPT or another AI, with your topic. Check the facts before you publish.
:::

::: details Can I make a vertical video?
Yes. There are ready films in a tall format for shorts and reels. Open **Script**, then **Templates**, and search for `tall`.
:::

## Start with one question

Take a question that people ask you often. Write the answer in six sentences, and make three scenes from it.

- [Make a film](https://md2video.cybertechmind.com/app)
- [Read the guide](https://md2video.cybertechmind.com/guide)
- [See the code on GitHub](https://github.com/moovendhan-v/Md2Magic)
- Do you need slides and not a film? Read [Markdown to slides](/2026/10/markdown-to-slides-github.html)
