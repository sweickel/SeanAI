export type ChunkType =
  | 'role'
  | 'project'
  | 'skill'
  | 'achievement'
  | 'education'
  | 'bio'
  | 'recommendation'
  | 'interview_answer'
  | 'preference'

export type SourceType =
  | 'linkedin'
  | 'github'
  | 'resume'
  | 'interview'
  | 'freeform'

export type SenioritySignal = 'ic' | 'lead' | 'staff' | 'founding'
export type Scope = 'self' | 'team' | 'org' | 'company'
export type Domain = 'backend' | 'frontend' | 'infra' | 'ml/ai' | 'data' | 'mobile' | 'fullstack'
export type MetricType = 'perf' | 'scale' | 'cost' | 'time' | 'revenue'
export type QuestionCategory = 'behavioral' | 'technical' | 'motivation' | 'values' | 'opinion'

export interface ChunkMetadata {
  // Core — always present
  chunk_type: ChunkType
  source_type: SourceType
  recency_weight: number      // 0–1, computed from date_range
  confidence: number          // 0–1, how authoritative

  // Temporal — present when chunk maps to a time period
  date_range?: { start: string; end: string | null }
  is_current?: boolean
  tenure_months?: number

  // Domain
  domains?: Domain[]
  tech_stack?: string[]

  // Seniority
  seniority_signal?: SenioritySignal
  scope?: Scope

  // Impact
  has_metric?: boolean
  metric_type?: MetricType
  metric_raw?: string

  // Interview answer extension
  question_category?: QuestionCategory
  question_text?: string
  references_chunk_ids?: string[]
  answer_quality?: number

  // Source-specific passthrough (for raw fields, debugging)
  source_raw?: Record<string, string>
}

export interface Chunk {
  id: string                  // deterministic hash of source_id + content
  content: string             // text that gets embedded, ~400 tokens max
  source_id: string           // FK to source record
  metadata: ChunkMetadata
  created_at: Date
  version: number
}

export interface ChunkWithEmbedding extends Chunk {
  embedding: number[]
}
