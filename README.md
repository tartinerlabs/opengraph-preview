# Open Graph Preview

![Open Graph Preview](marketing/marquee-tile-1400x560.png)

Browser extension that reads the current tab’s Open Graph tags and previews the standalone `og:image`, plus how it would look on X, Facebook, LinkedIn, Slack, Discord, WhatsApp, Telegram, and Reddit. Checks and Raw tags sit below every preview: Raw tags lists the live values, and Checks names crawler-invisible tags.

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/open-graph-preview/ghhcmcnbmmjbpjkccjbfionakfighmbn)**

Unlike websites such as metatags.io, this works on **localhost** — it reads the HTML already rendered in the tab, including Next.js `opengraph-image` / `generateMetadata` output.

<p>
  <img alt="X card preview" src="marketing/screenshot-x.png" width="49%" />
  <img alt="Tag checks flagging broken tags" src="marketing/screenshot-tags.png" width="49%" />
</p>

## Develop

```bash
pnpm install
pnpm dev
```

Load the unpacked extension from `.output/chrome-mv3-dev` (Chrome) or run `pnpm dev:firefox`. Open a local Next.js route (or any page with OG tags) and click the toolbar icon.

Permissions are `activeTab` and `scripting` only. Browser-internal pages (`chrome://`, the Web Store) cannot be inspected.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm dev:firefox` | WXT dev server → `.output/chrome-mv3-dev` |
| `pnpm build` / `pnpm build:firefox` | Production bundle |
| `pnpm zip` / `pnpm zip:firefox` | Store-ready archive in `.output/` |
| `pnpm check` / `pnpm format` | Biome lint + format (check / write) |
| `pnpm compile` | `tsc --noEmit` |
| `pnpm test` | Vitest suite |

CI runs `check`, `test`, `compile`, and `build` — run all four before opening a pull request.

Merging a conventional commit to `main` (`feat:`, `fix:`, or `BREAKING CHANGE`) versions the extension after CI succeeds, zips the Chrome build, and submits it to the Chrome Web Store. Chrome publishes it after review. See [AGENTS.md](AGENTS.md) for the required GitHub variables and secrets. Do not push version tags by hand.

## Layout

The extension is a single popup entrypoint (no background or content script). Everything lives in `entrypoints/popup/`:

- `use-open-graph-preview.ts` — queries the active tab and injects the extractor via `browser.scripting.executeScript`
- `extract-open-graph.ts` — the injected, self-contained reader plus pure URL helpers; returns og vs twitter provenance, `twitter:card`, `theme-color`, and source-vs-live tag diffs (unit-tested)
- `evaluate-checks.ts` — ship/no-ship checks over those tags (unit-tested)
- `check-platforms.ts` — which checks change which platform card; drives the rail status marks (unit-tested)
- `app.tsx`, `popup-header.tsx`, `preview-tabs.tsx`, `platform-previews.tsx`, `preview-image.tsx` — UI states and one component per platform surface; the platforms (Image, X, Facebook, LinkedIn, Slack, Discord, WhatsApp, Telegram, Reddit) sit in a rail left of the card, with Checks and Raw tags below

`marketing/` holds the finished Chrome Web Store artwork and is not part of the extension bundle. `.wxt/` and `.output/` are generated.

## Contributing

See [AGENTS.md](AGENTS.md) for structure, coding style, and commit conventions (Conventional Commits, enforced by commitlint). It also covers architecture and design context for AI coding agents.
