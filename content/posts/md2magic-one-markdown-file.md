---
title: One Markdown File for Docs, Diagrams and Slides: Md2Magic
labels: Developer Tools, GitHub, Markdown
description: Keep your docs, architecture diagrams and slides in one Markdown file on GitHub. Try Md2Magic with a small AWS example. Free and open source.
image: ../images/md2magic-page.webp
---

Your design document is in Word. The architecture diagram is a PNG that someone exported last year. The slides are in a third place. Then the system changes, and now three things are wrong.

I built **Md2Magic** to fix this. One Markdown file holds the text, the diagrams and the slides. The file stays in your own GitHub repository, next to the code it describes. It is free and open source.

![One page with a list of topics on the left and an AWS architecture diagram on the right, made from a Markdown file](../images/md2magic-page.webp "This whole page comes from the one text file below")

## Try it in two minutes

You need no account for this. We describe a small AWS system: a mobile app sends photos, and a worker makes them smaller.

1. Copy the file below.
2. Open [md2magic.cybertechmind.com/view](https://md2magic.cybertechmind.com/view) and paste it.
3. Press **Show the page**.

````markdown title="image-uploads.md"
# Image uploads

Users send photos from our app. We make a small version of each photo and keep both in S3.

## Architecture

@summary: The upload is quick for the user, because the slow work happens later.

```md2arch
direction right
app "Mobile app" [icon: client]
api "Upload API | Lambda" [icon: aws-lambda]
bucket "Photos | S3" [icon: aws-s3]
queue "Resize jobs | SQS" [icon: aws-sqs]
worker "Resizer | Lambda" [icon: aws-lambda]

1. app -> api : asks for an upload link
2. app -> bucket : sends the photo
3. bucket -> queue : new photo
4. queue -> worker : one job per photo
5. worker -> bucket : saves the small version
```

@note 1: The app never gets AWS keys. It asks the API for a link that works for a few minutes.
@note 2: The photo goes straight to S3, so the API does not have to carry large files.
@note 3: S3 puts a message into the queue for every new photo.
@note 4: If many photos arrive at once, they wait in the queue and nothing is lost.
@note 5: The small version goes into another folder that starts no new job. Otherwise the resizer would run forever.

## Why a queue?

Resizing takes longer than the upload. With a queue, the user does not wait, and a failed job can run again.

```md2slides
# Why a queue?
---
## What we gain
- The user does not wait
- Busy hours do not lose photos
- A failed job runs again
```

## Check yourself

```quiz
Ten thousand photos arrive in one minute. What happens?
- [ ] The API refuses most of them
- [x] They wait in the queue
- [ ] S3 deletes the oldest ones
> The queue holds the jobs until a worker is free.
```
````

The text you paste stays in your browser until you make a link for it.

## What is in this file?

It is normal Markdown, with a few special code blocks:

| In the file | On the page |
| --- | --- |
| `## Heading` | A topic in the list on the left |
| A code block marked `md2arch` | An architecture diagram |
| A code block marked `md2slides` | Slides that you can present |
| A code block marked `quiz` | A question for the reader |
| `@note 1: ...` | The explanation of step 1 in the diagram |

You don't place boxes by hand. You write who talks to whom, such as `app -> api : asks for an upload link`, and the diagram is drawn for you.

## Explain the diagram step by step

A diagram with ten arrows is hard to read when you see it for the first time. Press **Present**, and it shows one step at a time, with your notes beside it.

![Step 3 of the diagram is highlighted: S3 puts a message into the queue for every new photo](../images/md2magic-steps.webp "Each step lights up with its own explanation")

Press **Take a tour**, and a voice reads the whole page and walks through the diagram. The voice runs in your browser. It is downloaded once.

## See what breaks

A diagram can also answer questions. Press **What breaks** and click a box to switch it off. Here the queue is off:

![The queue is switched off. The API, the app and S3 still work, and the resizer has nothing to do](../images/md2magic-what-breaks.webp "Uploads still work without the queue, but no small versions are made")

You see at once that users can still upload photos, but nobody makes them smaller. That is a good start for a talk about alarms and retries.

> [!NOTE] The answer follows from the arrows that you wrote. It is not a measurement of your real system.

## Why keep it in Git?

- **Review:** a changed diagram is a few changed lines in a pull request.
- **History:** every version of the file is a commit, so you can go back.
- **No lock-in:** without Md2Magic, it is still a Markdown file that you can read.
- **AI can write it:** an AI tool only has to write a text file. The [file format](https://md2magic.cybertechmind.com/llms-full.txt) is ready to give to Claude, ChatGPT or Cursor.

## More than one page

Md2Magic also brings together smaller tools, which work alone too:

| Tool | What it makes |
| --- | --- |
| [md2docs](https://md2docs.cybertechmind.com/) | Word and PDF files ([guide](/2026/07/markdown-to-word-pdf.html)) |
| [md2slides](https://md2slides.cybertechmind.com/) | Slides ([guide](/2026/10/markdown-to-slides-github.html)) |
| [md2arch](https://md2arch.cybertechmind.com/) | Architecture diagrams ([guide](/2026/12/architecture-diagram-as-code.html)) |
| [md2db](https://md2db.cybertechmind.com/) | Database docs from SQL or DBML |
| [md2api](https://md2api.cybertechmind.com/) | API docs from an OpenAPI file |
| [md2video](https://md2video.cybertechmind.com/) | Videos with a voice |
| [md2image](https://md2image.cybertechmind.com/) | Pictures for social media |

## Good to know before you start

- To open files from your repositories, you sign in with GitHub and give access to them. Pasting text works without this.
- Saving a tour as a video needs Chrome or Edge on a computer.
- You don't control the place of every box. If you need an exact drawing, a drawing tool is the better choice.

## Watch it in action

[Watch the film on YouTube](https://youtu.be/2PVrCLR6hVQ) (3:30 minutes). It shows the page, the tour and the live traffic.

## Start with one file

Take one system that only you can explain, and write it down as above. Ten lines are enough for a first diagram.

- [Open Md2Magic](https://md2magic.cybertechmind.com)
- [See the code on GitHub](https://github.com/moovendhan-v/Md2Magic)
- [Read the documentation](https://md2magic.cybertechmind.com/docs)

If something does not work for you, open an issue on GitHub or write a comment here.
