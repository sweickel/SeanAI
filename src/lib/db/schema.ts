import { pgTable, text, timestamp, integer, jsonb, index } from 'drizzle-orm/pg-core'

// Custom pgvector column type
// Requires: CREATE EXTENSION IF NOT EXISTS vector;
function vector(name: string, dimensions: number) {
  return {
    name,
    dataType: 'custom',
    columnType: 'PgCustomColumn',
    getSQLType: () => `vector(${dimensions})`,
  } as any
}

export const sources = pgTable('sources', {
  id:         text('id').primaryKey(),
  type:       text('type').notNull(),              // 'linkedin' | 'github' | etc.
  label:      text('label').notNull(),             // human-readable, e.g. "LinkedIn export 2024-01"
  imported_at: timestamp('imported_at').notNull().defaultNow(),
  raw_file:   text('raw_file'),                    // optional: original filename
})

export const chunks = pgTable('chunks', {
  id:         text('id').primaryKey(),
  content:    text('content').notNull(),
  source_id:  text('source_id').notNull().references(() => sources.id, { onDelete: 'cascade' }),
  metadata:   jsonb('metadata').notNull(),
  created_at: timestamp('created_at').notNull().defaultNow(),
  version:    integer('version').notNull().default(1),

  // pgvector column — stored as text type in Drizzle, cast handled in queries
  embedding:  text('embedding'),
}, (table) => ({
  // GIN index for fast jsonb metadata queries
  metadataIdx: index('chunks_metadata_idx').using('gin', table.metadata),
  sourceIdx:   index('chunks_source_idx').on(table.source_id),
}))

// Run this SQL migration separately to add the vector column and HNSW index:
//
// ALTER TABLE chunks ALTER COLUMN embedding TYPE vector(1536) USING embedding::vector;
// CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
//
// The HNSW index makes approximate nearest-neighbor search fast at scale.
// For < 100k chunks, a flat ivfflat index is fine too:
// CREATE INDEX ON chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

export type Source = typeof sources.$inferSelect
export type NewSource = typeof sources.$inferInsert
export type ChunkRow = typeof chunks.$inferSelect
export type NewChunkRow = typeof chunks.$inferInsert
