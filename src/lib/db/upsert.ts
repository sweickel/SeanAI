import { db } from './client'
import { chunks, sources } from './schema'
import { sql } from 'drizzle-orm'
import type { ChunkWithEmbedding } from '../ingestion/types'

export async function upsertSource(id: string, type: string, label: string, rawFile?: string) {
  await db.insert(sources).values({ id, type, label, raw_file: rawFile })
    .onConflictDoUpdate({
      target: sources.id,
      set: { label, imported_at: new Date(), raw_file: rawFile },
    })
}

export async function upsertChunks(items: ChunkWithEmbedding[]): Promise<void> {
  if (items.length === 0) return

  // Batch into groups of 50 for insert performance
  const BATCH = 50
  for (let i = 0; i < items.length; i += BATCH) {
    const batch = items.slice(i, i + BATCH)

    const rows = batch.map(c => ({
      id:        c.id,
      content:   c.content,
      source_id: c.source_id,
      metadata:  c.metadata,
      created_at: c.created_at,
      version:   c.version,
      // Cast the JS number[] to a Postgres vector literal string
      embedding: `[${c.embedding.join(',')}]`,
    }))

    await db.insert(chunks).values(rows).onConflictDoUpdate({
      target: chunks.id,
      set: {
        content:   sql`excluded.content`,
        metadata:  sql`excluded.metadata`,
        embedding: sql`excluded.embedding`,
        version:   sql`${chunks.version} + 1`,
      },
    })
  }
}
