# Pinguer website

Official website and developer playground for the [Pinguer programming language](https://github.com/Peixotou/pinguer). The public site is designed for `https://pinguer.com.br` and builds to static files for Cloudflare Pages.

The compiler is currently `0.1.0-dev` pre-alpha. Its lexer, parser, syntax tree, source manager, and diagnostics exist, but compilation and program execution do not. The browser playground does not pretend to run a compiler. Its editor, documentation search, and snippet sharing work locally; compiler operations remain unavailable until a real browser or isolated service integration exists.

## Local development

Use Node.js 22.23.4 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The site uses Astro for static pages, React for the playground, TypeScript in strict mode, and Monaco for editing. Documentation is imported as plain text from a pinned compiler commit and rendered with HTML sanitization. No upstream MDX is executed. The original compiler repository is never modified by the website build.

## Verification

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

GitHub Actions runs these checks on pushes to `main` and pull requests.

## Synchronize compiler documentation

The compiler repository is the source of truth. `pnpm docs:sync` imports only the script's allowlisted public files from a full Git commit SHA, validates them, and records their hashes in `src/data/upstream/manifest.json`.

```sh
pnpm docs:sync
```

To update to a reviewed compiler revision, set `PINGUER_REVISION` to its full 40-character commit SHA before running the command. Review the resulting documentation, status claims, and diff before committing. The default revision is pinned in `scripts/sync-docs.mjs`; change that value in the same commit as the imported files so later syncs are reproducible. The optional `PINGUER_SOURCE_DIR` can point to a local read-only compiler checkout at the same revision.

## Cloudflare Pages

The project is ready for a Git-connected static Pages deployment. A Cloudflare account owner must finish these steps in the dashboard:

1. Open **Workers & Pages → Create application → Pages → Import an existing Git repository**.
2. Select `Peixotou/pinguer-website` and set production branch to `main`.
3. Set build command to `pnpm build` and output directory to `dist`.
4. Set build environment variable `PNPM_VERSION=11.25.0`. The committed `.node-version` pins Node.js 22.23.4.
5. Deploy, verify the generated `*.pages.dev` URL, then add `pinguer.com.br` under the Pages project's **Custom domains**.

Cloudflare requires an apex domain such as `pinguer.com.br` to be a zone in the same account as the Pages project. Review the existing zone and DNS configuration before connecting it. This repository does not change DNS or nameservers. The site uses canonical production URLs, so preview deployments should be kept out of search indexing.

## Compiler integration

The playground's compiler boundary is intentionally closed until a real integration is available. The upstream CLI currently supports `help`, `version`, `debug tokens`, and `debug ast` on local files; it has no browser API or WebAssembly build. A future integration can expose version and capability discovery, then tokenization and AST generation in a Web Worker or isolated service. Native execution would require strict CPU, memory, time, process, output, file, and network isolation.

## License

The imported compiler documents, examples, and unmodified official logo are from [Peixotou/pinguer](https://github.com/Peixotou/pinguer), licensed under Apache-2.0. See the included upstream license and manifest for provenance.
