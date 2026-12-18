# Affitor Docs

Source for the Affitor documentation at [affitor.com/docs](https://affitor.com/docs), the [blog](https://affitor.com/blog) and the [changelog](https://affitor.com/changelog).

Affitor is an affiliate platform for SaaS. These docs help brands run a program, partners earn commissions and developers connect tracking.

## Read the docs

- Website: https://affitor.com/docs
- For AI tools: [llms.txt](https://affitor.com/docs/llms.txt) and [llms-full.txt](https://affitor.com/docs/llms-full.txt)
- Any page as Markdown: add `.md` to its URL
- API spec: [openapi.json](https://affitor.com/docs/openapi.json)

Before writing, follow the [publishing standards](CONTENT-STANDARD.md#publishing-standards) for examples, layout and review checks.

## Suggest a fix

Open an issue with the page URL, what you saw and what you expected. Small text fixes can come as a pull request that changes files in `content/` only. We check every change against the product before merging. Pricing, payout and terms pages change only through the Affitor team.

## Run locally

Requires Node.js 20.9 or later.

```bash
npm ci
npm run dev
```

Open http://localhost:3000/docs. Before opening a pull request, run `npm run build` and the checks in `.github/workflows/`.

## Project layout

| Path | Contents |
| --- | --- |
| `content/docs` | Documentation pages (MDX) |
| `content/blog` | Blog posts |
| `content/changelog` | Changelog entries |
| `public/docs` | Images, `openapi.yaml`, `skill.md` |
| `src` | Next.js app and components |
| `scripts` | Content checks that run in CI |

## Writing rules

See [CONTENT-STANDARD.md](CONTENT-STANDARD.md). In short: US English, one idea per paragraph, exact button labels in bold, and nothing the product does not do.

## Related

- [Affitor CLI](https://github.com/Affitor/cli)
- [Affitor SDK](https://github.com/Affitor/sdk)

## License

Documentation content in `content/` and `public/docs/` is licensed under [CC BY 4.0](LICENSE). Site code is licensed under [MIT](LICENSE-CODE). The Affitor name and logo are not covered by either license.

## Security

Do not open a public issue for a security problem. Use [Contact support](https://affitor.com/docs/help/contact) instead.
