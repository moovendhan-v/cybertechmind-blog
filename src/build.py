#!/usr/bin/env python3
"""Assemble ../template.xml from src/ parts. Run: python3 src/build.py"""
import os, sys, xml.dom.minidom as m
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
rd = lambda p: open(os.path.join(here, p), encoding='utf-8').read()

# (name, description, type, default)
VARS = [
 ("Brand", [
  ("brandName","Site name (blank = use the Blogger blog title automatically)","string",""),
  ("tagline","Tagline (brand panel)","string","Practical guides on AWS, security and backend development."),
  ("logoImage","Logo image URL (blank = text logo)","string","https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh62PSQaKV_N07g8izc9d3qAjCtX2ReHxbLjs7o7e2CkcsVf-U5vrSHxMyjb50Kr8nkV_-wexELbdpfzxlx1Z8ikT5ZMzDpXDTMjmdCT-IB2EICI70_l-4XYL3XOOaWuXH6iRJZ6LmQX30quiCBgDTnBEz5k96IHaheHBtDa-S_NHHD103FQRryDfq2-9Oq/s96/ctm.jpg"),
  ("logoShape","Logo shape round or square","string","round"),
  ("faviconUrl","Favicon URL png or ico (blank = Blogger default)","string","https://profile.cybertechmind.com/favicon-32x32.png"),
  ("footerText","Footer text","string","All rights reserved."),
  ("contactUrl","Contact button URL","string","/p/contact.html"),
  ("contactLabel","Contact button label","string","Contact us"),
 ]),
 ("Colors & type", [
  ("accentColor","Accent color","color","#6728FF"),
  ("darkBg","Dark: page background","color","#09090b"),
  ("darkPanel","Dark: panel background","color","#131316"),
  ("darkText","Dark: text","color","#fafafa"),
  ("darkMuted","Dark: muted text","color","#a1a1aa"),
  ("darkLine","Dark: border","color","#27272a"),
  ("lightBg","Light: page background","color","#ffffff"),
  ("lightPanel","Light: panel background","color","#ffffff"),
  ("lightText","Light: text","color","#111114"),
  ("lightMuted","Light: muted text","color","#6b7280"),
  ("lightLine","Light: border","color","#e6e8ec"),
  ("bodyFont","Body font","font","normal normal 16px Geist, 'Geist Near', system-ui, -apple-system, 'Segoe UI', sans-serif"),
  ("defaultTheme","Default theme (dark / light / auto)","string","dark"),
 ]),
 ("Layout", [
  ("contentWidth","Content width","length","1440px"),
  ("showLeftSidebar","Show the left sidebar yes or no","string","yes"),
  ("showRightRail","Show the right column yes or no","string","yes"),
  ("showHeaderCategories","Show the category row in the header yes or no","string","yes"),
  ("showFooter","Show the footer yes or no","string","yes"),
  ("sidebarDefault","Sidebar starts collapsed or expanded","string","collapsed"),
  ("cornerRadius","Corner radius","length","16px"),
  ("wallpaperImage","Wallpaper image URL (blank = none)","string",""),
  ("wallpaperOpacity","Wallpaper opacity (0 to 1)","string","0.18"),
  ("bannerImage","Homepage banner image URL (blank = none)","string",""),
  ("bannerHeight","Homepage banner height","string","220px"),
 ]),
 ("Homepage & posts", [
  ("catCount","Random category panels on homepage (0 = off)","string","3"),
  ("catPosts","Posts per category panel (1 to 6)","string","3"),
  ("catExclude","Labels to exclude (comma separated)","string",""),
  ("showSubtitle","Post: show subtitle (yes / no)","string","yes"),
  ("showHeroImage","Post: show hero image (yes / no)","string","yes"),
  ("showToc","Post: table of contents (yes / no)","string","yes"),
 ]),
 ("Links (Label|URL; separate links with a semicolon)", [
  ("menuLinks","Header menu","string","Articles|/search;About|/p/about-us.html;Contact|/p/contact.html"),
  ("socialLinks","Social icons (name X / GitHub / LinkedIn / YouTube / Facebook / Instagram / Telegram / Website)","string","GitHub|https://github.com/moovendhan-v;LinkedIn|https://www.linkedin.com/in/moovendhanv;YouTube|https://www.youtube.com/@CyberTechMind"),
  ("footerLinks","Footer links","string","Archive|/search;About|/p/about-us.html;Privacy|/p/privacy-policy.html;Disclaimer|/p/disclaimer.html;Contact|/p/contact.html"),
 ]),
 ("Post blocks", [
  ("codeDefault","Code windows start open or preview or closed","string","open"),
  ("codeLines","Show line numbers in code windows yes or no","string","yes"),
  ("linkPreviews","Link hover previews on or rich or off","string","on"),
 ]),
 ("Homepage hero", [
  ("showHero","Show the homepage hero yes or no","string","yes"),
  ("heroTitle","Hero headline","string","Learn cybersecurity, AWS and full-stack by doing"),
  ("heroSub","Hero sub headline","string","Practical, tested tutorials with copy-paste code, diagrams and cheat sheets."),
 ]),
 ("Author and trust", [
  ("authorName","Author name (blank = use the Blogger author)","string","Moovendhan V"),
  ("authorRole","Author role or credentials","string","AWS Cloud and Backend Engineer"),
  ("authorBio","Author bio (one or two sentences)","string","I build cloud infrastructure, APIs and developer tools."),
  ("authorUrl","Author profile link","string","https://profile.cybertechmind.com"),
  ("authorImage","Author photo URL","string","https://cdn.jsdelivr.net/gh/moovendhan-v/cybertechmind-blog@main/assets/portrait.webp"),
  ("authorBanner","Author banner image URL wide 4 to 1 (blank = none)","string","https://cdn.jsdelivr.net/gh/moovendhan-v/md2-slides@main/public/images/moovendhan_v_cybertechmind.png"),
  ("authorBannerLink","Author banner link (blank = author profile link)","string",""),
  ("showBannerHome","Show the author banner on the home page yes or no","string","yes"),
  ("showSecurityNotice","Auto security notice on security posts yes or no","string","yes"),
  ("securityNotice","Security notice text","string","Authorised testing only. Try these techniques only on systems you own or have written permission to test."),
  ("showConnect","Show community join blocks yes or no","string","yes"),
  ("connectPlaces","Where to show them home post footer comma separated","string","home,post,footer"),
  ("connectTitle","Community block title","string","Join the community"),
  ("connectText","Community block text","string","Get new guides first, ask questions and learn with other readers."),
  ("discordUrl","Discord invite link (blank = hidden)","string",""),
  ("telegramUrl","Telegram channel or group link (blank = hidden)","string",""),
  ("whatsappUrl","WhatsApp channel link (blank = hidden)","string",""),
  ("slackUrl","Slack invite link (blank = hidden)","string",""),
  ("redditUrl","Reddit community link (blank = hidden)","string",""),
  ("customChannelUrl","Extra community link any site (blank = hidden)","string",""),
  ("customChannelLabel","Extra community button label","string","Community"),
  ("communityUrl","Community link Discord or GitHub Discussions (blank = hidden)","string",""),
  ("communityLabel","Community button label","string","Ask in the community"),
  ("followersApi","Followers relay URL (blank = Blogger box)","string",""),
  ("followersStart","Followers shown until they are counted","string","3"),
 ]),
 ("Newsletter", [
  ("showNewsletter","Show newsletter panel (yes / no)","string","yes"),
  ("newsletterAction","Form action URL (Mailchimp / Brevo / etc; blank = hidden)","string",""),
  ("newsletterTitle","Newsletter title","string","Get new posts in your inbox"),
  ("newsletterText","Newsletter text","string","Tutorials, app guides and security tips. No spam."),
 ]),
 ("Ads", [
  ("adParagraph","In-article ad: after paragraph number","string","3"),
 ]),
 ("SEO & analytics", [
  ("shareImage","Default share image URL (Open Graph)","string","https://profile.cybertechmind.com/og.jpg"),
  ("gaId","Google Analytics 4 ID (G-XXXXXXX)","string",""),
  ("twitter","Twitter or X handle without the at sign (blank = none)","string",""),
  ("authorSameAs","Author profile links for SEO comma separated GitHub LinkedIn X","string","https://profile.cybertechmind.com/,https://github.com/moovendhan-v,https://www.linkedin.com/in/moovendhanv,https://www.youtube.com/@CyberTechMind,https://www.cybertechmind.com/"),
  ("locale","Open Graph locale like en_US","string","en_IN"),
  ("googleVerify","Google Search Console verification code","string",""),
  ("bingVerify","Bing Webmaster verification code","string",""),
 ]),
]
import re
def desc(v): return re.sub(r'\s+',' ',re.sub(r'[^A-Za-z0-9 ]',' ',v)).strip()
def esc(v): return v.replace('&','&amp;').replace('"','&quot;').replace('<','&lt;')
out = ["/*\n"]
for g, items in VARS:
    out.append('<Group description="%s">\n' % desc(g))
    for n, d, t, v in items:
        out.append('<Variable name="%s" description="%s" type="%s" default="%s" value="%s"/>\n' % (n, desc(d), t, esc(v), esc(v)))
    out.append('</Group>\n')
out.append("*/")
s = rd('skeleton.xml')
s = s.replace('/*@@VARS@@*/', ''.join(out)).replace('/*@@CSS@@*/', rd('theme.css') + rd('blocks.css') + rd('search.css') + rd('reading.css') + rd('landing.css') + rd('calm.css'))
s = s.replace('/*@@JS@@*/', rd('theme.js').replace('/*@@BLOCKS@@*/', rd('blocks.js')).replace('/*@@SEARCH@@*/', rd('search.js')).replace('/*@@READING@@*/', rd('reading.js')).replace('/*@@LINKS@@*/', rd('links.js')).replace('/*@@HOME@@*/', rd('home.js') + rd('landing.js')).replace('/*@@ADS@@*/', rd('ads.js')).replace('/*@@SEO@@*/', rd('seo.js'))).replace('/*@@LAYOUTCSS@@*/', rd('layout-mode.css'))
inc = open(os.path.join(here, 'blog-includables.xml'), encoding='utf-8').read()
w = rd('blog-widget.tpl.xml').replace('<!--@@INCLUDABLES@@-->', inc)
open(os.path.join(here, 'blog-widget.optional.xml'), 'w', encoding='utf-8').write(w)
m.parseString('<r xmlns:b="b" xmlns:data="d" xmlns:expr="e">' + w + '</r>')
open(os.path.join(root, 'template.xml'), 'w', encoding='utf-8').write(s)

try:
    m.parse(os.path.join(root, 'template.xml')); print('template.xml built, XML OK,', len(s)//1024, 'KB')
except Exception as e:
    print('XML ERROR', e); sys.exit(1)
