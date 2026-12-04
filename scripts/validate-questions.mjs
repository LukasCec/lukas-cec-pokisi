// Validates every src/data/weeks/week*.json with the same validator the app uses.
// Usage: npm run validate:questions   (Node >= 22.18 / 23.6 with TypeScript type stripping)
import { readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAll } from '../src/data/validate.ts'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'weeks')
const files = {}
let parseErrors = 0
for (const name of readdirSync(dir).filter((f) => /^week.*\.json$/.test(f)).sort()) {
  try {
    files[name] = JSON.parse(readFileSync(join(dir, name), 'utf8'))
  } catch (e) {
    console.error(`✗ ${name}: neplatný JSON – ${e.message}`)
    parseErrors++
  }
}
const { banks, issues } = validateAll(files)
for (const b of banks) {
  const types = {}
  for (const q of b.bank.questions) types[q.type] = (types[q.type] ?? 0) + 1
  console.log(`✓ ${b.file}: week ${b.bank.week}, ${b.bank.questions.length} otázok`, types)
}
for (const i of issues) console.error(`✗ ${i.file}${i.questionId ? ` [${i.questionId}]` : ''}: ${i.message}`)
if (issues.length || parseErrors) {
  console.error(`\nValidácia zlyhala: ${issues.length + parseErrors} problémov.`)
  process.exit(1)
}
console.log('\nVšetky súbory sú platné.')
