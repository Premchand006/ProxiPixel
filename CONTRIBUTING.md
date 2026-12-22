# Contributing to ProxiPixel

Thanks for helping. This guide covers setting up the project, the checks a change must
pass, and how to open a pull request.

## Ground rules

- **Media never leaves the browser.** A change must not upload, proxy or log the contents
  of a user's file. Server code may store metadata only.
- **No CDNs at runtime.** Add new libraries as pinned npm dependencies. If a library ships
  wasm or worker files, vendor them through `tools/vendor-assets.mjs` so they are served
  from the app's own origin.
- **Every tool works signed out.** Accounts add history, presets and storage, never access
  to a tool.

## Setup

You need Node.js 22.12 or later and pnpm 10.

```bash
pnpm install          # also vendors runtime assets into public/vendor
cp .env.example .env.local
pnpm dev
```

The tools work without any environment variables. Supabase is needed only for accounts;
see [Database setup](./README.md#database-setup-optional) in the README.

## Before you open a pull request

```bash
pnpm verify           # typecheck, lint, unit tests and production build
pnpm format:check     # Prettier
pnpm test:e2e         # Playwright, for UI or engine changes
```

- Add or update unit tests in `tests/` for any change to `lib/engine`, `lib/docs` or
  `server/`.
- Add a Playwright case in `e2e/` for a new tool, format or user flow. Put sample files in
  `e2e/fixtures/`.
- If you change `db/schema.ts`, run `pnpm drizzle:generate` and commit the migration.
- Add a line under **Unreleased** in [CHANGELOG.md](./CHANGELOG.md) for any change a user
  would notice.

## Branches and commits

- Branch from `main` with a prefix that says what the change is: `feature/`, `fix/`,
  `chore/`, `docs/`, `test/` or `ci/`.
- Write commit subjects in the imperative mood and describe the effect, for example
  "Keep EXIF orientation for PNG and WebP".
- Keep a pull request to one change. A refactor and a feature are two pull requests.

## Reporting bugs and requesting features

Use the issue templates. For a conversion bug, attach the input file if you can share it,
or describe its format, size and where it came from.

Do not report security vulnerabilities in a public issue. Follow
[SECURITY.md](./SECURITY.md) instead.

## License

By contributing, you agree that your contributions are released under the
[MIT License](./LICENSE).
