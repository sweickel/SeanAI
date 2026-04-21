import type { Chunk, ChunkMetadata, SenioritySignal } from '../types'
import {
  deterministicId,
  computeRecencyWeight,
  computeTenureMonths,
  extractTechStack,
  inferDomains,
  parseCsvDate,
} from '../utils'

// ─── Shared helpers ────────────────────────────────────────────────────────

function baseChunk(
  sourceId: string,
  content: string,
  metadata: ChunkMetadata,
  version = 1,
): Chunk {
  return {
    id: deterministicId(sourceId, content),
    content,
    source_id: sourceId,
    metadata,
    created_at: new Date(),
    version,
  }
}

function inferSeniority(title: string): SenioritySignal {
  const t = title.toLowerCase()
  if (t.includes('staff') || t.includes('principal')) return 'staff'
  if (t.includes('lead') || t.includes('manager') || t.includes('head of')) return 'lead'
  if (t.includes('founder') || t.includes('co-founder') || t.includes('cto') || t.includes('vp')) return 'founding'
  return 'ic'
}

// ─── Positions ─────────────────────────────────────────────────────────────

export interface LinkedInPosition {
  'Company Name': string
  Title: string
  Description: string
  Location: string
  'Started On': string
  'Finished On': string
}

export function adaptPositions(rows: LinkedInPosition[], sourceId: string): Chunk[] {
  return rows.map(row => {
    const start = parseCsvDate(row['Started On'])
    const end = parseCsvDate(row['Finished On'])
    const isCurrent = !row['Finished On'] || row['Finished On'].toLowerCase() === 'present'

    const content = [
      `${row.Title} at ${row['Company Name']}`,
      row.Location ? `Location: ${row.Location}` : '',
      row.Description ?? '',
    ].filter(Boolean).join('\n').trim()

    const tech = extractTechStack(content)
    const domains = inferDomains(content)
    const seniority = inferSeniority(row.Title)
    const recency = computeRecencyWeight(start, end)
    const tenure = start ? computeTenureMonths(start, end) : undefined

    // Check for impact metrics in description
    const metricPatterns = [/\d+%/, /\$[\d,]+/, /\d+x/, /\d+ms/, /\d+k\b/i]
    const hasMetric = metricPatterns.some(p => p.test(row.Description ?? ''))

    const metadata: ChunkMetadata = {
      chunk_type: 'role',
      source_type: 'linkedin',
      recency_weight: recency,
      confidence: 1.0,
      date_range: start ? { start, end } : undefined,
      is_current: isCurrent,
      tenure_months: tenure,
      domains,
      tech_stack: tech,
      seniority_signal: seniority,
      scope: seniority === 'ic' ? 'self' : 'team',
      has_metric: hasMetric,
      source_raw: {
        company: row['Company Name'],
        title: row.Title,
        location: row.Location,
      },
    }

    return baseChunk(sourceId, content, metadata)
  })
}

// ─── Projects ──────────────────────────────────────────────────────────────

export interface LinkedInProject {
  Title: string
  Description: string
  Url: string
  'Started On': string
  'Finished On': string
}

export function adaptProjects(rows: LinkedInProject[], sourceId: string): Chunk[] {
  return rows.map(row => {
    const start = parseCsvDate(row['Started On'])
    const end = parseCsvDate(row['Finished On'])

    const content = [
      `Project: ${row.Title}`,
      row.Description ?? '',
      row.Url ? `URL: ${row.Url}` : '',
    ].filter(Boolean).join('\n').trim()

    const tech = extractTechStack(content)
    const domains = inferDomains(content)

    const metadata: ChunkMetadata = {
      chunk_type: 'project',
      source_type: 'linkedin',
      recency_weight: computeRecencyWeight(start, end),
      confidence: 1.0,
      date_range: start ? { start, end } : undefined,
      domains,
      tech_stack: tech,
      source_raw: { title: row.Title, url: row.Url },
    }

    return baseChunk(sourceId, content, metadata)
  })
}

// ─── Skills ────────────────────────────────────────────────────────────────

export interface LinkedInSkill {
  Name: string
}

/**
 * Skills are batched by inferred domain rather than one chunk per skill —
 * avoids polluting the vector store with hundreds of tiny single-word chunks.
 */
export function adaptSkills(rows: LinkedInSkill[], sourceId: string): Chunk[] {
  // Group by domain
  const byDomain = new Map<string, string[]>()

  for (const row of rows) {
    const domains = inferDomains(row.Name)
    const bucket = domains.length > 0 ? domains[0] : 'general'
    const existing = byDomain.get(bucket) ?? []
    byDomain.set(bucket, [...existing, row.Name])
  }

  return [...byDomain.entries()].map(([domain, skills]) => {
    const content = `Skills (${domain}): ${skills.join(', ')}`

    const metadata: ChunkMetadata = {
      chunk_type: 'skill',
      source_type: 'linkedin',
      recency_weight: 0.9,           // skills are generally current
      confidence: 0.8,               // self-reported
      domains: [domain as any],
      tech_stack: extractTechStack(content),
    }

    return baseChunk(sourceId, content, metadata)
  })
}

// ─── Recommendations ───────────────────────────────────────────────────────

export interface LinkedInRecommendation {
  'First Name': string
  'Last Name': string
  Company: string
  'Job Title': string
  Text: string
}

export function adaptRecommendations(rows: LinkedInRecommendation[], sourceId: string): Chunk[] {
  return rows.map(row => {
    const recommender = `${row['First Name']} ${row['Last Name']}`.trim()
    const content = [
      `Recommendation from ${recommender} (${row['Job Title']} at ${row.Company}):`,
      row.Text ?? '',
    ].filter(Boolean).join('\n').trim()

    const metadata: ChunkMetadata = {
      chunk_type: 'recommendation',
      source_type: 'linkedin',
      recency_weight: 0.7,
      confidence: 0.7,              // third-party — trustworthy but not your words
      domains: inferDomains(content),
      tech_stack: extractTechStack(content),
      source_raw: {
        recommender,
        recommender_title: row['Job Title'],
        recommender_company: row.Company,
      },
    }

    return baseChunk(sourceId, content, metadata)
  })
}

// ─── Education ─────────────────────────────────────────────────────────────

export interface LinkedInEducation {
  'School Name': string
  'Start Date': string
  'End Date': string
  Notes: string
  Degree: string
  Activities: string
}

export function adaptEducation(rows: LinkedInEducation[], sourceId: string): Chunk[] {
  return rows.map(row => {
    const start = parseCsvDate(row['Start Date'])
    const end = parseCsvDate(row['End Date'])

    const content = [
      `${row.Degree ? row.Degree + ' — ' : ''}${row['School Name']}`,
      row.Notes ?? '',
      row.Activities ? `Activities: ${row.Activities}` : '',
    ].filter(Boolean).join('\n').trim()

    const metadata: ChunkMetadata = {
      chunk_type: 'education',
      source_type: 'linkedin',
      recency_weight: computeRecencyWeight(start, end),
      confidence: 1.0,
      date_range: start ? { start, end } : undefined,
      source_raw: {
        school: row['School Name'],
        degree: row.Degree,
      },
    }

    return baseChunk(sourceId, content, metadata)
  })
}

// ─── Profile / Bio ─────────────────────────────────────────────────────────

export interface LinkedInProfile {
  'First Name': string
  'Last Name': string
  Headline: string
  Summary: string
  'Industry': string
  'Geo Location': string
}

export function adaptProfile(rows: LinkedInProfile[], sourceId: string): Chunk[] {
  const profile = rows[0]
  if (!profile) return []

  const chunks: Chunk[] = []

  // Headline chunk
  if (profile.Headline) {
    chunks.push(baseChunk(
      sourceId,
      `Professional headline: ${profile.Headline}`,
      {
        chunk_type: 'bio',
        source_type: 'linkedin',
        recency_weight: 1.0,
        confidence: 1.0,
        domains: inferDomains(profile.Headline),
      },
    ))
  }

  // Summary — split by paragraph for better retrieval granularity
  if (profile.Summary) {
    const paragraphs = profile.Summary.split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    for (const para of paragraphs) {
      chunks.push(baseChunk(
        sourceId,
        para,
        {
          chunk_type: 'bio',
          source_type: 'linkedin',
          recency_weight: 1.0,
          confidence: 1.0,
          domains: inferDomains(para),
          tech_stack: extractTechStack(para),
        },
      ))
    }
  }

  return chunks
}
