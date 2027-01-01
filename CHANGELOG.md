# Changelog (vs `template.backup.xml`)
- Rebuilt on a Huly-style clean design: flat panels, hairline dividers, Inter, single purple accent; dark + light with toggle.
- Removed Tailwind bundle (~84 KB CSS) and the 3 duplicated Blog widgets; one Blog widget with includables.
- Homepage: 2-1-2 feature strip, brand panel, 3 random category panels (3 posts each, Read more), Latest articles + View full articles.
- Post page: breadcrumbs, subtitle, updated date, read time, hero, TOC, tags, share, comments panel, related posts, prev/next.
- Label / search / archive pages with the same grid and pager; static page layout.
- SEO: noindex on archive/search, JSON-LD, verification tags, GA4, OG fallback image.
- Customisation via Theme Variables; 5 ad slots; Link List menus/social/footer.
- Removed: fake newsletter success, placeholder category section, `prompt()` search, unused scripts.
- Converted to Blogger Layouts v3 (b:layoutsVersion 3, view booleans, layout-mode skin) so gadgets declared in the file are created on import; 20 gadget areas, 7 pre-filled gadgets.
- Three-column shell on every page (sticky left rail with active-section contents + categories, content, sticky right rail with recent / recommended / ads); professional header CTA and footer; white-style comments with card list; light mode redesigned. Fixed sticky rails (they were not stretched, so never stuck).
- shadcn-style collapsible sidebar (brand header, icon menu with expandable sub-menus, footer block, icon-only collapsed rail, remembered state, B shortcut, mobile drawer) and skeleton loaders on every loading state.
- Two-row navbar with category mega menu (latest in topic, explore topics, featured post card), built from the feed; header height variable keeps sticky rails aligned.
- Mobile / tablet pass: single-column shell, off-canvas sidebar drawer, compact header, stacked byline and share icons, full-width buttons, touch-size targets, safe-area padding, no horizontal overflow.
- Sidebar closed by default. Post blocks: macOS code windows (closed by default, preview / open, tabs, copy, line numbers, syntax highlighting), Mermaid, callouts, figures + lightbox, slider, sortable/filterable tables, accordions, steps, embeds, heading anchors. Added POST-BLOCKS.md.
- Markdown workflow: md2blog.py converts posts/*.md to Blogger-ready HTML (watch mode, --copy), with posts/sample.md and MARKDOWN-GUIDE.md.
- Search command palette (categories, author, scope, year, sort, highlights, keyboard), Contact us button replaces Subscribe, header row hides on scroll with sidebar toggle + search moving to the category row, full-height sidebar with an ad area inside.
- Tech-blog features: post info card (level, time, last tested, stack, prerequisites), series navigation, auto security notice, author box, HowTo/FAQ schema, community button, download card, ads kept away from code, md2blog lint (secrets, alt text, languages, shellcheck), 7 starter templates.
- UX pass: focus mode, reading controls with sepia, resume reading, save for later, read-time-left and section ticks, up-next, helpful votes, shortcuts help + J/K, 404 page, home hero with topic tiles, Start here, continue reading, learning paths with progress, level/topic filters and badges, newsletter strip, updated date and changelog block, code Wrap, GA4 events.
- Layout page arranged in rows (flattened wrappers + ordered flex), Theme options JSON gadget, favicon, toggles for left sidebar / right rail / header categories / footer, sidebar default state, runtime overrides for brand, logo, accent, width, contact, links.
- Link hover previews (own posts, topics, GitHub, YouTube, external). Fixed stale comments: feed cache now expires after 5 minutes and comments always load fresh and refresh on tab focus.
- Code windows now start open by default (codeDefault = open; closed and preview still available per block or site-wide).
- Author banner image (authorBanner): top of the post author box, home page strip, and ::: authorbanner block for About pages.
- Join our community: full-width band above the footer with round overlapping follower avatars (max 8 + "+N"), follower count and a Follow button; avatars come from a Google Apps Script relay (`tools/followers-proxy.gs`, `followersApi` setting), falling back to Blogger's followers box.

## SEO pass
- Per-page meta, robots, canonical, OG/Twitter; richer JSON-LD; breadcrumbs; related posts; LCP hints; noscript fallback; sitemap block and page; md2blog SEO lint and description/image/slug front matter.
- Community channels: Discord, Telegram, WhatsApp, Slack, Reddit and a custom link, shown on home, after posts and in the footer; all settings-driven.

## Views, About page and SEO
- The Blog Posts gadget is back: Blogger now prints each post as HTML, so search engines and link previews can read it without JavaScript, and Blogger shows the post itself, which its view counter needs. The printed article stays if the feed fails.
- Static pages (About, Privacy, Disclaimer) no longer load forever: Blogger calls a page a "single item" too, so the theme looked for it among the posts.
- Menu and footer links go to pages that exist; social icons go to the real profiles.
- One h1 per page, full titles, author name and profiles in the structured data, ProfilePage data on the About page.

## Logo, speed and readability
- Logo and icon use a picture that exists; a logo that fails to load is hidden.
- The font no longer holds back the first paint, and the post is requested while the page still arrives.
- Links on dark are lighter (new `--link` colour), the page names its language, and the code window buttons have more room.
- Gadget areas have no `maxwidgets` any more, and a hidden check gadget shows whether Blogger prints gadgets.

## Layout page and footer
- Blogger prints all gadgets, and so the whole post, since `maxwidgets` is gone and every gadget has a version.
- Layout page: straight rows, short names, a colour per part of the page; logo and menu gadgets can be moved or removed.
- Footer topics: the eight most used as chips, the others behind "Show all".
- Old intro text and second search box on the home page start hidden; old texts about apps and Android are replaced.

## Layout choices and ads
- Page layout: side columns per kind of page, three card styles, two to four cards per row, home page blocks in any order.
- Ads: one AdSense unit number fills all chosen places; new box between the articles of a list.
- Phones show the real home page again (Blogger adds `?m=1`, which the theme took for a list).
- Search window: topics stand in one row that slides sideways, "All topics" opens the full list, and topics matching your words come first. The text preview shows only while you search.

## Blog from GitHub
- Push a Markdown file in `content/` and only that post or page is updated in Blogger. Setup: BLOGGER-SYNC.md.

## Join our community
- The follower faces load in one frame instead of five, only when the reader gets near, and stand in the middle from the start.
- All posts and pages from the blog are in `content/`. They change on the blog only after you edit a file. Tables in Markdown can hold `\|`.
- New: a private page for writing posts, in `editor/` (set-up steps in `editor/README.md`).
- New: `AGENTS.md`, so AI tools write drafts and never publish by themselves.
- Lists in posts show bullets again, and line numbers stay beside their code line.
- The editor takes a finished `.md` file together with its pictures.
- Posts with pictures from GitHub get their first picture in lists and at the top, also when they have a video.
- The topic menu shows only what fits, the other topics are in "More", so nothing overlaps while scrolling.
- Focus mode uses the full screen. Esc, F or "Exit focus" ends it, and a new page starts in the normal view.
- New home page: one headline, the newest posts as big rows, whole pictures, and blocks that glide in while scrolling. The old one stays as `"homeStyle": "classic"`.
- Fonts of Md2Magic (Archivo, Geist, Geist Mono) and its darker background. The home page has the portrait and the guide lines of the profile site (`heroImage` in `cm-config-brand`; blank = no portrait), and glides under the mouse wheel (`smoothScroll`).
- Calm articles (`"postColumns": "calm"`): a centred column with larger text, only the table of contents beside it, the share buttons at the end, and a menu that leaves while reading.
- Calm articles use the whole page: the table of contents is now a few small lines at the left edge, and opens when pointed at.
- Topic, search and "all articles" pages use the whole page with large cards (`"listColumns": "full"`), and pages such as About look like the articles (`"pageColumns": "calm"`).
- All Contact links open the blog's own contact page.
- The caption of the top picture stays with the picture, tables are easier to read on phones, and the footer of short pages no longer jumps.
- The writer, Moovendhan V, is named in the page itself, in the title of the home page and in the footer, with links to the profile.
