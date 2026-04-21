# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

SeanAI is a personal AI assistant that ingests professional history (LinkedIn exports, eventually GitHub, resume, etc.), chunks it into semantically rich units, embeds it via OpenAI, and stores it in Postgres with pgvector for retrieval. The end goal is a queryable knowledge base of professional experience that can answer questions, generate interview answers, etc.

## Commands

```bash
pnpm dev              # start dev server
pnpm build            # production build
pnpm lint             # ESLint
pnpm format           # Prettier (write)
pnpm format:check     # Prettier (CI check)
pnpm test             # Vitest (single run)
pnpm test:watch       # Vitest (watch mode)
npx drizzle-kit push  # push schema to DB (reads .env.local)
```

Env vars required: `OPENAI_API_KEY`, `DATABASE_URL` (Postgres with pgvector). See [src/app/.env.example](src/app/.env.example).

## Architecture

### Ingestion pipeline

`FormData (zip)` → server action ([src/app/actions/ingest-linkedin.ts](src/app/actions/ingest-linkedin.ts)) → unzip + CSV parse → per-file adapter (`src/lib/ingestion/adapters/`) → `Chunk[]` → OpenAI batch embed ([src/lib/ingestion/embedder.ts](src/lib/ingestion/embedder.ts)) → upsert to Postgres ([src/lib/db/upsert.ts](src/lib/db/upsert.ts))

The `CSV_ADAPTERS` map in the server action routes each LinkedIn CSV filename to its adapter function. Adding a new source means adding an adapter and a new server action (or extending the existing one).

**Current build status:** The adapter layer (`src/lib/ingestion/adapters/linkedin.ts`), embedder, and upsert are implemented. The server action and admin UI (`/admin`) have not been built yet — the pipeline is not wired end-to-end.

### Data model

Two tables: `sources` (one row per import) and `chunks` (many rows per source, FK with cascade delete). The `chunks.embedding` column is stored as `text` in Drizzle but is actually `vector(1536)` — this type and the HNSW index are managed via raw SQL outside Drizzle migrations. See schema comments in [src/lib/db/schema.ts](src/lib/db/schema.ts).

Chunk IDs are deterministic hashes of `source_id + content`, enabling idempotent upserts.

### ChunkMetadata schema

Defined in [src/lib/ingestion/types.ts](src/lib/ingestion/types.ts). Rich metadata including `chunk_type`, `source_type`, `recency_weight` (0–1), `confidence` (0–1), domain/tech/seniority signals, and impact metrics. This metadata is stored as `jsonb` with a GIN index for fast filtering.

## Standards

### Git branch naming

Format: `<type>/<short-description>` using kebab-case description.

| Type | Use |
|------|-----|
| `feat/` | New feature or capability |
| `fix/` | Bug fix |
| `chore/` | Deps, config, tooling, non-functional changes |
| `data/` | Reserved — LinkedIn/export data only (triggers ingestion CI) |
| `refactor/` | Code restructuring without behavior change |
| `test/` | Adding or updating tests only |

Examples: `feat/github-adapter`, `fix/upsert-dedup`, `chore/upgrade-drizzle`

Never commit application code directly to `data` — it exists solely to trigger the ingestion workflow via `exports/*.zip` pushes.

### Formatting

Prettier is configured in `.prettierrc.json` (100-char print width, double quotes, trailing commas, Tailwind class sorting). Run `pnpm format` before committing. CI checks with `pnpm format:check`.

Do not disable Prettier for blocks of code without a comment explaining why.

### Testing

Vitest is the test runner. Test files live alongside source as `*.test.ts` / `*.test.tsx`.

- Unit-test pure logic in `src/lib/` (adapters, embedder utilities, chunk ID hashing).
- Do not unit-test Next.js server actions — integration-test those against a real DB if needed.
- Do not mock the database in tests; use a real test DB or skip DB tests with `.skip` and a TODO.
- Coverage is collected only for `src/lib/**`.

### TypeScript

- `strict: true` is enforced — no `@ts-ignore`, no `as any`.
- Use the `@/*` path alias (maps to `src/*`) — never use relative `../../` imports that cross module boundaries.

### React / Next.js component rules

- Default to Server Components. Add `"use client"` only when the component genuinely needs browser APIs, event handlers, or React state/effects.
- Keep `"use client"` components thin — move data fetching and business logic into Server Components or `src/lib/`.
- AI/OpenAI calls belong in `src/lib/` or server actions only — never in client components.

### Ingestion pipeline rules

- Each new data source (GitHub, resume, etc.) gets its own adapter file in `src/lib/ingestion/adapters/`. Do not add parsing logic inline in server actions.
- Adapters must return `Chunk[]` and nothing else — no DB or network calls inside adapters.
- All embedding goes through `src/lib/ingestion/embedder.ts` — do not call the OpenAI embeddings API directly elsewhere.

## Working style

- **Plan before code** — for any non-trivial task, outline the approach and confirm with the user before writing code. Use `EnterPlanMode` for complex multi-file changes.
- **Model economy** — use `claude-haiku-4-5-20251001` for simple/mechanical tasks (formatting, boilerplate, search), `claude-sonnet-4-6` for standard tasks, and `claude-opus-4-7` only when reasoning depth genuinely requires it.
- **Suggest new skills** — after completing a task, if you notice a reusable pattern or workflow that could be captured as a skill (e.g., a multi-step deploy, a DB migration flow, a code review checklist), suggest it to the user with a one-line description of what the skill would do.

## Key gotchas

- **pgvector not managed by Drizzle** — after `drizzle-kit push`, run the two raw SQL statements in [src/lib/db/schema.ts](src/lib/db/schema.ts) to cast `embedding` to `vector(1536)` and create the HNSW index.
- **drizzle.config.ts schema path is wrong** — it points to `src/app/lib/db/schema.ts` but the actual file is `src/lib/db/schema.ts`. Fix before running migrations.
- **LinkedIn zip nesting** — CSVs may be at the zip root or inside a folder; the server action handles both with a fallback find.
- **CI ingestion scripts missing** — `.github/workflows/update-linkedin.yaml` references `scripts/run-ingestion.mjs` and `scripts/report-ingestion.mjs` which don't exist yet. The workflow will fail until these are created.
- **Next.js 16** — has breaking changes vs. older versions. Read `node_modules/next/dist/docs/` before writing Next.js-specific code.