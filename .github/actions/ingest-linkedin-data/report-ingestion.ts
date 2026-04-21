#!/usr/bin/env tsx
// Prints a post-ingestion summary from Postgres.
// Called by ingest-linkedin-data.yaml after run-ingestion.ts (always runs).

import { db } from '../../../src/lib/db/client'
import { sources, chunks } from '../../../src/lib/db/schema'
import { desc, eq, sql } from 'drizzle-orm'

const latestSource = await db
  .select()
  .from(sources)
  .where(eq(sources.type, 'linkedin'))
  .orderBy(desc(sources.imported_at))
  .limit(1)
  .then(rows => rows[0])

if (!latestSource) {
  console.log('No linkedin source found in DB — ingestion may have failed.')
  process.exit(0)
}

const chunkCounts = await db
  .select({
    chunk_type: sql<string>`metadata->>'chunk_type'`,
    count: sql<number>`count(*)::int`,
  })
  .from(chunks)
  .where(eq(chunks.source_id, latestSource.id))
  .groupBy(sql`metadata->>'chunk_type'`)

const total = chunkCounts.reduce((sum, r) => sum + r.count, 0)

console.log(`\n── Ingestion report ────────────────────────────────`)
console.log(`Source    : ${latestSource.label}`)
console.log(`Source ID : ${latestSource.id}`)
console.log(`Imported  : ${latestSource.imported_at.toISOString()}`)
console.log(`Total chunks: ${total}`)
console.log(``)
for (const { chunk_type, count } of chunkCounts.sort((a, b) => b.count - a.count)) {
  console.log(`  ${(chunk_type ?? 'unknown').padEnd(20)} ${count}`)
}
console.log(`────────────────────────────────────────────────────`)
