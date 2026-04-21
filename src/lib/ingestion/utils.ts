import { createHash } from 'crypto'
import type { Domain } from './types'

export function deterministicId(...parts: string[]): string {
  return createHash('sha256')
    .update(parts.join('::'))
    .digest('hex')
    .slice(0, 36)
}

/**
 * Decays linearly from 1.0 (current) to 0.2 (10+ years ago).
 * Floored at 0.2 so nothing fully disappears from retrieval.
 */
export function computeRecencyWeight(startDate: string | null, endDate: string | null): number {
  const referenceDate = endDate ? new Date(endDate) : new Date()
  if (isNaN(referenceDate.getTime())) return 0.5

  const yearsAgo = (Date.now() - referenceDate.getTime()) / (1000 * 60 * 60 * 24 * 365)
  return Math.max(0.2, 1.0 - yearsAgo / 10)
}

export function computeTenureMonths(start: string, end: string | null): number {
  const s = new Date(start)
  const e = end ? new Date(end) : new Date()
  if (isNaN(s.getTime())) return 0
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24 * 30))
}

const TECH_PATTERNS: Record<string, string[]> = {
  // Languages
  typescript: ['typescript', 'ts'],
  javascript: ['javascript', 'js', 'node', 'nodejs'],
  python: ['python', 'django', 'flask', 'fastapi'],
  rust: ['rust'],
  go: ['golang', ' go '],
  // Frontend
  react: ['react', 'nextjs', 'next.js', 'remix'],
  vue: ['vue', 'nuxt'],
  // Backend / infra
  postgres: ['postgres', 'postgresql', 'pgvector', 'supabase'],
  redis: ['redis', 'upstash'],
  docker: ['docker', 'kubernetes', 'k8s'],
  aws: ['aws', 'lambda', 'ec2', 's3', 'cloudfront'],
  vercel: ['vercel'],
  // AI / ML
  openai: ['openai', 'gpt', 'chatgpt'],
  anthropic: ['claude', 'anthropic'],
  langchain: ['langchain', 'llamaindex'],
}

export function extractTechStack(text: string): string[] {
  const lower = text.toLowerCase()
  const found = new Set<string>()
  for (const [tech, patterns] of Object.entries(TECH_PATTERNS)) {
    if (patterns.some(p => lower.includes(p))) found.add(tech)
  }
  return [...found]
}

const DOMAIN_SIGNALS: Record<Domain, string[]> = {
  backend:  ['api', 'server', 'database', 'backend', 'microservice', 'rest', 'graphql', 'grpc'],
  frontend: ['ui', 'frontend', 'react', 'css', 'design system', 'component', 'nextjs'],
  infra:    ['devops', 'ci/cd', 'kubernetes', 'docker', 'terraform', 'infrastructure', 'aws', 'gcp'],
  'ml/ai':  ['machine learning', 'ai', 'llm', 'model', 'embedding', 'rag', 'fine-tun', 'neural'],
  data:     ['data pipeline', 'etl', 'analytics', 'warehouse', 'spark', 'dbt', 'bigquery'],
  mobile:   ['ios', 'android', 'react native', 'flutter', 'swift', 'kotlin'],
  fullstack: ['full stack', 'fullstack', 'full-stack'],
}

export function inferDomains(text: string): Domain[] {
  const lower = text.toLowerCase()
  return (Object.entries(DOMAIN_SIGNALS) as [Domain, string[]][])
    .filter(([, signals]) => signals.some(s => lower.includes(s)))
    .map(([domain]) => domain)
}

export function parseCsvDate(raw: string | undefined): string | null {
  if (!raw || raw.trim() === '' || raw.toLowerCase() === 'present') return null
  // LinkedIn exports dates as "Jan 2020" or "2020-01-01"
  const d = new Date(raw)
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}
