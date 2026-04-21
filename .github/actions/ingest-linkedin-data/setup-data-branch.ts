#!/usr/bin/env tsx
// Run once to create the long-lived `data` branch with the exports/ folder.
// After that, pushing a zip to exports/ on that branch triggers ingestion.
// Usage: npx tsx .github/actions/ingest-linkedin-data/setup-data-branch.ts

import { execSync } from 'child_process'
import { mkdirSync, writeFileSync } from 'fs'

function run(cmd: string): string {
  console.log(`  $ ${cmd}`)
  return execSync(cmd, { encoding: 'utf8' }).trim()
}

const currentBranch = run('git branch --show-current')
console.log(`Current branch: ${currentBranch}\n`)

const branches = run('git branch -a')
if (branches.includes('data')) {
  console.log('`data` branch already exists — skipping creation.')
} else {
  console.log('Creating orphan `data` branch...')
  run('git checkout --orphan data')
  run('git rm -rf . --quiet')
  mkdirSync('exports', { recursive: true })
  writeFileSync('exports/.gitkeep', '')
  writeFileSync(
    'README.md',
    [
      '# data branch',
      '',
      'This branch holds raw data exports for ingestion.',
      'It has no shared history with `main`.',
      '',
      '## To trigger ingestion',
      '',
      '```bash',
      'git checkout data',
      'cp ~/Downloads/Basic_LinkedInDataExport_*.zip exports/linkedin-export.zip',
      'git add exports/linkedin-export.zip',
      'git commit -m "chore: update linkedin export"',
      'git push origin data',
      '```',
      '',
      'The GitHub Action fires automatically on push.',
    ].join('\n'),
  )
  run('git add -A')
  run('git commit -m "chore: init data branch"')
  run('git push origin data')
  console.log('\n`data` branch created and pushed.')
}

run(`git checkout ${currentBranch}`)

console.log(`
────────────────────────────────────────────────
  Setup complete.

  To update your LinkedIn data in future:

    git checkout data
    cp ~/Downloads/Basic_LinkedInDataExport_*.zip exports/linkedin-export.zip
    git add exports/linkedin-export.zip
    git commit -m "chore: update linkedin export $(date +%Y-%m)"
    git push origin data
    git checkout main

  The GitHub Action will fire automatically.
────────────────────────────────────────────────
`)
