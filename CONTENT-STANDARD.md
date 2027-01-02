# Affitor Content Standard

## Publishing standards

### Choose a content type

Writers and agents start with one question in the reader’s words. Choose the page that can answer it and give the reader a clear next step.

| Type | Reader’s question | Affitor example | Publish at |
| --- | --- | --- | --- |
| **Docs** | How do I complete a task or use an API? | [Track a signup](https://affitor.com/docs/tracking/signups) explains how to connect a referral click to a customer and verify the result. | `/docs/<path>` |
| **Help** | I tried it. Why didn’t it work? | [Clicks, no signups](https://affitor.com/docs/help#find-help) starts with a symptom. For a confirmed signup, check whether the server sent the click ID with the customer ID. | `/docs/help` |
| **Changelog** | What changed in the product, and do I need to act? | The [November 13 release note](https://affitor.com/changelog/partner-payout-page) announced that partners could add a payout method and withdraw on the same page. | `/changelog/<slug>` |
| **Blog** | What approach should I take, and why? | The [Marketplace guide](https://affitor.com/blog/affiliate-marketplace-levels) compares Live, Launch and Verified so a brand can decide which level to aim for. | `/blog/<slug>` |
| **News** | What happened at Affitor, when, and why does it matter? | Sample headline for a [March 2026 milestone](https://affitor.com/about) — “Affitor releases [affiliate-skills](https://github.com/Affitor/affiliate-skills) as open source.” | `/blog/<slug>` with `category: News` |

**Blog and News share one feed.** Use News for a confirmed company event, partnership or milestone. If the reader needs to make a decision, choose Blog even when an event prompted the story. For example, [Lemon Squeezy alternatives](https://affitor.com/blog/lemon-squeezy-shutting-down-alternatives) helps readers choose a replacement, so it belongs in Blog under `Comparison`. A product release warrants a Changelog entry. Add News only for a separate company announcement.

### Check for an existing answer

Search published pages, [content sources](content/) and open pull requests. Try the reader’s wording, the exact screen label or error, and synonyms such as “payout” and “withdrawal.” Verify requests and meeting notes against the product or a public primary source. Keep private details out of public contributions.

- **Link** to the exact section if it solves the problem. Improve the title or search terms if readers cannot find it.
- **Update** the existing answer for a missing step or changed rule. Preserve the URL and heading IDs. If a fix is already in review, contribute to that draft.
- **Create** a page only for a distinct, unanswered question. Keep current steps and limits in Docs, recovery in Help and release facts in Changelog. Link to the relevant section instead of copying it.
- **Report a product defect** if the documented steps fail in the product. Avoid presenting a bug as intended behavior.

Record the question, type, closest URL and section (or no match), and reason for the decision in the task or pull request.

#### One topic, three questions

- **What changed on the Payout page?** Keep the change and date in the [release note](https://affitor.com/changelog/partner-payout-page).
- **How do I withdraw?** Link to [Request a withdrawal](https://affitor.com/docs/partners/payouts#withdraw). “How do I cash out?” has the same answer.
- **Why can’t I withdraw?** Start in [Help](https://affitor.com/docs/help#find-help) with what the partner sees. If the amount is **Awaiting brand payment**, wait for the brand to pay. If the button says **Add payout method**, [finish payout setup](https://affitor.com/docs/partners/payouts#finish-payout-setup).

### Source files and review checks

Use the [schema](source.config.ts) for accepted fields. These rules take precedence over the historical comparisons in the appendix.

| Type | Source and example | Fields to set | Preview |
| --- | --- | --- | --- |
| Docs | [`content/docs/`](content/docs/) · [Guide](content/docs/partners/links.mdx) or [reference](content/docs/api/errors.mdx) | title, description, kind, last_updated | Overview, directory, article, search, breadcrumbs and Markdown |
| Help | [`content/docs/help/`](content/docs/help/) · [Symptom index](content/docs/help/index.mdx) | title, description, kind, last_updated | First check, expected result, recovery and destination |
| Changelog | [`content/changelog/`](content/changelog/) · [Entry](content/changelog/affitor-cli.mdx) | title, description, date, type, audience | Index, entry, Markdown and feed |
| Blog | [`content/blog/`](content/blog/) · [Guide](content/blog/affiliate-marketplace-levels.mdx) | title, description, date, category, authors | Grid, article, social preview and Markdown |
| News | [`content/blog/`](content/blog/) · [Category filter](src/components/blog/feed.tsx) | Same fields as Blog with `category: News` | Blog listing, News filter, article, social preview and Markdown |

### Shared layout

- Use the page template for the title, navigation and metadata. Start body headings at H2. Keep published heading IDs stable.
- Use Geist at 16 px with 1.6 line height. Desktop H1 is 32 px for Docs and Changelog and 40 px for Blog. H2 is 24 px and H3 is 20 px. Let shared styles handle smaller screens and themes.
- Write descriptive links, language-tagged code fences and tables with header rows. Use the shared underline, syntax colors and horizontal scrolling. Keep custom CSS, inline styles and class overrides out of MDX.
- Keep Docs Overview illustrated. Use a single task illustration per card without a second decorative icon beside the label. All guides is the text directory. Preserve the sidebar, breadcrumbs, right outline and previous/next navigation on articles.

### Before review

1. Check every factual claim, image and destination. Use synthetic examples. Keep private data out of contributions.
2. Run `npm run build` followed by `npm run check:publishing` and the remaining [workflow checks](.github/workflows/agent-surface.yml). Rebuild after a change. The publishing check inspects authored styles, built pages, base typography, Docs cards and Blog assets.
3. Inspect desktop and mobile in both themes. Follow the primary action and check heading links, wrapping, keyboard access and image crops. Confirm the same facts in the Markdown version and relevant feeds.
4. Add the affected URLs, preview evidence and results to the pull request. Flag missing evidence and design exceptions for review. Keep changes to a shared pattern, this standard and its tests together.

---

## 1. Principles

1. **The first sentence carries the whole message.** Vercel changelog entries state the
   feature as an accomplished fact in sentence one ("Vercel Sandbox now supports FUSE,
   letting you mount remote storage..."); Dub and Mercury open changelog entries with
   "You can now..."; Stripe puts a one-line dek directly under every H1. No throat-clearing,
   no "we're excited to announce." A skimmer reading only the first line of anything we
   publish gets the point.

2. **Match the title to the reader’s question.** Name the task in Docs, the symptom in Help, the change in Changelog, the decision in Blog or the event in News. Stripe sidebar items are
   task-phrased ("Create a Stripe-hosted checkout page"); Mercury help titles are verbs
   ("Create debit and credit cards", never "Cards"); Mercury release headlines start with
   a verb or outcome ("Invoice customers in over 100 currencies"); Vercel headings are
   reader questions/outcomes ("Why functions should run near your data source"). Write the
   heading so the TOC alone answers "is my question covered here?"

3. **Every guide ends with proof it worked, then a handoff.** Dub's Stripe guide closes
   with "View conversion results" then "Example apps"; Stripe has a mandatory "Test your
   integration" H2 with a test-card table; Dub help articles end with a "What's next?"
   card grid; every Vercel changelog entry's last sentence is a docs link. Never end a
   page at the last instruction — end at verification + next step.

4. **One deliberate visual per unit; code is media too.** Mercury /releases ships exactly
   one 16:9 screenshot per entry; Stripe's 4,500-word checkout guide has ZERO screenshots —
   code blocks and tables do the showing; Vercel dashboard procedures are numbered text
   steps with **bolded UI labels** instead of per-step screenshots; Dub uses screenshots
   only where the reader must confirm a UI state mid-procedure. Never decorate; every
   image must confirm a state or explain a structure.

5. **Publish for machines as deliberately as for humans.** All four converge hard here:
   Dub and Mercury ship `llms.txt`; Stripe serves clean markdown at every URL + `.md` and
   embeds literal "Instructions for LLMs"; Vercel serves YAML-frontmattered markdown via
   content negotiation and a "Copy page" button. Our frontmatter (`title`, `description`)
   must be complete and accurate on every page, because it doubles as the machine index.

6. **Give readers the right context.** Keep guides evergreen, credit Blog authors and date Changelog entries. Use the fields defined for each format.

---

## 2. Template: Docs guide page

Use [an existing guide](content/docs/brand/quickstart.mdx) to see how [`content/docs/`](content/docs/) maps to [the live site](https://affitor.com/docs/brand/quickstart).
For [Help](https://affitor.com/docs/help), start with the symptom. Give the first check, explain what each result means, and show the next action. Link to a technical guide only for steps that require it.

The [MDX components](mdx-components.tsx) include
`PageMeta`, `Callout`, `Checklist`, `CodeGroup`, `Mermaid`, `Flow`/`FlowStep`,
`FeatureCards`/`FeatureCard`, `VerifySuccess`, `CommonMistakes`, `NextStep`.

### Skeleton (top to bottom)

```mdx
---
title: "Track sales from your backend"        # task-phrased, imperative (Stripe/Mercury pattern)
description: "Send attributed sales to Affitor after payment succeeds."  # one-line dek; also the machine summary (Mercury: dek doubles as llms.txt description)
kind: guide
last_updated: "2026-12-15"  # replace with the actual revision date
---

One or two opening sentences stating what the reader will accomplish, dense with
inline links to related concepts. (Vercel /docs/functions pattern: intro paragraph
links framework/CDN/data-locality inline.)

<PageMeta items={[
  { label: 'Who this is for', value: '...' },
  { label: 'Time required', value: '...' },
  { label: 'Prerequisites', value: '...' },
  { label: 'Outcome', value: '...' },
]} />
{/* Affitor's PageMeta = Stripe's "Integration effort" scorecard (Complexity 2/5,
    integration type, Try-it-out link): let readers self-select out before investing.
    Always include Outcome. Add a Complexity label for integration guides. */}

<Callout type="info">Plan/eligibility gate, if any, goes HERE — immediately after
the dek, never buried. (Dub: plan-availability Tip directly under the title.)</Callout>

## The flow at a glance
{/* Numbered overview of all steps before any detail: number + title + one-line
    description each. (Dub help "The flow at a glance"; confirmed as a numbered 1–5
    overview, not a thumbnail row.) Use <Flow>/<FlowStep> or a Mermaid diagram. */}

## Step 1: <imperative verb phrase>
## Step 2: ...
{/* Each step: 1–3 sentence WHY paragraph → the action with bolded UI labels
    ("navigate to the **Move Money** dropdown" — Mercury) → code block or screenshot.
    Stripe tags steps [Client-side]/[Server-side]; we write "(server-side)" in the
    heading when a guide mixes surfaces. */}

{/* Options instead of forced linear paths: when multiple valid routes exist, use
    H3s "Option 1: ... / Option 2: ... (recommended) / Option 3: ..." with the
    recommended path tagged IN the heading (Dub Stripe guide). Affitor's
    <RecommendedPath> component renders this. */}

## Optional: <anything non-essential>
{/* Literal "Optional:" prefix so the happy path stays short — Stripe puts 4
    Optional H2s at the bottom of the checkout guide; half its length is optional. */}

## Verify it worked
{/* Mandatory. Concrete verification: what to click, what the dashboard shows,
    a test payload + expected response. (Stripe "Test your integration" with
    numbered click-path + test-card table; Dub "View conversion results".)
    Use <VerifySuccess>. Add <CommonMistakes> here when failure modes are known. */}

## Next steps
<FeatureCards>...</FeatureCards>
{/* 2–4 cards: title + one-line description + link. (Dub "What's next?" 6-card grid;
    Vercel "Explore X" — "**Title**: one-line description. Learn more →".)
    Or <NextStep> for a single obvious continuation. */}
```

### Guide rules

- **Callouts:** place them at failure points, not decoratively — Dub interleaves
  Tip/Note/Warning exactly where readers break things (Warning: guest checkout leaves
  customer null). One callout type per fact: info = context, warn = data loss/irreversible.
- **Code:** every block carries a filename or endpoint label (Vercel: `api/hello.ts`;
  Dub eng blog: `storage.ts`). Multi-language tabs via `<CodeGroup>` only at the one
  primary integration point; secondary snippets in one language (Dub's Stripe guide has
  the full 7-language CodeGroup exactly once — everything else is Node-only).
- **Safety notes live inside code comments** where relevant: Stripe embeds
  "Don't put any keys in code." as a code comment, not a paragraph.
- **Length:** required path ≤ half the page (Stripe). Whole guide 800–1,500 words;
  push depth into linked pages rather than explaining inline ("Learn more in our
  fulfillment guide" — Stripe).
- **Voice:** second person, imperative, present tense, zero marketing adjectives
  (all four).

---

## 3. Template: Docs reference page (API-style)

Write one page per endpoint in [`content/docs/api/`](content/docs/api/). For example,
[`track-sale.mdx`](content/docs/api/track-sale.mdx) publishes at [Track a sale](https://affitor.com/docs/api/track-sale).
Use `kind: reference` with the actual revision date. Check the method, parameter names,
units, authentication requirements, error responses and retry behavior against the [OpenAPI source](public/docs/openapi.yaml).

### Reference rules

- No screenshots, no Mermaid, no PageMeta — Stripe changelog/reference pages carry
  zero images; tables and code ARE the media.
- Link to the specific section the reader needs. For example, the [sale response](https://affitor.com/docs/api/track-sale#response) explains how to check whether a partner received credit.
- Conditional requirements get an explicit `requirement="conditional"` with the
  condition spelled out in prose when using parameter components.
- Keep revision dates in frontmatter. Omit bylines from the page body.

---

## 4. Template: Blog / News

Publish Blog and News articles in [`content/blog/`](content/blog/). Each `<slug>.mdx` file appears at `/blog/<slug>` on the [Affitor Blog](https://affitor.com/blog).
Set `title`, `description`, `date`, `category` and `authors`. Quote dates as `YYYY-MM-DD` and set `updated` when you revise a post.
Use a short description that states the reader's decision or outcome. Check the rendered
heading area and opening together. Avoid repeating the same summary below the banner.
Use `metaDescription` only for a separate search snippet (up to 160 characters).

- **Blog** — Lead with the reader's question. Compare options on the same criteria, identify limitations and explain where Affitor fits. Use an existing category such as `Guide`, `Comparison` or `Vision`.
- **News** — Use `category: News` in the same collection. Lead with the verified event, its date, who is affected and what they can do next. Cite a dated source and link to the relevant release or guide for implementation details. The [Blog filter](src/components/blog/feed.tsx) picks up the category from published posts.
- Verify time-sensitive claims against dated primary sources before publication.
- In comparison posts, use paired **Competitor** and **Affitor** labels under each H2 criterion. Acknowledge the competitor's strengths and make a summary table the final section.
- Keep vendor links as evidence next to a specific claim or in a compact source note. Avoid opening recommendations that send readers to a vendor's pricing page. Consolidate repeated citations. Give the reader one relevant next step on Affitor.
- The [blog template](src/app/blog/%5Bslug%5D/page.tsx) centers the article and builds the outline on the right from H2 headings. Check the section links on desktop and mobile. Skip extra sidebars, inline navigation lists and decorative info boxes.
- Pair the square grid image with an 8:3 banner using the same motif. For illustrated covers use `public/blog/covers/<slug>-square.svg` and `<slug>-banner.svg`. For comparisons use verified marks in the existing logo layout. Check the card, banner and share image independently.

---

## 5. Template: Changelog entry

Write one file per entry in `content/changelog/<slug>.mdx`. Use an actual release date.
This example reflects the [CLI announcement](content/changelog/affitor-cli.mdx).

```mdx
---
title: Create an affiliate program from your terminal
description: Set up a program and get its tracking script with the Affitor CLI.
date: 2026-04-10
type: feature
audience: [developers, brands]
surfaces: [cli]
---
```

- Say what shipped, who can use it and how to try it. Link to the relevant guide or product action.
- Keep the body to 65–130 words of prose. Skip labels such as “Added”, “Fixed” and “Improved”.
- For a UI change show the relevant state. For a CLI change give a runnable command. Use the shared date and navigation layout. Avoid admonitions.
- Keep weekly digests to concise linked bullets without a banner. For entries with banner metadata, check both `banner-light.png` and `banner-dark.png` under `public/docs/changelog/<slug>/`.
- Check what appears in the index and `/changelog.json`. Use the schema's action or deprecation fields when applicable.

---

## 6. Media standards

### Screenshot capture (Affitor demo-program rig)

- Capture from the demo program at **1440×900 @2x**, export resized to **1600w**
  (existing rig settings — keep; matches Mercury's consistent 16:9 1920×1080
  masters served responsive).
- Show the UI **in realistic context**: real-looking demo data, full relevant panel,
  not cropped fragments (Mercury: "dashboard views, an email client with a matched
  receipt" — context sells the feature).
- Frame with a subtle rounded border, consistent across all surfaces (Dub renders
  images in Frame components; Mercury uses rounded-lg + 1px neutral border).
- Light theme for docs screenshots; provide dark variants only for hero/marketing
  images (Vercel: first_image_light/dark pairs on docs heroes only).

### Captions and alt text

- **Alt text is mandatory and functional**, describing state or action:
  "Getting started step in Create partner program" (Dub), "Select desired currency
  from dropdown" (Mercury). Never "screenshot of dashboard."
- **Visible captions are optional.** Dub, Mercury, and Stripe render no figcaptions;
  Vercel captions only diagrams with full-sentence declarative statements. Rule:
  screenshots inside a step need no caption (the step text is the caption); a
  diagram or standalone figure gets one full-sentence caption stating the takeaway.

### When to use what

| Situation | Use | Evidence |
|---|---|---|
| Reader must confirm a UI state mid-procedure | 1 screenshot per step (max 2–3 for dense steps) | Dub docs: framed screenshot(s) per Step |
| Dashboard click-path, simple | Numbered text steps with **bolded UI labels**, no screenshots | Vercel; Mercury bolds "Move Money → Deposit" |
| System/flow explanation (attribution flow, webhook lifecycle) | `<Mermaid>` diagram, one per page max, full-sentence caption | Mercury MCP architecture diagram; Vercel captioned diagrams |
| API behavior | Code block + response, never an image | Stripe: zero screenshots in a 4,500-word guide |
| Changelog UI feature | Exactly one 1600w screenshot | Mercury /releases |
| Changelog API/CLI feature | One runnable code block | Vercel FUSE entry |
| Comparison of options/plans | Table, not graphic | Stripe test-card matrix; Dub summary tables |

- **Never stack screenshots as a gallery** — one per point being proven (Mercury:
  "never zero, never a gallery").
- No decorative hero images inside docs pages. A single hero illustration directly
  after the intro is allowed on top-level landing pages only (Vercel /docs/functions).

---

## 7. Comparison appendix

### Docs guide pages

| Dimension | Dub | Mercury | Stripe | Vercel |
|---|---|---|---|---|
| Title style | Feature name + 1-line dek | Task verb + dek (dek = llms.txt description) | Imperative task ("Accept a payment") + dek | Product name + link-dense intro |
| Effort signal up front | Plan-gate Tip under dek | Beta callout (some pages) | "Integration effort" scorecard: Complexity 2/5, limits, live demo | Prerequisites in frontmatter |
| Step structure | Numbered Steps, 1–3 screenshots each; Option 1/2/3 with "(recommended)" | Numbered steps, screenshot per step | H2 verb steps with [Client-side]/[Server-side] badges; "Optional:" H2s last | Quickstart code + conceptual H2s as questions |
| Verification | "View conversion results" + "Example apps" | Deep links into live product | "Test your integration" + test-card table | Runnable code + emoji feedback widget |
| Ending | Edge-case H2s → verify → examples | Inconsistent (recap list / abrupt) | "See also" flat 5-link list | "Explore X": card units (title + one-liner + Learn more →) |
| Author/date shown | None | None (version selector only) | None (evergreen) | last_updated in frontmatter only |
| LLM plumbing | llms.txt + Copy page | llms.txt + .md URLs | .md suffix + "Instructions for LLMs" + agent skills | Markdown content negotiation + Copy page + open in v0 |

### Reference / API changelog pages

| Dimension | Dub | Mercury | Stripe | Vercel |
|---|---|---|---|---|
| Structure | Mintlify api-reference section | ReadMe /reference tab + version selector (v1/v2) | Fixed 5-section template: What's new / Why breaking / Impact / Changes / Upgrade | Frontmatter-typed pages (type: conceptual), related[] links |
| Media | Code tabs | H3-per-language (Ruby/Python/cURL) | Zero images; per-SDK parameter tables | Filename-labeled code with framework/language tabs |
| Versioning | None visible | v1/v2 selector | date.release strings (2026-06-24.dahlia), version-pinned deep links, Breaking flag | last_updated field |
| Breaking changes | — | — | Dedicated "Why is this a breaking change?" + 6-step Upgrade checklist + 72h rollback | — |

### Blog posts

| Dimension | Dub | Mercury | Stripe | Vercel |
|---|---|---|---|---|
| Length | 400–500 (product) to 2,500–3,000 (comparison) | 600–700 (product) to ~2,000 (guides/essays) | 550–1,300 | 700–1,100 (5 min read) |
| Byline | 1–2 authors, role + avatar | "By: name" (+role on company posts), Updated date | Headshot + LinkedIn + exact role | Names + avatars; role on some posts |
| Hero image | Branded hero + inline media per H2 | Exactly one hero, near-zero inline | Often none rendered; 1–2 inline max, no captions | Often zero images; code blocks do the showing |
| TOC | Sticky sidebar TOC (right) | None | None | None |
| Related posts | 4-card grid | 4-card "Related reads" | None (subscribe + hiring CTA) | None (sitewide deploy banner) |
| Signature move | Honest comparison template + summary table last | Rigid guide skeleton + "How Mercury helps" as skippable last H2 | Statistic cold-open; headings as claims | Filename-labeled code; quantified customer-story headlines |

### Changelog entries

| Dimension | Dub | Mercury (/releases) | Stripe (API changelog) | Vercel |
|---|---|---|---|---|
| Words of prose | 65–110 | 25–128 (median 57) | ~100–200 human-written (+generated tables) | 150–300 (400 for big) |
| Opening | "You can now..." | Benefit-verb headline + 1–4 sentences | Verb-first sentence title IS the summary ("Adds support for...") | First sentence = whole announcement |
| Author | 1–2, founder co-signs, avatar + role | None on /releases; named PMM team on monthly blog roundups | None (version metadata instead) | 1–6 real engineers, avatar + role ("Software Engineer, Compute") |
| Media | One branded hero (no title text baked in — verified) | Exactly one 16:9 screenshot (older entries: none) | Zero images; tables only | No hero; 1–3 code blocks; rare uncaptioned screenshot under an H2 |
| Metadata | Date, authors | Date + filterable product/category tag pills | date.release version, Breaking flag, affected products | Date, authors, "1 min read", Blog/Changelog breadcrumb |
| Closing | Imperative CTA sentence with link | CTA deep-link INTO the product | "Related changes" links | Fixed docs-link closing sentence |
| Feed | RSS | JSON Feed 1.1 mirror | .md dual-publish | RSS |
