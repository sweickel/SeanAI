# LinkedIn ingestion pipeline

## Dependencies to add

```bash
npm install jszip csv-parse openai drizzle-orm @neondatabase/serverless
npm install -D drizzle-kit
```

## Environment variables

```bash
# .env.local
OPENAI_API_KEY=sk-...
DATABASE_URL=postgresql://...   # Neon, Supabase, or self-hosted Postgres with pgvector
```

## Database setup

Run once to enable pgvector and create the schema:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

Then run Drizzle migrations:

```bash
npx drizzle-kit push
```

Then add the vector column type and HNSW index (Drizzle doesn't manage custom types):

```sql
ALTER TABLE chunks ALTER COLUMN embedding TYPE vector(1536)
  USING embedding::vector;

CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
```

## File structure

```
src/
  app/
    actions/
      ingest-linkedin.ts      ← Server action entry point
  components/
    LinkedInIngestionForm.tsx ← Upload UI
  lib/
    db/
      schema.ts               ← Drizzle schema (chunks + sources tables)
      client.ts               ← Drizzle client (create this — see below)
      upsert.ts               ← Upsert helpers
    ingestion/
      types.ts                ← Chunk, ChunkMetadata, all enums
      utils.ts                ← Hashing, recency weight, tech extraction
      embedder.ts             ← OpenAI batch embedding
      adapters/
        linkedin.ts           ← Per-CSV adapters
```

## Create src/lib/db/client.ts

```typescript
import { drizzle } from 'drizzle-orm/neon-http'
import { neon } from '@neondatabase/serverless'
import * as schema from './schema'

const sql = neon(process.env.DATABASE_URL!)
export const db = drizzle(sql, { schema })
```

## Usage in a page

```tsx
import { LinkedInIngestionForm } from '@/components/LinkedInIngestionForm'

export default function AdminPage() {
  return (
    <main>
      <LinkedInIngestionForm />
    </main>
  )
}
```

## What gets chunked

| CSV file            | Chunk type       | Notes                                    |
|---------------------|------------------|------------------------------------------|
| Positions.csv       | role             | 1 chunk per job, seniority inferred      |
| Projects.csv        | project          | 1 chunk per project                      |
| Skills.csv          | skill            | Batched by domain (not 1 per skill)      |
| Recommendations.csv | recommendation   | confidence: 0.7 (third-party)           |
| Education.csv       | education        | 1 chunk per institution                  |
| Profile.csv         | bio              | Headline + 1 chunk per summary paragraph |

## Adding a new source later

1. Create `src/lib/ingestion/adapters/your-source.ts`
2. Export adapter functions that return `Chunk[]`
3. Create a new server action (or extend the existing one)
4. The metadata schema handles new source types via `source_type` enum + `jsonb` extras
