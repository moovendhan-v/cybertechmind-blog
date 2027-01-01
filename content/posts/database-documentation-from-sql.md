---
title: Database Documentation from SQL, with an ER Diagram
labels: Backend, Developer Tools, PostgreSQL
description: Turn CREATE TABLE statements into an ER diagram and database docs. Write down why each table exists, mark private columns, and keep it all in Git.
image: ../images/md2db-er-diagram.webp
draft: true
---

A new developer asks: "Why does `bookings` have its own price, when `rooms` has one too?" The person who knows has left. Someone removes the "double" column, and now old bookings show the wrong price.

The SQL tells you **what** is in a table. Good database documentation also tells you **why**. In this guide, you turn plain SQL into an ER diagram and docs, and add the reasons.

I use [md2db](https://md2db.cybertechmind.com/), a free and open source tool that I build. You need no account.

![An ER diagram with four tables: guests, rooms, bookings and payments. Lines show one and many](../images/md2db-er-diagram.webp "Made from the SQL below")

## Make an ER diagram from SQL

1. Open [SQL to ER diagram](https://md2db.cybertechmind.com/sql-to-er-diagram).
2. Paste your `CREATE TABLE` statements. You can use this example.
3. Press **Draw the diagram**.

```sql title="booking.sql"
CREATE TABLE guests (
  id bigint PRIMARY KEY,
  email text NOT NULL UNIQUE,
  phone text
);

CREATE TABLE rooms (
  id bigint PRIMARY KEY,
  name text NOT NULL,
  price_cents integer NOT NULL
);

CREATE TABLE bookings (
  id bigint PRIMARY KEY,
  guest_id bigint NOT NULL REFERENCES guests (id),
  room_id bigint NOT NULL REFERENCES rooms (id),
  arrives_on date NOT NULL,
  leaves_on date NOT NULL,
  price_cents integer NOT NULL
);

CREATE TABLE payments (
  id bigint PRIMARY KEY,
  booking_id bigint NOT NULL REFERENCES bookings (id),
  amount_cents integer NOT NULL,
  paid_at timestamptz
);

COMMENT ON TABLE bookings IS 'One stay of one guest. The price is a copy, because room prices change later.';
COMMENT ON TABLE payments IS 'A booking can be paid in parts, so this is its own table.';
COMMENT ON COLUMN guests.email IS 'The booking is sent here. @personal';
COMMENT ON COLUMN guests.phone IS 'For the day of arrival. @personal';
```

Each `REFERENCES` becomes a line with **1** on one side and **many** on the other. If a line is missing, the foreign key is probably missing in the SQL too. That is worth checking in the real database.

Your SQL stays in your browser.

## Get the SQL of a database that you have

For PostgreSQL, export only the structure, without any rows:

```bash
pg_dump --schema-only --no-owner --no-privileges "$DATABASE_URL" > schema.sql
```

For MySQL:

```bash
mysqldump --no-data -u my_user -p my_database > schema.sql
```

> [!WARNING] Look through the file before you share it. Names of tables and comments can say more about your company than you want.

## Write down why a table exists

The most useful lines in the example are the comments:

```sql
COMMENT ON TABLE bookings IS 'One stay of one guest. The price is a copy, because room prices change later.';
```

This answers the question from the start. A good reason says what would go wrong without the table or the column.

| Not useful | Useful |
| --- | --- |
| Stores bookings | One stay of one guest. The price is a copy, because room prices change later |
| Payment table | A booking can be paid in parts, so this is its own table |
| Phone number | For the day of arrival |

Comments live in the database, so they go through migrations like everything else. md2db shows them beside the table, and marks tables that have no reason yet.

## Keep the docs in Git

Documentation that you update by hand gets old. This command writes one file from your database. Run it after each migration:

```bash
DATABASE_URL=postgres://... npx @cybertechmind/md2magic-db sync docs/database.dbml
```

It reads PostgreSQL, MySQL and MariaDB. It asks only for the structure, and never for your rows. For any other database, use the exported file:

```bash
npx @cybertechmind/md2magic-db sync docs/database.dbml --from schema.sql
```

The result is [DBML](https://dbml.dbdiagram.io/docs), a small language that is easy to read:

```text title="docs/database.dbml (a part of it)"
Table bookings {
  id bigint [pk]
  guest_id bigint [not null]
  room_id bigint [not null]
  price_cents integer [not null]

  Note: 'One stay of one guest. The price is a copy, because room prices change later.'
}

Ref: bookings.guest_id > guests.id
```

Commit this file. Each commit is now a version of your database, and a pull request shows a changed table in a few lines. Notes that people add to the file stay when you run the command again.

## Find tables that nobody explained

```bash
npx @cybertechmind/md2magic-db check docs/database.dbml
```

For our example, it says:

```text
docs/database.dbml: 4 tables, 2 say why they are there (50%).

No reason yet:
  guests
  rooms
```

Add `--min 80` in your CI, and the check fails when fewer than 80% of the tables have a reason. Start with a number that you reach today, and raise it later.

## Mark private data

The example has `@personal` in two comments:

```sql
COMMENT ON COLUMN guests.email IS 'The booking is sent here. @personal';
```

md2db then lists all private columns in one place. Use `@secret` for passwords and tokens. This helps when you write logs or exports, or when a customer asks which data you keep.

It is only a label. It does not protect the column. For that, you need access rules in the database and safe queries: see [how to prevent SQL injection in Node.js](/2025/02/preventing-sql-injection-in-nodejs-with.html).

## Questions

::: details Is md2db free?
Yes. It is open source with the MIT licence, and it needs no account.
:::

::: details Does my SQL leave my computer?
No. The website reads what you paste in your browser. The command runs on your computer.
:::

::: details Does it work with Prisma, Drizzle or TypeORM?
Yes. The command looks at the database and not at your code, so it does not matter which tool made the tables.
:::

## Start with your five most important tables

You don't have to explain 80 tables today. Take the five that new people ask about most, and write one sentence for each.

- [Turn your SQL into an ER diagram](https://md2db.cybertechmind.com/sql-to-er-diagram)
- [Read the documentation](https://md2db.cybertechmind.com/docs)
- [See the code on GitHub](https://github.com/moovendhan-v/Md2Magic)
- Next: [PostgreSQL transactions with BEGIN, COMMIT and ROLLBACK](/2025/03/postgress-transactions.html)
