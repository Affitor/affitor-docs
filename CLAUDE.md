# Writing Affitor documentation

Read [the publishing standards](CONTENT-STANDARD.md#publishing-standards) before editing. Write US English for brands, partners and developers.

- Start with the reader’s goal. Explain prerequisites and permissions, give the steps in order and include a way to check the result.
- Use the product’s exact button labels in bold. Match field names, casing, HTTP statuses and units to the supported API or CLI.
- Document only available behavior. Check the released product, public API specification and current terms. Ask a maintainer when those sources disagree.
- Use synthetic examples, placeholder keys and screenshots without personal data. Separate test results from real transactions.
- Keep one canonical answer for each task. Link to it from related pages and preserve published section IDs.
- Put documentation in `content/docs/`. Use `/docs/` for page and image links, `/blog/` for posts and `/changelog/` for release notes. For example, `content/docs/api/errors.mdx` publishes at `/docs/api/errors` with a Markdown version at `/docs/api/errors.md`.
- Limit community pull requests to `content/`. Changes to pricing, payouts and terms require the Affitor team.
- Before proposing a change, run `npm run build`, `npm run check:publishing` and the checks in [the CI workflow](.github/workflows/agent-surface.yml). Check links, Markdown output, code samples and the mobile layout.
