# The editor

A private page at https://write.cybertechmind.com to write posts, add pictures and publish them.

- Only one GitHub account gets in (`OWNER_ID` in `wrangler.jsonc`).
- It saves to this repository. GitHub then updates Blogger (see `../BLOGGER-SYNC.md`), so every change has a history.
- **Upload .md file and pictures** takes a finished file from your computer. Choose or drop the file and its pictures together.
- Pictures go to `content/images`, because Blogger has no way to upload pictures from outside.
- It runs on Cloudflare's free plan.

## Set it up (once, about 10 minutes)

**1. Sign-in.** Open https://github.com/settings/applications/new and fill in:

| Field | Value |
| --- | --- |
| Application name | CyberTechMind editor |
| Homepage URL | `https://write.cybertechmind.com` |
| Authorization callback URL | `https://write.cybertechmind.com/auth` |

Press **Register application**, then **Generate a new client secret**. Keep the page open for step 4.

**2. A key that can only change this repository.** Open https://github.com/settings/personal-access-tokens/new

- Token name: `blog editor`. Expiration: up to one year. Put the date in your calendar.
- Repository access: **Only select repositories**, then `cybertechmind-blog`.
- Permissions → Repositories: **Contents: Read and write** and **Actions: Read-only**. Nothing else.

**3. Cloudflare.** Workers & Pages → Create → import the repository `cybertechmind-blog`.

| Field | Value |
| --- | --- |
| Project name | `blog-editor` |
| Build command | leave empty |
| Deploy command | `npx wrangler deploy` |
| Root directory (Path) | `editor` |

After the first deploy, open Settings → Build → Build watch paths and set Include to `editor/*, src/*`. Without this, every saved post deploys the editor again. Turn off builds for other branches.

**4. The three values.** In the Worker: Settings → Variables and Secrets → Add, each with the type **Secret**:

| Name | Value |
| --- | --- |
| `GITHUB_CLIENT_ID` | Client ID from step 1 |
| `GITHUB_CLIENT_SECRET` | Client secret from step 1 |
| `GITHUB_TOKEN` | the key from step 2 |

Open https://write.cybertechmind.com and sign in.

## Good to know

- To sign out everywhere, make a new client secret at GitHub and save it in Cloudflare.
- A draft is not on the blog, but its file is in this public repository.
- Text you have not saved stays in your browser only.

## Work on it

`npm test` checks the sign-in, saving and the preview. `node build.mjs && node test/fake.mjs` opens the editor with copies of your posts, and nothing is really saved. `node test/page.mjs` tries everything in a browser (needs Playwright).
