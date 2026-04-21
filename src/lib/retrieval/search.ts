import { neon } from "@neondatabase/serverless";
import { embedQuery } from "@/lib/ingestion/embedder";
import type { ChunkMetadata } from "@/lib/ingestion/types";

const sql = neon(process.env.DATABASE_URL!);

export interface SearchResult {
  id: string;
  content: string;
  metadata: ChunkMetadata;
  similarity: number;
}

export async function searchChunks(
  query: string,
  topK = 5,
): Promise<SearchResult[]> {
  const embedding = await embedQuery(query);
  const vec = `[${embedding.join(",")}]`;
  const rows = await sql`
    SELECT id, content, metadata,
           1 - (embedding <=> ${vec}::vector) AS similarity
    FROM chunks
    ORDER BY embedding <=> ${vec}::vector
    LIMIT ${topK}
  `;
  return rows as SearchResult[];
}
