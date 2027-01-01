---
title: Architecture Diagram as Code: Draw AWS from Text
labels: AWS, Developer Tools, Markdown
description: Write a few lines of text and get an AWS architecture diagram with icons and numbered steps. Keep it in Git, and see what breaks when one part is off.
image: ../images/md2arch-text-and-diagram.webp
draft: true
---

You move one service, and ten arrows are in the wrong place. So nobody updates the diagram, and after three months it shows a system that no longer exists.

An **architecture diagram as code** solves this. You write which part talks to which, and a tool draws the picture. The text stays in Git beside your code, so a changed diagram is a few changed lines in a pull request.

This guide draws a small AWS order system with [md2arch](https://md2arch.cybertechmind.com/), a free and open source tool that I build. You need no account.

![The text on the left, and on the right an AWS diagram with API Gateway, two Lambda functions, DynamoDB and SQS](../images/md2arch-text-and-diagram.webp "The 19 lines on the left make the diagram on the right")

## Draw your first AWS diagram

1. Open [the md2arch canvas](https://md2arch.cybertechmind.com/app) and choose **Blank canvas**.
2. Choose **Split** at the top, and **Code** above the left side.
3. Paste this text:

```text title="order-api.arch"
diagram architecture
title Order API
direction right

user "Customer" [icon: users]

group aws "AWS Cloud" [color: #f59e0b] {
  api "API Gateway" [icon: aws-api-gateway]
  create "Create order | Lambda" [icon: aws-lambda]
  orders "Orders | DynamoDB" [icon: aws-dynamodb]
  queue "Emails to send | SQS" [icon: aws-sqs]
  mail "Send email | Lambda" [icon: aws-lambda]
}

1. user -> api : POST /orders
2. api -> create
3. create -> orders : save the order
4. create -> queue : email job
5. queue -> mail : one job at a time
```

The diagram appears while you type. You did not place a single box.

## How the text works

| You write | You get |
| --- | --- |
| `api "API Gateway" [icon: aws-api-gateway]` | A box with a name and an icon |
| `"Orders \| DynamoDB"` | A second, smaller line under the name |
| `group aws "AWS Cloud" { ... }` | A frame around the boxes in it |
| `user -> api : POST /orders` | An arrow with a label |
| `3.` in front of an arrow | Step 3, with a number on the arrow |
| `direction down` | The diagram goes from top to bottom |

There are icons for AWS, Azure, Google Cloud and Kubernetes, and for tools such as PostgreSQL and Redis. Type `icon:` and the editor suggests names.

Do you want to move a box? Drag it. The text remembers where you put it.

## Show one step at a time

Ten arrows at once are hard to follow. Press **Present**, and go through the steps with the arrow keys.

![Step 4 is bright: the Lambda function puts an email job into the SQS queue. The other steps are dark](../images/md2arch-steps.webp "Step 4 of 5. The rest of the diagram steps back")

This is useful in a design review or for a new person in the team. You talk about one arrow, and everybody looks at the same one.

## Ask the diagram what breaks

Choose **What breaks** and switch off a box. I switched off the email queue, and the answer may surprise you:

![The queue is off. Create order, API Gateway and the customer have stopped](../images/md2arch-what-breaks.webp "Without the email queue, nobody can place an order")

**No customer can order, because an email cannot be sent.** In this design, `Create order` needs the queue. If SQS returns an error and the code does not handle it, the whole request fails.

You can fix this in two ways:

- Catch the error in the function, save the order anyway, and send the email later.
- Let the email job start from the saved order, for example with DynamoDB Streams.

In the diagram, a dashed arrow means that a part is optional:

```text title="One changed line"
4. create --> queue : email job
```

Switch off the queue again. Now `Create order` goes on working.

> [!NOTE] The answer follows from your arrows. It does not test your real system. It helps you to find the questions before you build.

## Draw it from code that you already have

Choose **From a repository** in the list of samples, and give it a public GitHub repository. md2arch can read:

- Terraform files, with VPCs, subnets and references
- Kubernetes manifests
- Docker Compose services and `package.json`
- Prisma files, as a data model
- GitHub Actions workflows

It reads at most 60 files. It does not work out Terraform variables, and it skips Helm templates. Use the result as a first version, and then correct it.

## Keep the diagram in Git

Save the diagram as a Markdown file in your repository, such as `docs/architecture/orders.md`. Sign in with GitHub, and **Commit** can also open a pull request for you. You can export PNG and SVG too.

Three habits keep the diagram true:

1. Put the file in the same repository as the code.
2. Change both in the same pull request.
3. Draw one flow in one diagram. Two small diagrams are better than one with forty boxes.

## Is md2arch the right tool for you?

- **Your diagram has to show on GitHub without a picture.** Use [Mermaid](https://mermaid.js.org/), because GitHub draws it directly in Markdown.
- **You want to write Python.** Look at [Diagrams](https://diagrams.mingrammer.com/).
- **Each box must be in an exact place.** A drawing tool is faster.
- **You want cloud icons, steps and a presentation from simple text.** That is what md2arch is for.

## Questions

::: details Is md2arch free?
Yes. It is open source with the MIT licence, and you can draw and export without an account.
:::

::: details Where does my diagram go?
It stays in your browser until you save it to your own GitHub repository.
:::

::: details Can an AI write the diagram?
Yes. Give [the language guide](https://md2arch.cybertechmind.com/llms-full.txt) to Claude, ChatGPT or another AI, and describe your system. Check each arrow, because an AI can add parts that you don't have.
:::

## Start with one flow

Take one request in your system and follow it from the user to the database. Write each step as one line.

- [Open md2arch](https://md2arch.cybertechmind.com/app)
- [See the code on GitHub](https://github.com/moovendhan-v/Md2Magic)
- Put text, diagrams and slides in one file: [the Md2Magic guide](/2026/12/md2magic-one-markdown-file.html)
- Try AWS on your own computer: [the AWS Emulator guide](/2026/11/aws-emulator-is-here-local-aws-with-no.html)
