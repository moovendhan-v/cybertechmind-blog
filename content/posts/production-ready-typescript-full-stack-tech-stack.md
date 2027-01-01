---
title: My Favourite Production-Ready TypeScript Full-Stack Stack: The Tools I Use to Build Scalable Applications
labels: AWS, GraphQL, NestJS, PostgreSQL, React, Redis, Software Architecture, System Design, TypeScript
url: /2026/11/production-ready-typescript-full-stack-tech-stack.html
imported: bd064f271f876d2d
---

## My Favourite Development Stack (and the Pain It Solves)

![](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjwBvrDL3AbiSsNUK3oaOMcFKikVAtaSvlP42UFmqpaA27dTwVcMhbYYvGnHV1cCPeY-CWQ8lHOeDQuk11WlM3piRuvzqbkxhn31wvTwfl1zvu1vi7QZBs52XM2DmWeVHDzroaTIKOfgN59Jl5Dvcun-VKgKt5rm-IClqJP9eWvExhdjJwb0clC4oxRzggs/s1600/My%20Favourite%20Development%20Stack%20Infographic.png)

## The problem: two apps that slowly stop agreeing

Most bugs I have chased in full-stack projects were not logic bugs. They were disagreements between the frontend and the backend.

- The backend renames a field and the frontend finds out in production.
- A phone-number regex lives in two files, and only one of them gets updated.
- The form says "Invalid input" while the API says "Phone number must be 10 digits".
- A new role needs a code change, a review and a deploy.
- It works on my machine, because my Postgres, Redis and Node versions differ from yours.

Each one is small. Together they are why a feature takes a week instead of a day.

![Why frontend and backend apps stop agreeing](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgVSL69j37Zt9RZ87Qu_aeanttC_wabh8WqAuagaYsWF2oo1aVj8WtUK5nbJLxYNcaUiTfgmUTvQ5abiZ7QtY-xmkTbZW_ICPcM7rs7IF_QHo1jaIwZvUX8IX1ZjfGU_03dUjTJ5mOF7zao84OmbD3BTcBIJT4YPAbgPtnVNVdpONmryketdIU8bTnnTV9S/s1600/frontend-backend-api-mismatch-problem-dark.png)

My favourite stack is built around one rule: **anything both sides must agree on is written once, in the backend, and delivered to the frontend as a versioned package.** Types, validation rules, regexes, error messages and access rules all travel that way. The rest of this post shows how each tool supports that rule.

![Production-ready TypeScript full-stack tech stack infographic](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjINKR5jZGJVTmrdozvhJ65faqPsGw551jSzX_jvTYJ4UZt_apNGjsEKFwniCGWK6Rw0cMXRlrQ4KzsfadBYdaTkdpB6FDw_8ey3E10gAq9rKVMHmkIkaCcuPs1UlSbkzpCxTTFrPT_2TvZgqvyb_jPyCGNixgdnBpI2rnNpB0X6mEzUbd4HjYnKGh5oIJy/s1600/typescript-full-stack-tech-stack-infographic-dark.png)

## The stack at a glance

Everything is TypeScript, so one language and one set of types run from the database to the button.

| Layer | What I use | The pain it removes |
| --- | --- | --- |
| Language | TypeScript everywhere | Types that stop at the network boundary |
| Contract | class-validator DTOs for requests and responses, shared rules, OpenAPI, GraphQL schema | Types, regexes and messages duplicated by hand |
| SDK | Orval and GraphQL Code Generator, published to GitHub Packages | Hand-written fetch calls and stale API types |
| Backend | NestJS | Every project inventing its own structure |
| API style | GraphQL for complex reads, REST for small commands | Over-fetching on dashboards, ceremony for simple actions |
| Live updates | WebSocket gateway on Socket.IO with a Redis adapter | Polling, and screens that go stale |
| AI access | MCP tools generated from the REST spec | A second API to build and secure for assistants |
| Authentication | Better Auth | Hand-rolled sessions, password resets and token rotation |
| Access control | CASL abilities, with roles stored in Postgres | A deploy for every new role, and checks scattered through the code |
| Data | Postgres with TypeORM migrations | Schema changes nobody can replay |
| Cache | Redis | Slow ability lookups and repeated queries |
| Frontend | React with Vite, or Next.js when pages need server rendering | Build and routing set up by hand |
| Server state | TanStack Query | Loading, caching and refetch logic written per page |
| Tables and forms | TanStack Table, TanStack Form | Re-implementing sorting, paging and field state |
| Client state | Zustand | Redux boilerplate for a sidebar toggle |
| UI | Tailwind with shadcn/ui | Fighting a component library's styles |
| Tests | Vitest, Supertest, Testing Library, Playwright | Contract breaks found by users instead of CI |
| Local dev | Docker Compose | "Works on my machine" |
| Repos and release | An orchestrator repo with submodules, GitHub Actions | Backend and frontend released out of step |
| Infra | Terraform with Terragrunt | Copy-pasted environments that drift |

![TypeScript stack with NestJS, React, Postgres and Redis](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiMOb69KTd__3YP-wM_HR5dfXa_dWZn3BOEVD6rHaDtD5iGFSaYjRQbnECWoySyc6MUkbddAhA-28kiNXD7nSJcCigbQpX7AS_jcNcjXPcuLERrVhLnr5nlF9gvi6XB1ztCkcCQPIYL9P0GJx_mGf-iUH8_0WNdn5rldjl0fVKfH0daS_bImqtShMtFnX0F/s1600/typescript-full-stack-stack-nestjs-react-postgres-redis-dark.png)

Versions I would start from in November 2026: [NestJS 12](https://infoq.com/news/2026/10/nestjs-12-observability), [TypeORM 1.x](https://typeorm.io/blog/typeorm-1-0), [TanStack Table 9](https://tanstack.com/blog/announcing-tanstack-table-v9), [Next.js 16.4](https://nextjs.org/blog) and [Terragrunt 1.x](https://www.gruntwork.io/blog/terragrunt-1-0-released), all on TypeScript 6. [TypeScript 7.0](https://infoq.com/news/2026/08/typescript-7-released/) is out, but it does not yet ship the compiler API that lint and framework tooling depend on.

## The core idea: the backend owns the contract

A rule is written once, in the backend. The limits, regexes and messages sit in a small `contracts` package that imports nothing from NestJS, so a browser can load it too. (`@acme` is a placeholder scope throughout.)

```typescript
// backend/packages/contracts/src/users/user.rules.ts
export const USER_RULES = {
  name: { minLength: 2, message: 'Name must be at least 2 characters' },
  email: { message: 'Enter a valid email address' },
  phone: { pattern: /^[6-9]\d{9}$/, message: 'Enter a 10-digit mobile number' },
  roleId: { message: 'Pick a role' },
} as const;
```

The DTO is plain NestJS: a class with class-validator decorators that read their limits and messages from those rules. The global `ValidationPipe` checks it on every request, for REST bodies and GraphQL inputs alike.

```typescript
// backend/src/modules/users/dto/create-user.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, IsUUID, Matches, MinLength } from 'class-validator';
import { USER_RULES } from '@acme/contracts';

export class CreateUserDto {
  @IsString()
  @MinLength(USER_RULES.name.minLength, { message: USER_RULES.name.message })
  name: string;

  @IsEmail({}, { message: USER_RULES.email.message })
  email: string;

  @ApiProperty({ pattern: USER_RULES.phone.pattern.source })
  @Matches(USER_RULES.phone.pattern, { message: USER_RULES.phone.message })
  phone: string;

  @IsUUID('4', { message: USER_RULES.roleId.message })
  roleId: string;
}
```

The Swagger plugin reads that class and writes its constraints into `openapi.json`. Orval turns the file into types, TanStack Query hooks and Zod schemas for the frontend. The rules object ships in the same package, so the frontend holds the exact regex and message the backend used.

Responses get DTO classes as well. The handler declares what it returns, the serializer drops every field the class does not expose, and the response shape lands in `openapi.json` next to the request shape.

```typescript
// backend/src/modules/users/dto/user-response.dto.ts
import { Expose, Type } from 'class-transformer';

export class UserResponseDto {
  @Expose() id: string;
  @Expose() name: string;
  @Expose() email: string;
  @Expose() phone: string;
  @Expose() @Type(() => RoleSummaryDto) role: RoleSummaryDto;
  @Expose() createdAt: Date;
}

// backend/src/modules/users/controllers/users.controller.ts
@Post()
@CheckAbility('create', 'User')
@SerializeOptions({ type: UserResponseDto, excludeExtraneousValues: true })
create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
  return this.users.create(dto);
}
```

Because both directions are typed, a format change cannot hide. Rename `phone` to `mobile` in the backend, publish the SDK and bump it in the frontend. The type check then lists every form, table column and test that still says `phone`. That list is the to-do list.

[embed: node/be7e660a-c489]

REST and GraphQL each get their own generator. The shared rules ride along untouched, which is how the frontend gets the exact regex and message.

Three details make this work in practice:

- **The spec files are committed.** CI regenerates `openapi.json` and `schema.graphql` and fails if they differ from the committed copies. Every API change is visible in the pull request.
- **Orval only reads OpenAPI.** It generates the REST client, the TanStack Query hooks and the Zod schemas. The GraphQL half needs GraphQL Code Generator, so the SDK build runs both.
- **The SDK is a build output, not a repo.** Backend CI builds and publishes it. Nobody edits it by hand, so it cannot drift.

So a regex defined in the backend is the same regex in the frontend. It is not a copy. It is the same exported object, at a version you can pin.

![Backend contract flowing through DTOs, OpenAPI, Orval and the SDK](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiv44kI1wJ_dDaUXXzjg5y3JCwykzPpOXKZk-G6Bk-1elRNv-O4vtOjZV91SAx2JRPoIga36-gH5nkyhVrCGbkagjhufhB8V_j9Yay1CaI5yyfCgpLm3TDOrCdezPqxqYHMkD7evzza8LgQpshdbCdjamZVHfhsP4h610JI19mRm6gDW4Px6qvDDG-WwMlf/s1600/backend-owns-api-contract-openapi-orval-sdk-dark.png)

## Backend: NestJS, Postgres, Redis and TypeORM

NestJS gives every feature the same shape: a module with a controller or resolver, a service and its entities. A new developer finds things on day one, and so does a coding agent.

[embed: node/374c31e4-a8ef]

Middleware, guards, interceptors and pipes each do one job, in that order. Validation lives in the pipe: the global `ValidationPipe` runs class-validator on the DTO, strips unknown fields and rejects bad input before a service runs.

- **Postgres** is the single source of truth. Relations, constraints and transactions do work that application code would otherwise get wrong.
- **TypeORM migrations** are the only way the schema changes. `synchronize` stays `false` in every environment, and each change is a reviewed migration file. CI runs all migrations on an empty database and fails if entities and migrations disagree.
- **Redis** holds what must be fast or shared: CASL rule sets, rate-limit counters and short-lived query results.
- **One error shape.** A global filter turns every failure into the same problem-details body (RFC 9457) with a list of field errors. The frontend maps it onto forms without per-endpoint code.

Migrations follow one rule: expand first, contract later. Add the new column, ship code that writes both, and remove the old column in a later release. That keeps a rollback possible.

TypeORM reached 1.0 in May 2026 after almost ten years at 0.x. That settled my old worry about betting on it.

## One backend, four doors: GraphQL, REST, WebSockets and MCP

I pick the door per use case with one rule: data with shape goes through GraphQL, live changes arrive over WebSockets, and everything else stays REST.

| Use case | Door | Why |
| --- | --- | --- |
| Dashboards, tables, nested detail pages | GraphQL query | The page asks for exactly the fields it shows, in one request |
| Writes that return a nested, updated object | GraphQL mutation | The response refreshes the page's cache in one step |
| Login, refresh, logout | REST | Cookies and redirects are simpler over plain HTTP |
| File upload and download | REST | Streams and presigned URLs fit HTTP better |
| Webhooks and health checks | REST | Other systems call them |
| Simple one-shot commands | REST | One endpoint, one DTO, nothing to design |
| Notifications, stock and status changes | WebSocket | The server pushes, so no page polls |
| Small lookups and drafts for an AI assistant | MCP tools over REST | Same guards and limits as a human user |

Every door calls the same services, validates with the same DTO classes and returns the same error shape. There is one set of business rules, with four doors into it.

![One backend with GraphQL, REST, WebSocket and MCP](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhnhJrYivvqPn8_cZCD0JsyEs6WjkIpyrSw7tRJfTCMEW9Yy0cpvm6x-jJanKBt5pCAPIuOFDFz5xGK-OzcBo3p_V6yGVWfNPzITyv3_sDpnoSP2O7gSV5OGytSEdS-iQuzKNPGLx8WbHchZmh1donlyineOQN6ehgLdiOGvPzDPBAFh1AL8o76mqBDUbyL/s1600/graphql-rest-websocket-mcp-backend-api-dark.png)

GraphQL needs three guards before production: a DataLoader on every relation to stop N+1 queries, a depth and complexity limit, and the same CASL ability guard that REST uses.

## WebSockets for live updates

Anything that changes while a user is looking at it arrives over a WebSocket, so no page polls.

- **One gateway.** A `realtime` module holds a NestJS gateway on Socket.IO. The handshake resolves the same Better Auth session cookie as REST, and the user's CASL ability decides which rooms a socket may join.
- **Feature modules stay unaware of sockets.** `ProductsService` emits a domain event after a write. The realtime module listens and forwards it to the right room.
- **Typed events.** Event names and payloads live in the contracts package, so the SDK gives the frontend the same types the backend emits.
- **More than one instance.** A Redis adapter fans events out, so every API container reaches every connected browser.

```typescript
// backend/packages/contracts/src/realtime/events.ts
export interface ServerEvents {
  'product.updated': { id: string };
  'user.created': { id: string };
  'notification.created': { id: string; title: string };
}
```

The frontend opens one connection for the whole app. An event does not carry the data. It tells TanStack Query which cache entry is stale, and the query refetches through the normal API.

```typescript
// frontend/src/modules/products/hooks/use-product-live-updates.ts
useServerEvent('product.updated', ({ id }) => {
  queryClient.invalidateQueries({ queryKey: productKeys.detail(id) });
  queryClient.invalidateQueries({ queryKey: productKeys.lists() });
});
```

Guards, pipes, interceptors and exception filters run for gateway messages too. Middleware does not, which is why the session is checked in the handshake.

## MCP for small features

A few small operations are also exposed as MCP (Model Context Protocol) tools, so an AI assistant can use the product on a user's behalf. Good candidates are lookups and drafts: find a product by SKU, list low-stock products, create a draft product.

- **Generated from the same spec.** Orval can build an MCP server from an OpenAPI file with `client: 'mcp'`. The tools are the REST endpoints that already exist, so there is no second API to write.
- **An allow-list, not the whole API.** The MCP build reads a trimmed copy of `openapi.json` that keeps only the operations tagged `mcp`.
- **No new permissions.** MCP clients sign the user in through Better Auth's MCP plugin and receive an access token for that user. Each tool call is an ordinary REST call under that identity, so the same CASL rules, validation and rate limits apply.
- **Small on purpose.** Tools read, or create drafts that a person confirms. Deletes and bulk changes stay out.
- **Audited.** Every call is logged with the user, the tool and its arguments.

The generated server runs as its own small container next to the API. It is optional in local development and can be left out of a deployment without touching anything else.

## Frontend: TanStack, Zustand, Tailwind and shadcn/ui

The frontend rule is that each kind of state lives in exactly one place.

| State | Lives in | Example |
| --- | --- | --- |
| Server data | TanStack Query cache | Users list, current user, permissions |
| URL state | Router search params | Page, sort and filters of a table |
| Form state | TanStack Form | Field values, touched flags, errors |
| UI state | Zustand | Sidebar open, theme, a wizard draft |

Most state-management pain comes from copying server data into a client store. TanStack Query removes that copy, so the Zustand stores stay tiny.

Tailwind with shadcn/ui solves a different pain. The components are copied into `components/ui` and owned by the project. A design change is an edit to your own file, not a fight with a library's overrides.

React or Next.js is decided by one question: do pages need server rendering for SEO or first-load speed? If yes, I use Next.js. If the app sits behind a login, React with Vite and TanStack Router is simpler to run. Either way NestJS stays the only backend, and Next.js only renders pages.

## Forms and tables that follow the backend

Forms take their rules from the SDK, so the browser shows the same message the API would return.

```tsx
// frontend/src/modules/users/components/user-form.tsx
import { useForm } from '@tanstack/react-form';
import { USER_RULES, createUserBody, useCreateUser, zodForm } from '@acme/sdk';

const createUser = useCreateUser();

const form = useForm({
  defaultValues: { name: '', email: '', phone: '', roleId: '' },
  validators: { onChange: zodForm(createUserBody, USER_RULES) },
  onSubmit: async ({ value }) => {
    try {
      await createUser.mutateAsync({ data: value });
    } catch (error) {
      applyServerErrors(form, error); // field errors from the problem-details body
    }
  },
});
```

`zodForm` is a small helper in the SDK. It runs the Zod schema that Orval generated, re-checks every field that has a shared `pattern`, and returns the shared message for each field that fails.

Two kinds of error reach the form:

- Rules the browser can check, such as format, length and regex, run instantly from the generated schema and the shared rules.
- Rules only the server can check, such as "email already taken", come back in the error body. `applyServerErrors` puts each one on its field.

Tables follow the same idea. One generic `DataTable` wraps TanStack Table and the shadcn table parts. Each feature supplies a GraphQL query and column definitions typed against the generated row type.

- Rename or remove a field in the backend and the column fails to compile.
- Sortable and filterable fields are enums in the GraphQL schema, so a table cannot offer a sort the API does not support.
- Every list uses one paging contract: `page`, `pageSize`, `sort` and `filters` go in, `items` and `total` come out. A new table is mostly column definitions.

The frontend writes its own GraphQL queries against the schema shipped in the SDK. That keeps the main benefit of GraphQL: each screen asks for exactly its fields.

## Authentication: Better Auth

Authentication is the one part I do not write myself. Better Auth handles sign-up, sign-in, sessions, password reset and email verification, with social login and two-factor as plugins. It keeps everything in the same Postgres database.

```typescript
// backend/src/modules/auth/auth.ts
import { betterAuth } from 'better-auth';
import { Pool } from 'pg';

export const auth = betterAuth({
  database: new Pool({ connectionString: process.env.DATABASE_URL }),
  emailAndPassword: { enabled: true },
  trustedOrigins: [process.env.WEB_ORIGIN!],
});

// backend/src/app.module.ts
@Module({
  imports: [AuthModule.forRoot({ auth }), AccessModule, UsersModule, ProductsModule],
})
export class AppModule {}
```

- **One global guard.** The NestJS integration registers an `AuthGuard` for the whole app. Every route needs a session unless it is marked `@AllowAnonymous()`, and handlers read the user with `@Session()`.
- **Sessions in a cookie.** The browser holds an httpOnly session cookie. There are no tokens in local storage and no refresh logic in the frontend.
- **The same session at every door.** REST and GraphQL pass through the guard. The WebSocket handshake resolves the same cookie. MCP clients sign in through Better Auth's MCP plugin, which makes the backend an OAuth server for them.
- **Tables through migrations.** Better Auth needs `user`, `session`, `account` and `verification`. Its CLI generates the SQL, and that SQL is committed as a TypeORM migration, so migrations remain the only way the schema changes.
- **A typed client.** The frontend's auth module wraps Better Auth's React client for sign-in, sign-up, sign-out and the current session.

The users module maps a TypeORM entity onto Better Auth's `user` table for reads and profile fields. Creating a user always goes through Better Auth's API, so passwords and verification stay in one place.

Two setup details are easy to miss. The NestJS integration is community maintained, although Better Auth documents it. And `main.ts` must create the app with `bodyParser: false`, so Better Auth can read the raw request body.

## Access control: CASL, with roles as data

Better Auth says who the user is. CASL decides what that user may do, on the backend and in the browser, from one list of rules.

![Better Auth and CASL for authentication and access control](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj9vDfc9dcJwVMws2ndavJtYnF5D46Ra6RlS0bgXEoTdtE2TfipnL4qmqRMrMtZGZCTr5RHqbgOXHUPZHpfErAN1cd1HRHx24ta6jVLGlxeyp5E-zOuOIZKA0Y6-LHsNl_OZoBBixr8A4vFVRyYilgWAFNyMlzdCNxknUvWnODKboeoW7tNegXH3_QH9xbL/s1600/better-auth-casl-authentication-access-control-dark.png)

- An **action** and a **subject** are code: `read`, `create`, `update`, `delete` and `manage`, on `User`, `Product` or `Role`. Both lists live in the contracts package.
- A **rule** is data: an action, a subject and optional conditions, stored in Postgres against a role.
- A **role** is a row. An admin creates "Catalogue Manager" on a settings screen and ticks its rules. No deploy is needed.

```typescript
// backend/packages/contracts/src/access/ability.ts
import type { MongoAbility } from '@casl/ability';

export const ACTIONS = ['manage', 'create', 'read', 'update', 'delete'] as const;
export const SUBJECTS = ['User', 'Product', 'Role', 'all'] as const;

export type Action = (typeof ACTIONS)[number];
export type Subject = (typeof SUBJECTS)[number];
export type AppAbility = MongoAbility<[Action, Subject]>;

// one stored rule of the "Catalogue Manager" role:
// { action: 'update', subject: 'Product', conditions: { ownerId: '${user.id}' } }
```

Three tables hold the rest: `roles`, `role_rules` and `user_roles`. A request is checked like this:

1. Better Auth's guard resolves the session and puts the user on the request.
2. The ability factory loads the rules for the user's roles from Redis, falling back to Postgres. It fills in placeholders such as `${user.id}` and builds a CASL ability.
3. Each handler declares what it needs, for example `@CheckAbility('update', 'Product')`. One global guard covers HTTP and GraphQL, and a handler with no declaration is denied.
4. Where a rule has conditions, the service checks the loaded record against the ability, and list queries add the same conditions to their `where` clause.
5. Changing a role bumps a version key in Redis, so every cached rule set expires at once.

Conditions are what plain role checks cannot do. "May update products" becomes "may update products they own" by editing a rule, with no new code.

The frontend builds the same ability. A small REST endpoint, `GET /access/rules`, returns the signed-in user's rules, and `@casl/react` renders from them:

```tsx
// frontend/src/modules/products/components/product-actions.tsx
import { subject } from '@casl/ability';
import { Can } from '@casl/react';

<Can I="update" this={subject('Product', product)}>
  <Button onClick={onEdit}>Edit</Button>
</Can>
```

The route guard and the sidebar read the same ability. The frontend check only hides what the user cannot do. The backend guard is the real control.

```
backend/src/modules/access/
├── access.module.ts
├── ability.factory.ts                # stored rules -> CASL ability, placeholders filled
├── entities/
│   ├── role.entity.ts
│   ├── role-rule.entity.ts
│   └── user-role.entity.ts
├── decorators/
│   └── check-ability.decorator.ts
├── guards/
│   └── abilities.guard.ts            # HTTP and GraphQL, deny by default
├── services/
│   ├── rules.service.ts              # load and cache a user's rules
│   └── roles.service.ts              # role CRUD, assignment, cache invalidation
├── controllers/access.controller.ts  # GET /access/rules for the signed-in user
├── resolvers/roles.resolver.ts       # admin API for roles
├── dto/                              # create-role.dto.ts, set-role-rules.dto.ts, role-response.dto.ts
└── tests/                            # allow, deny, conditions, invalidation, undeclared-route check

frontend/src/modules/access/
├── index.ts                          # exports AbilityGate, RequireAbility, useAppAbility
├── components/
│   ├── ability-gate.tsx              # AbilityProvider fed by GET /access/rules
│   └── require-ability.tsx           # route-level guard
├── hooks/
│   └── use-app-ability.ts            # typed useAbility
└── tests/
```

## Repos: one orchestrator, three submodules

Backend, frontend and infra are separate repos with their own CI. A fourth repo, the orchestrator, pins one commit of each as a Git submodule.

[embed: node/fb1fffcb-aee8]

A commit in the orchestrator fixes which backend, frontend and infra belong together. Tagging that commit builds both images with one version, and the deploy workflow hands that version to Terragrunt.

The orchestrator answers one question: which backend works with which frontend? Each commit in it is a tested pair. It owns four things:

- the Docker Compose files for local development
- the end-to-end tests that run both apps together
- the release workflow that builds and tags both images
- the deploy workflow that hands a version to Terragrunt

Nobody moves a submodule pointer by hand. A merge to `main` in any repo sends a `repository_dispatch` event to the orchestrator. A workflow there opens a pull request that bumps the pointer and runs the end-to-end suite.

The SDK is a package, not a submodule. It is built in the backend repo and reaches the frontend through GitHub Packages as `@acme/sdk`, at a semver version the frontend pins.

![Orchestrator repo with Git submodules and one release tag](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhIyyW9J1GgInvbDMM63Q3y1tS7E4-qmF1l8GhGuepHBXMkQteEVWrwPHv0SEkiOeMGpLJHJl4u5xPc_xhNLizEzVKIJMifJ5kMwmsAqPOpHwweq3DcTPZPrRkCjtSw2Rvvx6jSyNO97tqFEOrxiY1Q0H7BOaOlOTZSYzdlYZ4_pa1sslbBAa2jvXVS93NU/s1600/orchestrator-repo-git-submodules-docker-terragrunt-release-dark.png)

## A sample repo: users and products

The sample uses two features, users and products, across four repos: `acme-platform`, `acme-backend`, `acme-frontend` and `acme-infra`. Both apps are built from modules, and a module owns everything it needs inside its own folder. The access folders are shown above, and the infra layout is in the infrastructure section.

The orchestrator holds no application code:

```
acme-platform/
├── .github/workflows/
│   ├── bump-submodule.yml        # repository_dispatch -> pointer-bump pull request
│   ├── ci.yml                    # compose up both apps, run end-to-end tests
│   ├── release.yml               # tag vX.Y.Z -> build and push api and web images
│   └── deploy.yml                # version + environment -> migrations, rollout
├── backend/                      # submodule -> acme-backend
├── frontend/                     # submodule -> acme-frontend
├── infra/                        # submodule -> acme-infra
├── e2e/                          # Playwright, runs against both apps
│   ├── playwright.config.ts
│   ├── fixtures/
│   │   ├── auth.setup.ts         # signs in each role once, saves its session state
│   │   └── roles.ts              # adminPage, managerPage and viewerPage fixtures
│   ├── pages/                    # page objects: sign-in, users, products, roles
│   └── specs/
│       ├── auth.spec.ts
│       ├── users.spec.ts
│       ├── products.spec.ts
│       ├── access.spec.ts
│       └── realtime.spec.ts
├── scripts/                      # bootstrap.sh, sdk-link.sh, release-notes.sh
├── compose.yaml                  # postgres, redis, migrate, api, web, mcp
├── compose.dev.yaml              # bind mounts, watch, debug ports
├── compose.ci.yaml               # built images, test runner
├── .env.example
├── .gitmodules
├── Makefile                      # up, down, migrate, seed, sdk, test, e2e
└── README.md
```

The submodule URLs are relative, so they resolve against wherever the orchestrator itself was cloned from. The same file works over SSH and HTTPS.

```ini
# acme-platform/.gitmodules
[submodule "backend"]
  path = backend
  url = ../acme-backend.git
[submodule "frontend"]
  path = frontend
  url = ../acme-frontend.git
[submodule "infra"]
  path = infra
  url = ../acme-infra.git
```

The backend follows NestJS conventions. `common/` has one folder per stop in the request flow, and each feature module keeps its controllers, resolvers, DTOs, entities and tests together:

```
acme-backend/
├── packages/
│   ├── contracts/                    # plain TypeScript, no NestJS imports
│   │   └── src/
│   │       ├── common/               # pagination.ts, problem.ts
│   │       ├── users/                # user.rules.ts, user.enums.ts
│   │       ├── products/             # product.rules.ts, product.enums.ts
│   │       ├── access/               # ability.ts: actions, subjects, AppAbility
│   │       ├── realtime/             # events.ts
│   │       └── index.ts
│   ├── sdk/                          # published as @acme/sdk
│   │   ├── orval.config.ts           # openapi.json -> client, hooks, Zod schemas, MSW handlers
│   │   ├── codegen.ts                # schema.graphql -> typed schema
│   │   └── src/
│   │       ├── generated/            # git-ignored output
│   │       ├── http.ts               # fetch wrapper: base URL, session cookie, typed errors
│   │       ├── form.ts               # zodForm(): generated schema + shared rules
│   │       ├── socket.ts             # typed Socket.IO client
│   │       └── index.ts              # re-exports contracts and generated code
│   └── mcp/                          # MCP server generated from operations tagged "mcp"
├── src/
│   ├── main.ts                       # bodyParser off, global pipe, filter, serializer, Swagger, socket adapter
│   ├── app.module.ts                 # imports every feature module
│   ├── config/                       # env validation, typed config
│   ├── common/
│   │   ├── middleware/               # request-id.middleware.ts
│   │   ├── guards/                   # rate-limit setup (auth and access guards live in their modules)
│   │   ├── interceptors/             # logging.interceptor.ts, timeout.interceptor.ts
│   │   ├── pipes/                    # validation.pipe.ts (class-validator options)
│   │   ├── filters/                  # problem-details.filter.ts
│   │   ├── decorators/               # current-user.decorator.ts
│   │   └── dto/                      # page-query.dto.ts, page-response.dto.ts
│   ├── database/
│   │   ├── data-source.ts            # one DataSource for the app and the CLI
│   │   ├── migrations/               # includes the Better Auth tables
│   │   └── seeds/                    # admin user, default roles and their rules
│   ├── graphql/                      # scalars, complexity limits, loader setup
│   └── modules/
│       ├── auth/
│       │   ├── auth.ts               # the Better Auth instance and its plugins
│       │   ├── auth.module.ts
│       │   └── hooks/                # after sign-up: default role, welcome email
│       ├── access/                   # CASL, shown in the access section
│       ├── health/
│       ├── realtime/
│       │   ├── realtime.module.ts
│       │   ├── realtime.gateway.ts   # Socket.IO gateway, session handshake, rooms
│       │   ├── realtime.listener.ts  # domain events -> rooms
│       │   ├── redis-io.adapter.ts
│       │   └── tests/
│       ├── users/
│       │   ├── users.module.ts
│       │   ├── controllers/users.controller.ts      # REST
│       │   ├── resolvers/users.resolver.ts          # GraphQL
│       │   ├── services/users.service.ts
│       │   ├── dto/                  # create-user.dto.ts, update-user.dto.ts, user-response.dto.ts, users-page.args.ts
│       │   ├── entities/user.entity.ts              # maps Better Auth's user table
│       │   ├── models/user.model.ts                 # GraphQL object type
│       │   ├── loaders/users.loader.ts              # DataLoader
│       │   ├── events/user.events.ts                # emitted after writes
│       │   ├── constants/users.constants.ts
│       │   └── tests/                # users.service.spec.ts, users.e2e-spec.ts
│       └── products/
│           ├── products.module.ts
│           ├── controllers/products.controller.ts   # REST
│           ├── resolvers/products.resolver.ts       # GraphQL
│           ├── services/products.service.ts
│           ├── dto/                  # create-product.dto.ts, update-product.dto.ts, product-response.dto.ts, products-page.args.ts
│           ├── entities/product.entity.ts           # TypeORM
│           ├── models/product.model.ts              # GraphQL object type
│           ├── loaders/products.loader.ts           # DataLoader
│           ├── events/product.events.ts             # emitted after writes
│           ├── constants/products.constants.ts
│           └── tests/                # products.service.spec.ts, products.e2e-spec.ts
├── test/                             # shared test kit
│   ├── setup.ts                      # starts Postgres and Redis, runs migrations
│   ├── factories/                    # user.factory.ts, product.factory.ts, role.factory.ts
│   └── helpers/                      # create-app.ts, sign-in-as.ts
├── scripts/                          # emit-openapi.ts, emit-graphql-schema.ts
├── openapi.json                      # committed
├── schema.graphql                    # committed
├── Dockerfile                        # dev and prod targets
└── pnpm-workspace.yaml
```

A module exports only its service. Another module that needs products imports `ProductsModule` and injects `ProductsService`. It never reaches into the entity or the repository.

The frontend copies that idea. Each module owns its pages, components, hooks, API calls, constants and types, and exposes one public file:

```
acme-frontend/
├── src/
│   ├── main.tsx
│   ├── app/                          # the shell: composes modules, owns no feature code
│   │   ├── modules.ts                # the list of modules, like imports: [] in NestJS
│   │   ├── router.tsx                # builds routes from every module
│   │   ├── providers.tsx             # QueryClient, SDK config, session, ability, socket, theme
│   │   └── layout/                   # sidebar and header, built from module nav items
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── index.ts
│   │   │   ├── auth.module.ts
│   │   │   ├── auth-client.ts        # Better Auth React client
│   │   │   ├── pages/                # sign-in.page.tsx, sign-up.page.tsx, reset-password.page.tsx
│   │   │   ├── components/           # sign-in-form.tsx, user-menu.tsx
│   │   │   ├── hooks/                # use-current-user.ts
│   │   │   └── tests/
│   │   ├── access/                   # CASL, shown in the access section
│   │   ├── users/
│   │   │   ├── index.ts              # public API: the only file other modules import
│   │   │   ├── users.module.ts       # routes, nav items, required abilities
│   │   │   ├── pages/                # users-list.page.tsx, user-detail.page.tsx, user-create.page.tsx
│   │   │   ├── components/           # users-table.tsx, user-form.tsx, user-role-badge.tsx
│   │   │   ├── api/                  # users.queries.ts (GraphQL), users.keys.ts
│   │   │   ├── hooks/                # use-users-table.ts, use-user-live-updates.ts
│   │   │   ├── constants/            # users.columns.tsx, users.constants.ts
│   │   │   ├── types/                # user.types.ts
│   │   │   ├── utils/
│   │   │   └── tests/                # user-form.test.tsx, users-table.test.tsx
│   │   └── products/
│   │       ├── index.ts              # public API: the only file other modules import
│   │       ├── products.module.ts    # routes, nav items, required abilities
│   │       ├── pages/                # products-list.page.tsx, product-detail.page.tsx, product-create.page.tsx
│   │       ├── components/           # products-table.tsx, product-form.tsx, product-actions.tsx, product-status-badge.tsx
│   │       ├── api/                  # products.queries.ts (GraphQL), products.keys.ts
│   │       ├── hooks/                # use-products-table.ts, use-product-live-updates.ts
│   │       ├── constants/            # products.columns.tsx, products.constants.ts
│   │       ├── types/                # product.types.ts
│   │       ├── utils/
│   │       └── tests/                # product-form.test.tsx, products-table.test.tsx
│   └── shared/                       # used by every module, imports no module
│       ├── components/
│       │   ├── ui/                   # shadcn/ui components, owned by the project
│       │   ├── data-table/           # generic table: paging, sort, filters
│       │   └── form/                 # field wrappers, applyServerErrors
│       ├── lib/                      # sdk.ts, query-client.ts, graphql.ts, socket.ts, module.ts
│       ├── stores/                   # Zustand: UI state only
│       ├── testing/                  # render-with-providers.tsx, msw-server.ts, ability-for.ts
│       └── styles/globals.css        # Tailwind theme
├── codegen.ts                        # reads schema.graphql from the SDK package
├── components.json                   # shadcn/ui config
├── .npmrc                            # @acme scope -> GitHub Packages
└── Dockerfile                        # dev and prod targets
```

A module describes itself in one file, and the shell builds the router and the sidebar from the list:

```typescript
// frontend/src/modules/products/products.module.ts
import { defineModule } from '@/shared/lib/module';

export const productsModule = defineModule({
  name: 'products',
  routes: [
    { path: '/products', page: () => import('./pages/products-list.page'), can: ['read', 'Product'] },
    { path: '/products/new', page: () => import('./pages/product-create.page'), can: ['create', 'Product'] },
    { path: '/products/$id', page: () => import('./pages/product-detail.page'), can: ['read', 'Product'] },
  ],
  nav: [{ label: 'Products', to: '/products', can: ['read', 'Product'] }],
});

// frontend/src/app/modules.ts
export const modules = [authModule, accessModule, usersModule, productsModule];
```

Three import rules keep the modules independent, and a lint rule enforces them:

- A module imports from `shared/` and from another module's `index.ts`, never from its inner folders.
- `shared/` never imports a module.
- Only `app/` knows the list of modules.

Adding a feature is a new folder and one line in `modules.ts`. Removing one is the reverse. With Next.js, the route files under `app/` stay thin and re-export the module's pages.

## Local development with Docker Compose

A new developer runs three commands and has the whole system.

```bash
git clone --recurse-submodules git@github.com:acme/platform.git
cd platform && cp .env.example .env
make up
```

`make up` runs `docker compose up --watch`. It starts Postgres, Redis, a one-shot migration job, the API in watch mode and the web app with hot reload. The API waits for the migration job, and the migration job waits for a healthy database.

```yaml
# platform/compose.yaml (trimmed)
services:
  postgres:
    image: postgres:18
    env_file: .env
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s

  redis:
    image: redis:8
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s

  migrate:
    build: { context: ./backend, target: dev }
    command: pnpm migration:run
    env_file: .env
    depends_on:
      postgres: { condition: service_healthy }

  api:
    build: { context: ./backend, target: dev }
    command: pnpm start:dev
    env_file: .env
    ports: ["3000:3000"]
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }
    develop:
      watch:
        - { action: sync, path: ./backend/src, target: /app/src }

  web:
    build: { context: ./frontend, target: dev }
    command: pnpm dev
    env_file: .env
    ports: ["5173:5173"]
    depends_on: [api]
    develop:
      watch:
        - { action: sync, path: ./frontend/src, target: /app/src }
```

The Dockerfiles are multi-stage, with a `dev` target for Compose and a `prod` target for releases. Local and production share one base image and one Node version.

A contract change can be tried before anything is published. `make sdk` regenerates the SDK from the local backend and links it into the frontend. CI never does this: it only installs published versions.

## Tests are written with the feature

A feature is not finished until its tests are. Each layer proves one thing, and the slow layers stay small.

| Layer | Tools | What it proves | Where it lives |
| --- | --- | --- | --- |
| Unit | Vitest | Service rules, the ability factory, DTO validation | `backend/src/modules/*/tests/*.spec.ts` |
| API | Vitest and Supertest against real Postgres and Redis | Each endpoint through guards, pipes, serializer and error filter | `backend/src/modules/*/tests/*.e2e-spec.ts` |
| Contract | Spec diff in CI | No breaking change to `openapi.json` or `schema.graphql` goes unnoticed | Backend CI |
| Component | Vitest, Testing Library, MSW handlers generated by Orval | Forms show the shared messages, tables render, hidden actions stay hidden | `frontend/src/modules/*/tests/` |
| End to end | Playwright | Whole flows through both apps at the pinned commits | `e2e/` in the orchestrator |

These are the cases the sample ships with:

| Area | Test cases | Layer |
| --- | --- | --- |
| Auth | Sign-in sets a session cookie. A wrong password is rejected. A request without a session gets 401 | API |
| Users | A valid user is created. A bad phone returns the shared message. A duplicate email returns a field error. A role without `create User` gets 403 | API |
| Products | A bad SKU returns the shared message. An update emits `product.updated`. An owner-only rule blocks another user's product | API |
| Access | A new role works without a restart. A removed rule stops working after the cache version bump. A handler with no `@CheckAbility` fails the suite | API |
| Realtime | A socket without a session is rejected. A product update reaches a subscribed client | API |
| Forms and tables | A bad phone shows the shared message. A server field error lands on its field. A viewer sees no edit action | Component |
| Across both apps | Sign in. Create a user. Create a product. A viewer has no write buttons. A change in one browser appears in another. A role change applies on the next request | End to end |

The same rule is asserted at three levels, each time against the shared constant and never against a copied string.

```typescript
// backend/src/modules/users/tests/users.e2e-spec.ts
it('rejects a bad phone with the shared message', async () => {
  const res = await request(app.getHttpServer())
    .post('/users')
    .set('Cookie', await signInAs('admin'))
    .send({ ...validUser, phone: '12345' })
    .expect(400);

  expect(res.body.errors).toContainEqual(
    expect.objectContaining({ path: 'phone', message: USER_RULES.phone.message }),
  );
});

it('denies a role that cannot create users', async () => {
  await request(app.getHttpServer())
    .post('/users')
    .set('Cookie', await signInAs('viewer'))
    .send(validUser)
    .expect(403);
});
```

```tsx
// frontend/src/modules/users/tests/user-form.test.tsx
it('shows the shared message for a bad phone', async () => {
  renderWithProviders(<UserForm />, { ability: abilityFor('admin') });

  await userEvent.type(screen.getByLabelText('Phone'), '12345');

  expect(await screen.findByText(USER_RULES.phone.message)).toBeVisible();
});
```

```typescript
// e2e/specs/products.spec.ts
test('a product created by an admin appears live for a viewer', async ({ adminPage, viewerPage }) => {
  await viewerPage.goto('/products');
  await expect(viewerPage.getByRole('button', { name: 'New product' })).toBeHidden();

  await adminPage.goto('/products/new');
  await adminPage.getByLabel('Name').fill('Desk lamp');
  await adminPage.getByLabel('SKU').fill('LAMP-001');
  await adminPage.getByLabel('Price').fill('1499');
  await adminPage.getByRole('button', { name: 'Create product' }).click();

  await expect(viewerPage.getByRole('row', { name: /Desk lamp/ })).toBeVisible();
});
```

Three choices keep the Playwright suite fast and trustworthy:

- `auth.setup.ts` signs in each seeded role once through the real sign-in page and saves its session state. Specs start already signed in as `adminPage`, `managerPage` or `viewerPage`.
- The suite runs against Docker Compose, the same way on a laptop with `make e2e` and in the orchestrator's CI on every pointer-bump pull request.
- Each run starts from a seeded database. Traces, screenshots and video are kept for failed tests only.

## CI/CD and one release for both apps

Each repo checks itself. The orchestrator checks them together and is the only place a release is cut.

| Repo | Trigger | What runs |
| --- | --- | --- |
| Backend | Pull request | Lint, type check, unit and e2e tests, migrations on an empty database, spec files up to date, breaking-change check on `openapi.json` and `schema.graphql` |
| Backend | Merge to `main` | Build and publish `@acme/sdk` to GitHub Packages, notify the orchestrator |
| Frontend | Pull request | Install the SDK, GraphQL codegen, type check, lint, unit tests, build |
| Frontend | New SDK version | A bot opens the bump pull request, and the type check shows what broke |
| Infra | Pull request | `terragrunt run --all plan`, posted as a comment |
| Orchestrator | Pointer-bump pull request | Compose up both apps at the pinned commits, run Playwright end to end |
| Orchestrator | Tag `v1.8.0` | Build the `api` and `web` images, tag both `1.8.0`, push, create the GitHub Release |
| Orchestrator | Deploy, per environment | Run migrations, roll out the API, roll out the web app, smoke test |

A release is one tag on the orchestrator. It produces two images with the same version and one GitHub Release. The release notes list both changelogs, the pinned commits, the SDK version and the migrations included. Rolling back means deploying the previous tag, and both apps go back together.

Three settings save pain later:

- Private submodules and packages need a GitHub App token or a fine-grained personal access token. The default `GITHUB_TOKEN` only reaches its own repo.
- GitHub Actions signs in to the cloud with OIDC, so no long-lived keys sit in secrets.
- Production deploys go through a GitHub environment with required reviewers.

## Infrastructure: Terraform and Terragrunt

Terraform modules describe what a piece of infrastructure is. Terragrunt describes where it is deployed and with which values. Keeping those apart is what stops dev, UAT and prod from drifting.

```
infra/
├── modules/                      # plain Terraform, no environment values
│   ├── network/
│   ├── postgres/
│   ├── redis/
│   ├── api-service/
│   └── web-service/
├── units/                        # one terragrunt.hcl per module: inputs, dependencies
├── stacks/
│   └── app/
│       └── terragrunt.stack.hcl  # one app = network + postgres + redis + api + web
└── live/
    ├── root.hcl                  # remote state, provider, shared tags
    ├── dev/
    │   ├── env.hcl               # sizes, domain, replica counts
    │   └── terragrunt.stack.hcl  # the app stack with dev values
    ├── uat/
    └── prod/
```

Terragrunt reached 1.0 in March 2026, and Stacks are part of it. A stack defines one whole app once, and each environment stamps it out with its own values. A fourth environment is a new folder with one values file.

On AWS the stack is a VPC, RDS for Postgres, ElastiCache for Redis, and ECS Fargate services for the API and web containers behind a load balancer. The same layout fits another cloud by swapping modules.

Two rules keep it safe. Each unit has its own remote state, so a mistake in `web-service` cannot touch the database. And the image tag is the only input a release changes: `deploy.yml` passes `image_tag=1.8.0`, and everything else goes through a reviewed pull request.

## What this setup costs you

This stack removes drift, and it charges for that in setup and discipline. These are the costs I accept knowingly.

![Costs and trade-offs of this TypeScript stack](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiAtpT8USGS6jcfOCtoLSuYkJssa9s4gxxFJYDIvmmPMOanxg-_hhz8gF-jUL7QJsnqiat-P7MpHoDCVCoI7-9-z4W9Dxjuk4Sh62kAR1AqQ1bagXafc10AebI5_8qw8xvHh8MRfzmz5YpUynmK-HGoAw96KpMKd6M1ESIMwkTgvjUW0LgbYAuE5Tn5pqwc/s1600/typescript-full-stack-setup-costs-tradeoffs-dark.png)

| Cost | How I contain it |
| --- | --- |
| Submodules are easy to get wrong | Bots move pointers and humans never do. One small team can use a monorepo instead and keep everything else |
| Four doors mean more surface to keep aligned | One rule for choosing, shared services and DTOs, one error shape |
| Shared rules ship to the browser | Nothing secret goes in them, and the server always validates again |
| English messages are baked into the rules | When a second language arrives, the rules carry message keys and the frontend translates |
| The frontend can lag behind the API | The orchestrator pins tested pairs, and breaking changes are flagged in the backend pull request |
| Better Auth owns four tables and its own routes | Its schema is committed as a migration, its version is pinned, and upgrades go through the same test suite |
| CASL conditions are easy to forget in list queries | One helper turns rules into a `where` clause, and a test proves each list honours it |
| Cached abilities can go stale | A version key in Redis, with a short expiry as a backstop |
| GraphQL is easy to make slow | DataLoader, complexity limits and query logging from day one |
| WebSockets complicate scaling | A Redis adapter from the start, and events that only invalidate caches, so a missed event costs one refetch |
| MCP tools widen the attack surface | An allow-list of small operations, the user's own identity, an audit log |
| End-to-end tests are slow and can flake | Few of them, on the flows that cross both apps, with retries and traces kept on failure |
| More CI to maintain | Reusable workflows in the orchestrator, called by each repo |

It is too much for a weekend project. For a product that several people will change for years, I have not found a cheaper way to keep two apps honest with each other.

![Write once: shared types, rules and access in TypeScript](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiHwOB9I8-9NJLg5rgD3B3eQTt8e8Ur1Etm30Cj_2XuxwoYaRrCnhIUXMwOy4BwX9Wb_wSH3sfR0ydXT5_MrDi_srZHWb3zS2ZcpR2e8Sx2FR1ih8mahhhH2SNKpE_mNOD4CZvDSxgBLObeiH2rTxW7n5LWmqfgq5OX8htTFrMvfH6n53VBONGjebOPeD2M/s1600/write-once-typescript-shared-types-rules-access-dark.png)

## Setup prompt

Paste this into a coding agent such as Claude Code, in an empty folder, after filling in the five values at the top. Run it one phase at a time and review each phase before starting the next.

```
You are setting up a production-grade full-stack TypeScript platform across four Git repositories. Users and products are the two example features.

Fill these in before you start:
- ORG: <github-org>
- SCOPE: <npm scope, for example @acme>
- APP: <product name, for example acme>
- FRONTEND: <"vite" for React + Vite + TanStack Router, or "next" for Next.js App Router>
- CLOUD: AWS, region <region>

How to work
- Work through the phases below in order. After each phase, stop and give me: what you built, the commands to verify it, and any open questions.
- A feature is not done until its tests pass. Write the tests listed in a phase during that phase, and run the whole suite before you stop.
- Before installing anything, check the latest stable version of each tool. Expected major versions: NestJS 12, TypeORM 1, Better Auth 1, Zod 4, Orval 8, TanStack Table 9, TanStack Form 1, Tailwind CSS 4, Next.js 16, Terragrunt 1, TypeScript 6. If a newer major exists, tell me before using it.
- Use pnpm, strict TypeScript with no "any", and the current Node.js LTS. Pin the same Node major in .nvmrc, CI and every Dockerfile.
- Every repo gets a README, an .env.example, a multi-stage Dockerfile (dev and prod targets, non-root user in prod) and CI.
- Never commit secrets. Never enable TypeORM synchronize. Never hand-edit generated code.
- Ask before making any decision this prompt does not cover.

Repositories
- APP-backend: NestJS API, plus packages/contracts, packages/sdk and packages/mcp
- APP-frontend: the web app
- APP-infra: Terraform modules and Terragrunt configuration
- APP-platform: the orchestrator, with the other three as Git submodules that use relative URLs (../APP-backend.git)

Phase 1: backend foundation
- Scaffold with the Nest 12 CLI as an ESM project with Vitest. Add a pnpm workspace with packages/contracts, packages/sdk and packages/mcp.
- packages/contracts is plain TypeScript with no NestJS or Node imports. It holds the validation rules for each feature (limits, regexes, messages), enums, the CASL actions and subjects with the AppAbility type, the realtime event map, and the pagination and problem-details types. It builds to ESM and CommonJS with type declarations.
- Validation is NestJS-native: DTO classes with class-validator and class-transformer, checked by a global ValidationPipe (whitelist, forbidNonWhitelisted, transform). DTO decorators read their limits, regexes and messages from packages/contracts, so no rule or message is typed twice.
- Every endpoint has a response DTO as well. A global ClassSerializerInterceptor returns only exposed fields, and every handler declares its return type, so the OpenAPI document carries every request and response shape.
- Lay out src/common with one folder per stop in the request flow: middleware (request id), guards (rate limit), interceptors (logging, timeout), pipes (validation options), filters (problem details), plus decorators and shared DTOs.
- A global exception filter returns RFC 9457 problem details with errors: [{ path, code, message }]. class-validator errors map into that list. GraphQL errors carry the same list in extensions.
- Validate environment variables at boot through @nestjs/config.
- Postgres through TypeORM: one data-source.ts used by both the app and the CLI, a migrations folder, and the scripts migration:generate, migration:run and migration:revert.
- A Redis module for caching.
- GraphQL, code-first, emitting schema.graphql. Input types carry the same class-validator rules as the REST DTOs. Depth and complexity limits. A request-scoped DataLoader for every relation. GraphiQL in development only.
- OpenAPI through @nestjs/swagger with its CLI plugin, so class-validator decorators become schema constraints. Add an explicit ApiProperty pattern wherever a regex comes from a shared rule. Every operation has a unique operationId.
- Scripts emit-openapi and emit-graphql-schema write openapi.json and schema.graphql without opening a port. Commit both files.
- Liveness and readiness endpoints (readiness checks Postgres and Redis), structured JSON logs with a request id, security headers, a CORS allow-list, Redis-backed rate limiting and graceful shutdown.
- A shared test kit under test/: setup.ts starts Postgres and Redis and runs the migrations, factories build users, products and roles, and helpers create the app and sign in as a seeded role.

Phase 2: authentication with Better Auth
- modules/auth/auth.ts creates the Better Auth instance on a pg Pool against the same database: email and password with email verification, password reset, rate limiting, and trusted origins from config.
- Mount it with @thallesp/nestjs-better-auth: AuthModule.forRoot({ auth }), bodyParser disabled in main.ts, the global AuthGuard on, @AllowAnonymous() for public routes and @Session() to read the user.
- Generate the schema with the Better Auth CLI and commit it as a TypeORM migration. Do not let the CLI migrate shared environments.
- The users module maps a TypeORM entity onto Better Auth's user table, with phone as an additional field. Creating a user always goes through the Better Auth API.
- Resolve the same session in the GraphQL context and in the WebSocket handshake.
- Add the jwt and MCP plugins, so MCP clients sign users in through OAuth.
- A hook assigns the default role after sign-up.
- Tests: sign-in sets a session cookie, a wrong password is rejected, a request without a session gets 401, and a public route stays reachable.

Phase 3: access control with CASL
- Entities and one migration for roles, role_rules (action, subject, conditions, fields, inverted) and user_roles.
- An ability factory loads the rules for the user's roles from Redis under a global version key, falling back to Postgres. It fills in placeholders such as ${user.id} and builds the ability with createMongoAbility.
- A @CheckAbility(action, subject) decorator and one global guard for HTTP and GraphQL. Deny by default: a handler with neither @CheckAbility nor @AllowAnonymous is rejected.
- For rules with conditions, services check the loaded record against the ability, and one shared helper turns rules into TypeORM where conditions for list queries.
- GET /access/rules returns the signed-in user's packed rules.
- A GraphQL admin API guarded by manage Role: list roles, create, update and delete a role, set a role's rules, assign roles to a user. Bump the Redis version on every change.
- Seed three roles and one user for each: admin (manage all), manager (read User, manage Product they own) and viewer (read User, read Product).
- Tests: allow, deny, a conditional rule blocks another owner's record, a role change applies after the version bump, and one test that walks every route and resolver and fails if any has no declaration.

Phase 4: feature modules, users and products
- Each module owns its folder: <name>.module.ts, controllers/, resolvers/, services/, dto/ (request and response), entities/, models/, loaders/, events/, constants/ and tests/. A module exports only its service.
- Users: REST POST /users. GraphQL users(page), user(id) and updateUser. Rules for name length, email and a phone regex, each with a message.
- Products: fields name, sku, price, stock, ownerId and a status enum. REST POST /products and GET /products/by-sku/:sku. GraphQL products(page) with sort and filters, product(id) and updateProduct. Rules for name length, a SKU regex and a non-negative price, each with a message.
- One paging contract for every list: page, pageSize, sort and filters in, items and total out. Sort and filter fields are enums.
- Services emit a domain event after each write, for example user.created and product.updated.
- User tests: a valid user is created, a bad phone returns the shared message, a duplicate email returns a field error, a role without create User gets 403, and the list pages and sorts.
- Product tests: a bad SKU returns the shared message, an update emits product.updated, an owner-only rule blocks another user's product, and the list honours rule conditions.

Phase 5: realtime
- modules/realtime holds a Socket.IO gateway. Resolve the Better Auth session in the handshake. Join rooms by user id and by what the user's ability allows.
- A listener forwards domain events to rooms, typed by the event map in packages/contracts.
- A Redis adapter, so events reach clients connected to any API instance.
- Tests: a socket without a session is rejected, and a product update reaches a subscribed client.

Phase 6: the SDK
- packages/sdk publishes SCOPE/sdk to GitHub Packages.
- Orval generates a REST client, TanStack Query hooks, Zod schemas and MSW handlers from openapi.json. It uses a fetch mutator in src/http.ts that sets the base URL, sends the session cookie and converts problem details into a typed ApiError.
- GraphQL Code Generator emits the schema types. The package also ships schema.graphql.
- src/form.ts exports zodForm(schema, rules). It runs the generated Zod schema, re-checks every field that has a shared pattern, and returns the shared message for each failing field in the shape TanStack Form expects.
- src/socket.ts exports a typed Socket.IO client built on the event map.
- index.ts re-exports everything from packages/contracts, so the frontend holds the same rules, messages, actions, subjects and event names as the backend.
- Export configureSdk({ baseUrl }).
- Version with Changesets. Peer dependencies: react, @tanstack/react-query, zod, socket.io-client, @casl/ability.
- Backend CI: lint, type check, unit and API tests against Postgres and Redis, migrations on an empty database, a check that entities and migrations agree, a check that the committed spec files are current, and breaking-change checks on both spec files against main.
- On merge to main: publish the SDK, then send a repository_dispatch event to APP-platform.

Phase 7: MCP for small features
- packages/mcp is an MCP server generated by Orval (client "mcp", single mode) from a trimmed copy of openapi.json that keeps only the operations tagged mcp.
- Start with three tools: find a product by SKU, list low-stock products, create a draft product. No deletes and no bulk changes.
- MCP clients sign in through Better Auth's MCP plugin. The server verifies the access token and calls the REST API as that user, and the API accepts those tokens on the tagged operations, so CASL, validation and rate limits apply unchanged.
- Log every tool call with the user, the tool and its arguments. Give the package its own Dockerfile.
- Tests: a tool call without a token is refused, and a user without read Product cannot find a product.

Phase 8: frontend
- Scaffold according to FRONTEND. Tailwind CSS 4 with CSS-first configuration, shadcn/ui initialised, base components added.
- Three top-level folders under src: app (the shell: modules.ts, router, providers, layout), modules/<name>, and shared (components/ui, components/data-table, components/form, lib, stores, testing, styles).
- Each module owns index.ts (its only public file), <name>.module.ts (routes, nav items and required abilities, declared with a defineModule helper), pages/, components/, api/, hooks/, constants/, types/, utils/ and tests/.
- Import rules, enforced by lint: a module imports from shared and from another module's index.ts only; shared imports no module; only app knows the module list. The router and the sidebar are built from that list.
- .npmrc maps SCOPE to GitHub Packages. Install SCOPE/sdk.
- modules/auth wraps the Better Auth React client: sign-in, sign-up and reset-password pages, a user menu, and the current session.
- modules/access loads GET /access/rules into an AbilityProvider from @casl/react. Use Can for buttons, a route guard for pages, and the same ability to filter navigation. Refetch the rules when the session changes.
- The GraphQL Code Generator client preset reads schema.graphql from the installed SDK. A small execute() fetcher runs typed documents through TanStack Query.
- shared/components/data-table: a generic server-driven table on TanStack Table 9 with paging, sorting and filters kept in URL search params, plus loading, empty and error states.
- shared/components/form: field components for TanStack Form, and applyServerErrors(form, ApiError).
- Modules: auth, access, users, products, and roles (a role list and a rule editor).
- Forms validate with zodForm and the generated schemas. Tables type their columns against the generated row types.
- Live updates: a useServerEvent hook. Product and user events invalidate the matching TanStack Query keys.
- Zustand holds UI state only (sidebar, theme). Server data stays in TanStack Query.
- shared/testing: renderWithProviders, an MSW server built from the Orval handlers, and abilityFor(role).
- Component tests with Vitest and Testing Library: a bad phone shows the shared message, a server field error lands on its field, a viewer sees no edit action, and the table sends sort and page to the API.

Phase 9: infrastructure
- Terraform modules: network, postgres, redis, api-service, web-service. On AWS: VPC, RDS, ElastiCache, ECS Fargate behind a load balancer with sticky sessions for sockets, ECR, Secrets Manager and CloudWatch logs.
- Terragrunt units, a stacks/app/terragrunt.stack.hcl, and live/dev, live/uat and live/prod with a shared root.hcl (S3 remote state with locking, provider, tags) and an env.hcl each.
- image_tag is an input. Database migrations run as a one-off task before the service is updated.
- CI: format, validate, lint, and a plan for every environment posted on the pull request. Apply only from the platform deploy workflow, using an OIDC role.

Phase 10: the orchestrator and end-to-end tests
- Add backend, frontend and infra as submodules.
- compose.yaml with postgres, redis, a one-shot migrate service, api and web, plus the MCP server behind a Compose profile. Health checks, depends_on conditions and Compose watch. Add compose.dev.yaml and compose.ci.yaml overrides.
- Makefile targets: bootstrap, up, down, logs, migrate, seed, sdk (regenerate the SDK from the local backend and link it into the frontend), sdk-unlink, test, e2e.
- Playwright under e2e/: playwright.config.ts, fixtures/auth.setup.ts (signs in each seeded role once through the real sign-in page and saves its session state), fixtures/roles.ts (adminPage, managerPage, viewerPage), page objects, and specs for auth, users, products, access and realtime.
- End-to-end cases: sign in and out; create a user; create a product; a viewer has no write buttons; a manager can edit only their own product; a product change in one browser appears in another; a role change applies on the next request.
- Each run starts from a seeded database. Keep traces, screenshots and video for failed tests only.
- Workflows:
  - bump-submodule.yml: on repository_dispatch, open a pull request that moves the submodule pointer.
  - ci.yml: bring both apps up with the CI override and run the Playwright suite.
  - release.yml: on a v* tag, build the api and web images from the pinned commits, tag both with the version, push them, and create a GitHub Release listing both changelogs, the pinned commits, the SDK version and the migrations included.
  - deploy.yml: manual, takes a version and an environment, uses GitHub environment protection and OIDC, runs migrations, applies Terragrunt with image_tag, then runs a smoke test.
- Use a GitHub App token for cross-repo access. Document every secret and permission the workflows need.

Definition of done
- A fresh clone with --recurse-submodules, a copied .env.example and "make up" gives a working app: sign in as the seeded admin, create a role, tick its rules, create a user and a product.
- "make test" and "make e2e" pass locally and in CI.
- An invalid phone number or SKU shows the same message in the form and in the API response. Tests at the API, component and end-to-end levels prove it.
- Changing a regex or a message in packages/contracts and running "make sdk" changes both the API response and the form, with no frontend edit.
- Renaming a field in a response DTO and updating the SDK makes the frontend type check fail at every place that reads it.
- A handler without @CheckAbility or @AllowAnonymous fails the backend tests.
- A manager can edit a product they own and is refused on another manager's product, in the API and in the UI.
- Updating a product in one browser changes the list in another without a refresh.
- An MCP client finds a product by SKU for a signed-in user, and is refused when that user lacks read Product.
- Deleting the products module folder in the frontend and its line in modules.ts leaves the app building.
- Tagging v0.1.0 on APP-platform produces two images with the same tag and one GitHub Release.
```

The definition of done at the end is the checklist to hold the agent to. Each line is something you can run and see.

## Sources

- [NestJS 12: ESM packages, Standard Schema validation and native observability](https://infoq.com/news/2026/10/nestjs-12-observability) (InfoQ)
- [@nestjs/core 12.0.0 release notes](https://newreleases.io/project/npm/@nestjs/core/release/12.0.0)
- [NestJS OpenAPI CLI plugin](https://docs.nestjs.com/openapi/cli-plugin) (NestJS docs)
- [Better Auth NestJS integration](https://better-auth.com/docs/integrations/nestjs) and [Better Auth MCP plugin](https://better-auth.com/docs/plugins/mcp) (Better Auth docs)
- [CASL React](https://unpkg.com/@casl/react@7.0.0/README.md) (package README)
- [TypeORM 1.0 is here](https://typeorm.io/blog/typeorm-1-0) (TypeORM blog)
- [Announcing TanStack Table V9](https://tanstack.com/blog/announcing-tanstack-table-v9) (TanStack blog)
- [Terragrunt 1.0 released](https://www.gruntwork.io/blog/terragrunt-1-0-released) (Gruntwork blog)
- [The latest Next.js news](https://nextjs.org/blog) (Next.js blog)
- [Microsoft releases TypeScript 7.0](https://infoq.com/news/2026/08/typescript-7-released/) (InfoQ)
- [Orval Zod guide](https://orval.dev/guides/zod) and [Orval MCP guide](https://orval.dev/guides/mcp) (Orval docs)
