// Validates every question bank (src/data/questions/{exam,general,additional}/week*.json) with the same
// validator the app uses, incl. cross-bank ID uniqueness, and prints counts per category.
// Usage: npm run validate:questions   (Node >= 22.18 / 23.6 with TypeScript type stripping)
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAll } from '../src/data/validate.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'questions')
const files = {}
let parseErrors = 0
for (const folder of ['exam', 'general', 'additional']) {
  const dir = join(root, folder)
  if (!existsSync(dir)) continue
  for (const name of readdirSync(dir).filter((f) => /^week.*\.json$/.test(f)).sort()) {
    try {
      files[`${folder}/${name}`] = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    } catch (e) {
      console.error(`✗ ${folder}/${name}: neplatný JSON – ${e.message}`)
      parseErrors++
    }
  }
}
const { banks, issues } = validateAll(files)
const totals = { exam: 0, general: 0, additional: 0 }
for (const b of banks) {
  const types = {}
  for (const q of b.bank.questions) types[q.type] = (types[q.type] ?? 0) + 1
  totals[b.file.split('/')[0]] += b.bank.questions.length
  console.log(`✓ ${b.file}: week ${b.bank.week}, ${b.bank.questions.length} otázok`, types)
}
for (const i of issues) console.error(`✗ ${i.file}${i.questionId ? ` [${i.questionId}]` : ''}: ${i.message}`)
console.log(`\nExam Practice: ${totals.exam} · General Knowledge: ${totals.general} · All Questions: ${totals.exam + totals.general} · Ďalšie testy: ${totals.additional}`)
if (issues.length || parseErrors) {
  console.error(`\nValidácia zlyhala: ${issues.length + parseErrors} problémov.`)
  process.exit(1)
}
console.log('Všetky súbory sú platné.')
