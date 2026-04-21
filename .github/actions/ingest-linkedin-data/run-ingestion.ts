#!/usr/bin/env tsx
// Runs the full LinkedIn ingestion pipeline from a zip file.
// In CI: called by ingest-linkedin-data.yaml after extracting the export zip.
// Locally: set LINKEDIN_ZIP_PATH and DATABASE_URL + OPENAI_API_KEY env vars.

import { readFileSync } from 'fs'
import { join } from 'path'
import JSZip from 'jszip'
import { parse } from 'csv-parse/sync'
import { randomUUID } from 'crypto'
import {
  adaptPositions,
  adaptProjects,
  adaptSkills,
  adaptRecommendations,
  adaptEducation,
  adaptProfile,
} from '../../../src/lib/ingestion/adapters/linkedin'
import { embedChunks } from '../../../src/lib/ingestion/embedder'
import { upsertSource, upsertChunks } from '../../../src/lib/db/upsert'
import type { Chunk } from '../../../src/lib/ingestion/types'

const FORCE_REEMBED = process.env.FORCE_REEMBED === 'true'
const ZIP_PATH = process.env.LINKEDIN_ZIP_PATH ?? join(process.cwd(), 'exports', 'linkedin-export.zip')

const CSV_ADAPTERS = {
  'Positions.csv': adaptPositions,
  'Projects.csv': adaptProjects,
  'Skills.csv': adaptSkills,
  'Recommendations.csv': adaptRecommendations,
  'Education.csv': adaptEducation,
  'Profile.csv': adaptProfile,
} as const

console.log(`\n── LinkedIn ingestion ──────────────────────────────`)
console.log(`Force re-embed: ${FORCE_REEMBED}`)
console.log(`Reading zip:    ${ZIP_PATH}`)

const zipBuffer = readFileSync(ZIP_PATH)
const zip = await JSZip.loadAsync(zipBuffer)
const sourceId = randomUUID()
const allChunks: Chunk[] = []
const breakdown: Record<string, number> = {}

for (const [filename, adapter] of Object.entries(CSV_ADAPTERS)) {
  const zipFile = Object.values(zip.files).find(f => f.name.endsWith(filename))

  if (!zipFile) {
    console.log(`  skip  ${filename} (not found in zip)`)
    continue
  }

  const csvText = await zipFile.async('text')
  const rows = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  })

  const chunks = (adapter as (rows: unknown[], sourceId: string) => Chunk[])(rows, sourceId)
  breakdown[filename] = chunks.length
  allChunks.push(...chunks)
  console.log(`  ✓  ${filename}: ${rows.length} rows → ${chunks.length} chunks`)
}

if (allChunks.length === 0) {
  console.error('\nNo chunks produced — aborting.')
  process.exit(1)
}

console.log(`\nEmbedding ${allChunks.length} chunks...`)
const chunksWithEmbeddings = await embedChunks(allChunks)

console.log(`Upserting to Postgres...`)
await upsertSource(sourceId, 'linkedin', `LinkedIn import ${new Date().toISOString().slice(0, 10)}`)
await upsertChunks(chunksWithEmbeddings)

console.log(`\n── Done ────────────────────────────────────────────`)
console.log(`Source ID : ${sourceId}`)
console.log(`Chunks    : ${allChunks.length}`)
for (const [file, count] of Object.entries(breakdown)) {
  console.log(`  ${file.padEnd(24)} ${count}`)
}
