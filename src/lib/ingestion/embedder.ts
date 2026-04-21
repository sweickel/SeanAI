import OpenAI from 'openai'
import type { Chunk, ChunkWithEmbedding } from './types'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const BATCH_SIZE = 100  // OpenAI allows up to 2048 inputs but 100 keeps latency sane

export async function embedChunks(chunks: Chunk[]): Promise<ChunkWithEmbedding[]> {
  const results: ChunkWithEmbedding[] = []

  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    if (i > 0) await new Promise(r => setTimeout(r, 500))
    const batch = chunks.slice(i, i + BATCH_SIZE)
    const texts = batch.map(c => c.content)

    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: texts,
      dimensions: 1536,
    })

    for (let j = 0; j < batch.length; j++) {
      results.push({
        ...batch[j],
        embedding: response.data[j].embedding,
      })
    }
  }

  return results
}

export async function embedQuery(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
    dimensions: 1536,
  })
  return response.data[0].embedding
}
