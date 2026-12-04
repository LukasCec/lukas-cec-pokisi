// Validates every study notes file (src/data/notes/week*.json) against the notes contract
// (src/data/validateNotes.ts): structure, unique section/block IDs, asset references,
// PNG data URIs and table row/header cell counts.
// Usage: npm run validate:notes   (Node >= 22.18 / 23.6 with TypeScript type stripping)
import { readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateNotes } from '../src/data/validateNotes.ts'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'notes')
let failed = 0
for (const name of readdirSync(dir).filter((f) => /^week.*\.json$/.test(f)).sort()) {
  let raw
  try {
    raw = JSON.parse(readFileSync(join(dir, name), 'utf8'))
  } catch (e) {
    console.error(`✗ ${name}: neplatný JSON – ${e.message}`)
    failed++
    continue
  }
  const { issues, stats } = validateNotes(raw, name)
  if (issues.length) {
    failed += issues.length
    for (const i of issues) console.error(`✗ ${name} ${i.path}: ${i.message}`)
  } else {
    console.log(`✓ ${name}: week ${raw.week}, ${stats.sections} sekcií, obrázky ${stats.figures}/${stats.assets}`, stats.blocks)
  }
}
if (failed) {
  console.error(`\nValidácia poznámok zlyhala: ${failed} problémov.`)
  process.exit(1)
}
console.log('\nVšetky poznámky sú platné.')
