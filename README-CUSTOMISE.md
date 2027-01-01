# CyberTechMind theme: owner guide

## Install (one file)
1. **Theme > Restore**: upload `template.xml` (choose *Delete widgets* if asked).
2. **Settings > Posts**: *Posts shown on the main page* = 14. **Settings > Mobile**: show the desktop template on mobile.
3. Keep **Settings > Site feed** on *Full* so the theme can read your posts.

Blogger prints every post as plain, readable HTML through the **Blog Posts** gadget in *Main Posts*. `theme.js` then draws the designed version from your blog's public feed. Never remove that gadget: search engines read the article from it, and Blogger has to show a post itself to count its views.

## What you get pre-filled (Layouts v3 format)
The file is a modern Blogger *Layouts v3* theme (`b:layoutsVersion='3'`), so these gadgets are created on import: Hero (intro text + search box), Sidebar (Popular posts, Topics cloud), Footer 1 (About text), Footer 2 (Categories), Footer 3 (Quick links). Edit or remove them in **Layout** like any gadget.

## Layout areas (Blogger > Layout)

Every box takes any gadget, and as many as you like. The Layout page shows them in the order of the page:

| Row | Boxes |
| --- | --- |
| Theme settings | Page layout, Brand and intro, Community and profiles, Ads |
| Header | Logo, Menu, Below the header |
| Home page and lists | Intro, Featured post, Below the latest post, Between the articles of a list |
| All pages | Posts, Sidebar, Left column |
| Inside a post | Before, inside and after the text, Below related posts, Right column |
| Footer | Above the footer, Columns 1 to 3, Copyright line, Menu |

Gadgets with a crossed-out eye (ads, subscribe form, intro, search) are ready but hidden. Click the eye to show one.

Two rules for `src/`: never use `maxwidgets` on a `b:section` and give every `b:widget` a `version='2'`, otherwise Blogger may print no gadget at all, not even the post. In `layout-mode.css` never use `calc()`: Blogger drops it.

### Page layout (Layout > Theme settings > Page layout)

| Setting | Choices |
| --- | --- |
| `homeStyle` | `landing` (one headline, big rows with whole pictures) or `classic` (the magazine view before January 2027; set `homeColumns` to `both` too, and add `topics` to `homeOrder`) |
| `smoothScroll` | `true` or `false`: the home page glides under the mouse wheel |
| `homeColumns`, `listColumns`, `postColumns`, `pageColumns` | `both`, `left`, `right`, `none`: the side columns on that kind of page (computer only). `listColumns` also takes `full`: large cards with whole pictures on the whole page. `postColumns` and `pageColumns` also take `calm`: one centred column on the whole page, small lines at the left edge that open the table of contents, and a menu that leaves while reading |
| `cardStyle` | `cards`, `list` (picture beside the text), `compact` (no pictures) |
| `cardsPerRow` | `2`, `3`, `4` |
| `homeOrder` | The blocks of the home page, in your order. Leave a word out to hide that block: `intro, latest, continue, start, ad, author, community, newsletter, series, articles`, and `topics` for panels per topic |

### Ads (Layout > Theme settings > Ads)

Put the number of one responsive AdSense display unit in `adSlot`. The theme then shows it in all `adPlaces`: `header, home, list, post-top, post-middle, post-end, right, footer`. Without a number nothing shows.

- `adEveryParagraphs`, `adMaxInPost`: an ad after every N paragraphs in a post, and how many at most.
- `adEveryCards`: an ad after every N articles in a list (two at most).
- Never shown on About and other pages, on errors or in search results, and never beside a code block.
- The space is kept free before the ad arrives, and an ad is asked for shortly before the reader reaches it.
- A box on the Layout page with its own visible gadget wins over the automatic ad in that place.

Empty areas take no space, and the defaults (text logo, variable menu, default credits) are used until you add a gadget.

## Join our community (followers)
A full-width band above the footer on every page: "Join our community", up to 8 round follower avatars (plus a "+N" circle), the follower count and a Follow button. Blogger's API has no followers endpoint and browsers can't read blogger.com from your pages, so the round avatars come through a free relay you deploy once:

1. Open https://script.google.com, create a project and paste `tools/followers-proxy.gs` (set `BLOG_ID` and `SITE` at the top).
2. Deploy > New deployment > Web app; Execute as **Me**; Who has access **Anyone**. Copy the `/exec` URL.
3. Paste it into Theme > Customise > **followersApi** (or add `"followersApi": "<url>"` to the Community JSON gadget).

Without a relay URL the band shows Blogger's own followers box (square avatars) in the middle instead. The relay caches for an hour, so new followers can take up to an hour to appear.

## Other settings (Theme > Customize)
Site name, tagline, logo URL, colors, fonts, width, radius, wallpaper, banner, toggles, newsletter, GA4 and verification codes are theme variables. Social icons use the `socialLinks` variable (`Label|URL;Label|URL`).

## Wallpaper and banner
- `wallpaperImage` (URL): faint fixed background on every page; strength = `wallpaperOpacity`.
- `bannerImage` (URL) + `bannerHeight`: banner above the homepage feature strip.
- Upload images in a post draft or Google Photos and paste the direct URL.

## Homepage
- **Random categories**: `catCount` (0 turns off), `catPosts` (1 to 6 per row), `catExclude` (comma list). Each load shows different labels with their newest posts and a *Read more →* link.
- **Latest articles** panel with *View full articles* (`/search`).
- Feature strip uses your 5 newest posts. Labels are only used by the category panels.

## SEO
- Set a **Search description** per post (post settings) and for the blog (Settings > Meta tags): used for the meta description.
- Open Graph / canonical come from Blogger. `shareImage` is the fallback share image.
- JSON-LD (`BlogPosting`, `BreadcrumbList`) is added on post pages from the post feed.
- Archive and search-result pages are `noindex,follow`.
- Add `gaId`, `googleVerify`, `bingVerify` in the variables.
- Sitemap: `/sitemap.xml` (linked in the footer). Submit it in Search Console.

## Newsletter
Paste your provider's form **action URL** into `newsletterAction` (the field name sent is `EMAIL`, Mailchimp style). Blank = the panel is hidden.

## Rebuilding from source (optional)
`src/theme.css`, `src/theme.js`, `src/skeleton.xml` are the editable sources; run `python3 src/build.py` to regenerate `template.xml` and validate the XML.

## Page layout (all pages)
Three columns on wide screens (1240px and up), one column below:
- **Left sidebar (sticky, collapsible):** brand header, then *Explore*: Home, All articles, *On this page* (posts only; highlights the section you are reading), Categories (expandable, current one highlighted) and your header menu links, then a "Stay updated" block. Click the panel icon at the left of the header (or press **B**) to collapse it to an icon-only rail; the choice is remembered. On tablets and phones it becomes a slide-in drawer from the same button.
- **Centre:** the content. Posts: topic chips, title, byline with share icons, hero image, body, tags, comments, follow-by-email. Home: featured post with a recent list, random category panels (3 cards per row), latest articles.
- **Right rail (sticky):** Recent posts, Recommended posts (same topic on posts), your ad slot, then any Sidebar gadgets.
- Ads in the middle: *Post ads 1* (before the body), *inside content* (after paragraph N), *Post ads 2* (after the body), *Home ads* (below the featured post).
- **Header (two rows, with mega menu):** row 1 has the sidebar toggle, logo, search, theme toggle and a **Contact us** button (URL and label are the `contactUrl` and `contactLabel` variables; default `https://profile.cybertechmind.com`). On desktop, scrolling down tucks row 1 away; the sidebar toggle and search then appear in the category row, which stays pinned. Row 2 lists your six busiest topics plus "More"; hover or click one to open a panel with the latest posts in that topic, other topics to explore and a featured post card. Your menu links (`menuLinks`) sit at the right of row 2. Below 1240px wide the second row hides and the sidebar drawer does the navigation.
- **Footer:** brand + social + newsletter form, three gadget columns, then copyright, legal links, sitemap, RSS and Back to top.
- **Themes:** dark by default (`defaultTheme`); the toggle remembers the visitor's choice. Light mode is a clean white layout.

## Loading skeletons
While the feed loads, every page shows grey shimmer placeholders in the exact layout (feature + cards on home, card grid on lists, title / byline / hero / text on posts, rows in the right rail, lines in the Categories menu and comments), so nothing jumps when content arrives. Turned off automatically for visitors who prefer reduced motion.

## Mobile and tablet
- **Under 1240px wide** everything stacks to one column: content first, then Recent and Recommended. The second header row hides and the sidebar becomes a slide-in drawer (panel icon, top left) with a dimmed backdrop. Esc or a tap outside closes it.
- **Under 720px** cards go single column, the byline and share icons stack, buttons go full width, the search overlay and footer are compacted, and tap targets are at least 44px on touch screens.
- No horizontal scrolling at 375px, 768px or desktop widths. Wide tables and code blocks scroll inside the post instead of the page.

## Post blocks for tech writing
Code windows (macOS style, open by default), tabbed code, Mermaid diagrams, callouts, captioned images with a zoom viewer, sliders, sortable / filterable tables, FAQ accordions, numbered steps, responsive video and heading anchors are all built in. Easiest: write the post in Markdown and let `md2blog.py` produce the HTML (see **MARKDOWN-GUIDE.md**). Hand-written HTML snippets for each block are in **POST-BLOCKS.md**.

Settings: `codeDefault` (open, preview or closed; default open) and `codeLines` (yes or no). Syntax highlighting (highlight.js from cdnjs) and Mermaid (from jsDelivr) are loaded only on pages that contain code or diagrams.

## Sidebar default
The sidebar starts collapsed (icon rail). A visitor's choice (panel icon or **B**) is remembered.

## Search (Ctrl/Cmd + K, or `/`)
A command-palette search opens from any search icon. It loads your posts from the feed and filters instantly: text, **categories** (toggle chips), **author**, **search in** (everything, titles, content, categories), **year** and **sort** (best match, newest, oldest, A to Z). Matches are highlighted, arrow keys + Enter open a result, recent searches are remembered, and "See all results" falls back to Blogger's own search.

## Sidebar and ads
The sidebar now spans the full height under the header, with the "Stay updated" block pinned to the bottom. The **Sidebar ads** gadget area (Layout) sits inside it on every page and is centred in the free space. Use responsive or narrow units (e.g. AdSense responsive, 250x250, 200x200, 160x600): the open sidebar is about 236px wide inside, so 300px-wide units do not fit. It is hidden when the sidebar is collapsed.

## Tech-blog features
Author box, security notice, series navigation, post info card, HowTo / FAQ schema and the community button are described in **MARKDOWN-GUIDE.md**. New theme variables (Theme > Customize): `authorName`, `authorRole`, `authorBio`, `authorUrl`, `authorImage`, `showSecurityNotice`, `securityNotice`, `communityUrl`, `communityLabel`.

## Reading mode and engagement (all stored in the visitor's browser)
- **Tools bar under every post's byline:** *Reading* (text size 85-140%, width narrow / normal / wide, sans or serif, theme dark / light / **sepia**), *Focus* (hides sidebars, header, footer and ads; press **F**; Esc or the "Exit focus" pill leaves it), *Save* (bookmark; a **Saved** item with a count appears in the sidebar) and *Expand / Collapse code* when a post has two or more code windows. Each code window also has a **Wrap** button.
- **Progress:** the sidebar contents shows "~N min left" and ticks sections you have passed. Your position is remembered, and returning offers *Continue where you left off*. The home page shows a **Continue reading** row with progress bars.
- **Was this helpful?** Yes / No at the end of every post. **Up next** card: the next part of a series, or the best related post.
- **Keyboard:** `?` help, `/` or Ctrl/Cmd + K search, `B` sidebar, `F` focus, `J` / `K` older / newer post.
- **Custom 404 page** with search and popular posts.
- **Analytics (GA4 events, if `gaId` is set):** `focus_mode`, `save_post`, `read_complete`, `helpful_vote`, `code_toggle_all`, `code_copy`, `home_filter`, `newsletter_submit`, `page_not_found`.

## Home page
Hero (variables `showHero`, `heroTitle`, `heroSub`) with four topic tiles, **Continue reading**, **Start here** (appears when you create a label named exactly `Start here` and give it your best 3 posts), the featured post, a newsletter strip (when `newsletterAction` is set), **Learning paths** (series cards with read progress), filterable **Latest articles** (All, Beginner / Intermediate / Advanced when posts have `level:`, and your top topics), then topic panels. Cards show a level badge and the primary topic.

## Everything is customisable from Layout
**Layout page.** The areas are arranged in rows like a commercial theme: Theme options, header logo + main menu, header ads, hero, featured post, home ads, blog posts + sidebar, post ads (before / after content, inside content, follow by email), sidebar ads + right-rail ads, footer 1 / 2 / 3, footer ads, footer copyright + footer menu. Drag gadgets between them.

**Theme options gadget** (top of Layout, pre-filled with an HTML gadget called *Theme settings (JSON)*). Edit the JSON inside it; any key you add overrides the matching Theme > Customize variable. If the gadget is missing, add an **HTML/JavaScript** gadget to *Theme options* and paste:

```html
<script type="application/json" id="cm-config">
{
  "showLeftSidebar": true,
  "showRightRail": true,
  "showHeaderCategories": true,
  "showFooter": true,
  "sidebarDefault": "collapsed"
}
</script>
```

| Key | Values | What it does |
|---|---|---|
| `showLeftSidebar` | true / false | Left sidebar and its toggle buttons |
| `showRightRail` | true / false | Right column (recent, recommended, ads) |
| `showHeaderCategories` | true / false | Category row (mega menu) in the header |
| `showFooter` | true / false | Whole footer |
| `sidebarDefault` | "collapsed" / "expanded" | How the sidebar starts for new visitors |
| `brandName`, `tagline`, `footerText` | text | Site name, footer blurb, copyright line |
| `logoImage`, `faviconUrl` | image URL | Logo (header, sidebar) and browser-tab icon |
| `accentColor` | `"#e11d48"` | Brand colour for buttons, links, highlights |
| `defaultTheme` | "dark" / "light" / "sepia" / "auto" | First-visit theme |
| `contentWidth` | `1200` or `"1440px"` | Maximum page width |
| `contactUrl`, `contactLabel` | text | Header button |
| `menuLinks`, `socialLinks`, `footerLinks` | `"Label\|URL;Label\|URL"` | Header menu, footer social icons, footer links |
| `showHero`, `heroTitle`, `heroSub` | | Home hero |
| `showNewsletter`, `newsletterAction`, `newsletterTitle`, `newsletterText` | | Newsletter strip and footer form |
| `authorName`, `authorRole`, `authorBio`, `authorUrl`, `authorImage` | | Author box |
| `showSecurityNotice`, `securityNotice` | | Notice on security posts |
| `communityUrl`, `communityLabel` | | Community button under comments |
| `gaId` | `"G-XXXXXXX"` | Google Analytics 4 |

The same toggles also exist as Theme > Customize variables (`showLeftSidebar`, `showRightRail`, `showHeaderCategories`, `showFooter`, `sidebarDefault`, `faviconUrl`). Use either; the JSON gadget wins when both are set.

## Link previews
Hover (or keyboard-focus) a link inside a post to see a small card above it. Your own posts show the image, title, excerpt, read time and level; topic and series links show the post count and latest titles; GitHub repository links show the description, stars, language and last update; YouTube links show the thumbnail; other links show a simple domain card. Controlled by `linkPreviews`: `"on"` (default), `"rich"` (also fetches the title and image of other sites through the Microlink service, so the link addresses are sent to it) or `"off"`. Touch screens do not show previews.

## Comments freshness
Comments are always fetched live (never cached) and re-checked when a visitor returns to the tab, so a comment posted on Blogger's comment page appears as soon as they come back. Other feed data is cached for 5 minutes per tab.

## Author banner
A wide banner image about the author (best at 4:1, e.g. 1584 x 396). It appears in three places:
- at the top of the **author box** at the end of every post,
- as a strip on the **home page** (between the featured post and the newsletter strip; hide it with `showBannerHome` = no),
- anywhere in a Markdown page with `::: authorbanner` followed by `:::` (handy for the About page).

Settings (Theme > Customize or the JSON gadget): `authorBanner` (image URL, currently set to the jsDelivr image of your GitHub repo), `authorBannerLink` (where a click goes; blank = `authorUrl`), `showBannerHome` (yes / no). Clear `authorBanner` to remove it everywhere.

## SEO

**First, check Google can see your posts.** Search Console > URL Inspection > your post > *View crawled page* > HTML. If the article body is in there, JavaScript rendering works for Google. If it is empty, tell me: that is the top SEO risk (posts are drawn from the feeds in the browser).

What the theme now does by itself:
- Unique title, meta description, canonical, Open Graph and Twitter tags per page type (home, label, post, page).
- `noindex,follow` for search results, archives and paging beyond page 1; `max-image-preview:large` everywhere else.
- JSON-LD: WebSite + SearchAction and Person (home), CollectionPage + ItemList (labels), BlogPosting with wordCount, keywords, author `sameAs`, publisher logo and code samples, plus BreadcrumbList, HowTo and FAQPage where the post has steps or details blocks.
- Visible breadcrumbs, a "Related guides" block, high-priority hero image (LCP), a `<noscript>` fallback with sitemap links.

Settings (Theme > Customize or the JSON gadget): `twitter`, `authorSameAs` (comma-separated GitHub, LinkedIn, X links), `locale`, `shareImage` (default 1200x630), `googleVerify`, `bingVerify`.

In Markdown front matter: `description:` (70-160 chars), `image:` (1200x630 URL), `slug:` (reminder to set the permalink before first publish). `md2blog.py` now warns about long titles, missing description or image, no H2s, no internal links and vague link text.

HTML sitemap: publish `posts/templates/sitemap-page.md` as a Blogger page with permalink `/p/sitemap.html`.

Off-page: submit `sitemap.xml` in Search Console and Bing Webmaster, turn on Blogger's custom robots.txt (`Disallow: /search`), and make sure `instantapplications.blogspot.com` redirects to the www domain.

## Community channels (Discord, Telegram, WhatsApp, Slack, Reddit)

Paste an invite link into any of these settings (Theme > Customize, or the JSON gadget in Layout). A blank link hides that button; no links at all hides the whole block.

| Setting | Example |
|---|---|
| `discordUrl` | `https://discord.gg/yourcode` |
| `telegramUrl` | `https://t.me/yourchannel` |
| `whatsappUrl` | `https://whatsapp.com/channel/...` |
| `slackUrl`, `redditUrl` | invite / community link |
| `customChannelUrl` + `customChannelLabel` | any extra link, e.g. a forum |
| `connectTitle`, `connectText` | heading and blurb |
| `connectPlaces` | `home,post,footer` (remove any to hide it there) |
| `showConnect` | `no` turns everything off |

The block shows on the home page (before the newsletter), at the end of every post, and as a row of icons in the footer. Social profile icons (X, GitHub, YouTube...) stay in `socialLinks`.

## Logo and favicon

Three ways, strongest first:
1. **Layout page:** drop an Image gadget into *Header logo* (replaces the default).
2. **Theme settings / JSON gadget:** `logoImage` (URL), `logoShape` (`round` or `square`), `faviconUrl`.
3. Leave `logoImage` empty for a text logo.

Defaults point at your profile photo through the Next.js image endpoint at `w=128` (about 15 KB). Do not use the `w=3840` link for a logo: it is a 2.7 MB download. Use `w=128` for the header and `w=64` for the favicon.
