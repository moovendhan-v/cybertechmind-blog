---
title: OpenAPI to API Docs, and Find Breaking Changes
labels: API Design, Backend, Developer Tools
description: Turn an OpenAPI file into clear API docs, start a mock server from it, and stop a breaking API change in the pull request. With tested examples.
image: ../images/md2api-endpoint.webp
draft: true
---

You add one required field to an API. All your tests are green. Then the mobile app stops working, because the version on people's phones does not send that field.

Your OpenAPI file already knows about this problem. You only have to ask it. This guide uses one small file for three things: docs that people can read, a mock server, and a check that stops a **breaking API change** before the merge.

I use [md2api](https://md2api.cybertechmind.com/), a free and open source tool that I build. You need no account.

![The page of one endpoint. On the left are the fields to send, and on the right a cURL command and an example answer](../images/md2api-endpoint.webp "One endpoint of the example, made from the file below")

## The example file

This API books a room. It has two endpoints:

```yaml title="openapi.yaml" preview
openapi: 3.1.0
info:
  title: Room booking API
  version: 1.0.0
servers:
  - url: https://api.example.com
paths:
  /bookings:
    post:
      summary: Book a room
      description: Holds the room for 15 minutes. The booking is final when it is paid.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NewBooking'
      responses:
        '201':
          description: The room is held for you.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Booking'
        '409':
          description: Someone else has booked the room for one of these nights.
  /bookings/{id}:
    get:
      summary: Get a booking
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
          example: bk_204
      responses:
        '200':
          description: The booking.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Booking'
        '404':
          description: There is no booking with this id.
components:
  schemas:
    NewBooking:
      type: object
      required: [room_id, arrives_on, leaves_on]
      properties:
        room_id: { type: string, example: room_12 }
        arrives_on: { type: string, format: date, example: '2027-03-01' }
        leaves_on: { type: string, format: date, example: '2027-03-04' }
    Booking:
      allOf:
        - $ref: '#/components/schemas/NewBooking'
        - type: object
          required: [id, status]
          properties:
            id: { type: string, example: bk_204 }
            status: { type: string, enum: [held, paid, cancelled] }
```

Many frameworks write this file for you. Look for an address such as `/openapi.json`, `/swagger.json` or `/v3/api-docs` on your server.

## Turn the OpenAPI file into docs

1. Open [md2api](https://md2api.cybertechmind.com/).
2. Press **Open a file**, or paste the address of a file in a public GitHub repository.

You get a page for each endpoint, with its fields, its answers and code in nine languages. A file from your computer is read in your browser and is not uploaded.

It reads OpenAPI 3.0, 3.1 and 3.2, and Swagger 2.0, in YAML or JSON.

The best part of the docs is still written by you. Compare these two:

| Only what | What and when |
| --- | --- |
| `POST /bookings` creates a booking | Holds the room for 15 minutes. The booking is final when it is paid |

The second one saves a question. Put it into `description`.

## Start a mock server

The frontend team does not have to wait for the backend. This command answers from the examples in your file:

```bash
npx @cybertechmind/md2magic-api mock openapi.yaml
```

Ask it for a booking:

```bash
curl http://localhost:4010/bookings/bk_204
```

```json title="Answer"
{
  "id": "bk_204",
  "status": "held",
  "room_id": "room_12",
  "arrives_on": "2027-03-01",
  "leaves_on": "2027-03-04"
}
```

It also refuses a request that does not fit the file. Here two fields are missing:

```bash
curl -X POST http://localhost:4010/bookings \
  -H 'content-type: application/json' \
  -d '{"room_id":"room_12"}'
```

```json title="Answer with status 400"
{
  "title": "This request does not fit the file.",
  "status": 400,
  "errors": [
    "arrives_on is missing",
    "leaves_on is missing"
  ],
  "from": "md2api mock"
}
```

So the frontend finds its mistakes before the real API exists. To test how the app handles an error, ask for one with the header `Prefer: code=404`.

## Find a breaking API change

Now we add a field for the number of guests, and we make it required:

```yaml title="The change"
NewBooking:
  type: object
  required: [room_id, arrives_on, leaves_on, guests]
  properties:
    guests: { type: integer, minimum: 1, example: 2 }
```

Compare it with the `main` branch:

```bash
npx @cybertechmind/md2magic-api changes main --fail
```

```text title="Result"
This can break programs that use the API:
POST /bookings
  - guests is new, and has to be sent. Requests without it are refused.
```

With `--fail`, the command ends with an error, so your CI stops the merge.

### What breaks a program, and what does not?

| Change | Can it break a program? |
| --- | --- |
| A new endpoint | No |
| A new field that may be left out | No |
| A new required field in the request | Yes |
| A field or an endpoint is gone | Yes |
| A field has another type | Yes |
| A limit is narrower, such as 100 instead of 500 characters | Yes |
| A field in the answer can be `null` now | Yes |

### A safer way to add the field

1. Add `guests` as an optional field. Use `1` when it is missing.
2. Update the apps, so that they send it.
3. Look in your logs for requests without it.
4. Make it required in a new version of the API, when no app needs the old way any more.

## Check every pull request

Save this file, and GitHub runs the check by itself:

```yaml title=".github/workflows/api.yml"
name: API
on: pull_request
permissions:
  contents: read
jobs:
  changes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npx -y @cybertechmind/md2magic-api check --strict
      - run: npx -y @cybertechmind/md2magic-api changes origin/${{ github.base_ref }} --fail
```

`fetch-depth: 0` is important. Without it, GitHub does not download the old version, and there is nothing to compare.

> [!NOTE] The check compares two files. If your code does something that is not in the file, no tool can see it here.

## Questions

::: details Is md2api free?
Yes. It is open source with the MIT licence, and it needs no account.
:::

::: details Can I try a real API from the docs?
Yes. **Try it** sends the request from your browser to your API. Your key stays in the tab. If you get no answer, your API may not allow requests from other websites (CORS). Then copy the cURL command.
:::

::: details Does it read Swagger 2.0?
Yes, in YAML or JSON.
:::

## Start with the check

Run `changes main` on the branch that you work on today. It takes one line, and nothing in your project changes.

- [Open md2api](https://md2api.cybertechmind.com/)
- [Read the documentation](https://md2api.cybertechmind.com/docs)
- [See the code on GitHub](https://github.com/moovendhan-v/Md2Magic)
- Next: [the HTTP QUERY method explained](/2026/07/http-query-method-explained-rfc-10008.html) and [cursor or offset pagination](/2026/05/cursor-based-vs-offset-based-pagination.html)
