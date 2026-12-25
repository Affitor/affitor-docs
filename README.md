# Affitor Docs

Use these guides to launch an affiliate program, promote a product, or connect Affitor to your app.

[Browse all guides](https://affitor.com/docs) · [Help and troubleshooting](https://affitor.com/docs/help) · [Blog](https://affitor.com/blog) · [Changelog](https://affitor.com/changelog)

## Where to start

| What you want to do | Guide |
| --- | --- |
| Set a reward and verify my first referral | [Launch a program](https://affitor.com/docs/brand/quickstart) |
| Find a product to promote and apply | [Join a program](https://affitor.com/docs/partners/join) |
| Connect my website, signup flow, and checkout | [Set up tracking](https://affitor.com/docs/tracking/setup) |
| Send clicks, signups, sales, or refunds over HTTP | [API reference](https://affitor.com/docs/api) |
| Check my integration from a terminal | [CLI quickstart](https://affitor.com/docs/cli) |
| Add tracking to a JavaScript or TypeScript app | [SDK guide](https://affitor.com/docs/api/sdks) |

## Use the docs in your tools

- **One page** — Append `.md` to a guide URL. For example, [`/docs/api/track-sale.md`](https://affitor.com/docs/api/track-sale.md) returns the sale endpoint guide as Markdown.
- **AI tools** — Use [llms.txt](https://affitor.com/docs/llms.txt) to find a page or [llms-full.txt](https://affitor.com/docs/llms-full.txt) to read the full documentation.
- **API clients** — Import the [OpenAPI specification](https://affitor.com/docs/openapi.json) to inspect request and response formats.

## Suggest a correction

[Open an issue](https://github.com/Affitor/affitor-docs/issues/new) with the page URL, what you saw, and what you expected. **Keep security reports private.** Send them through [Contact support](https://affitor.com/docs/help/contact).

Before writing, [choose a content type](CONTENT-STANDARD.md#choose-a-content-type) and [check for an existing answer](CONTENT-STANDARD.md#check-for-an-existing-answer). Link to a complete answer. Update it if a step is missing or outdated.

For a small text fix, follow the [publishing standards](CONTENT-STANDARD.md#publishing-standards) and open a pull request that changes only files in [`content/`](content/). Write in US English and match the labels people see in the product. The Affitor team maintains pricing, payouts, and terms.

## Preview a change locally

This site uses Next.js and MDX. Use Node.js 22 to match CI. In a fresh clone, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000/docs`. In VS Code, choose **Run Affitor Docs** to start the server after installing dependencies.

If `node_modules` links to a directory outside the project, use `npm run dev -- --webpack` and `npm run build -- --webpack`. The VS Code launch configuration already uses Webpack.

| To edit | Go to |
| --- | --- |
| Guides, Help, and API reference | [`content/docs/`](content/docs/) · [`help/`](content/docs/help/) · [`api/`](content/docs/api/) |
| Blog and News posts | [`content/blog/`](content/blog/) |
| Release notes | [`content/changelog/`](content/changelog/) |
| Docs images and the OpenAPI source | [`public/docs/`](public/docs/) |
| Site pages and components | [`src/`](src/) |
| Content checks | [`scripts/`](scripts/) |

Before submitting, run `npm run build`, then `npm run check:publishing` and the remaining [CI checks](.github/workflows/agent-surface.yml). Open the page you changed, try its links, and check the Markdown version.

## License

Content in `content/` and `public/docs/` is licensed under [CC BY 4.0](LICENSE). Site code is licensed under [MIT](LICENSE-CODE). Neither license covers the Affitor name or logo.
