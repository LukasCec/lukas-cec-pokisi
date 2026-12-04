import { Download, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useStore } from '../app/StoreProvider'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { PageHeader, Panel } from '../components/ui/Panel'
import { DEFAULT_SETTINGS, parseBackup, STORAGE_VERSION, type Backup } from '../lib/storage'
import type { Settings as SettingsT, Theme } from '../types/session'

function Radio<T extends string>({ name, value, current, onChange, children }: { name: string; value: T; current: T; onChange: (v: T) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onChange(value)} className="mt-1 h-4 w-4 accent-indigo-600" />
      <span className="text-sm">{children}</span>
    </label>
  )
}

function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600" />
      <span className="text-sm">{children}</span>
    </label>
  )
}

type Pending = null | 'progress' | 'saved' | 'all' | { backup: Backup }

export function Settings() {
  const { state, dispatch } = useStore()
  const s = state.settings
  const set = (patch: Partial<SettingsT>) => dispatch({ type: 'setSettings', patch })
  const [pending, setPending] = useState<Pending>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportBackup = () => {
    const backup: Backup = {
      app: 'pokisi-study-lab',
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      saved: state.saved,
      attempts: state.attempts,
      settings: state.settings,
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pokisi-zaloha-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    setMessage({ tone: 'ok', text: 'Záloha bola stiahnutá.' })
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    const { backup, error } = parseBackup(text)
    if (fileRef.current) fileRef.current.value = ''
    if (!backup) setMessage({ tone: 'err', text: `Import zlyhal: ${error}` })
    else setPending({ backup })
  }

  const applyImport = (backup: Backup, mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      dispatch({ type: 'replace', slice: 'saved', value: backup.saved })
      dispatch({ type: 'replace', slice: 'attempts', value: backup.attempts })
      dispatch({ type: 'replace', slice: 'settings', value: backup.settings })
    } else {
      const saved = { ...backup.saved, ...state.saved }
      dispatch({ type: 'replace', slice: 'saved', value: saved })
      dispatch({ type: 'addAttempts', records: backup.attempts })
    }
    setPending(null)
    setMessage({
      tone: 'ok',
      text: `Import hotový (${mode === 'replace' ? 'nahradenie' : 'zlúčenie'}): ${Object.keys(backup.saved).length} uložených, ${backup.attempts.length} záznamov histórie.`,
    })
  }

  const theme = (t: Theme) => set({ theme: t })
  const importing = pending && typeof pending === 'object' ? pending.backup : null

  return (
    <div className="space-y-5">
      <PageHeader title="Nastavenia" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="mb-2 font-semibold">Vzhľad</h2>
          <fieldset>
            <legend className="sr-only">Téma</legend>
            <Radio name="theme" value="system" current={s.theme} onChange={theme}>Podľa systému</Radio>
            <Radio name="theme" value="light" current={s.theme} onChange={theme}>Svetlý režim</Radio>
            <Radio name="theme" value="dark" current={s.theme} onChange={theme}>Tmavý režim</Radio>
          </fieldset>
          <Toggle checked={s.wrapCode} onChange={(v) => set({ wrapCode: v })}>
            Zalamovať dlhé riadky kódu <span className="block text-xs text-slate-500 dark:text-slate-400">Odsadenie sa zachová. Inak kód scrolluje vodorovne vo vlastnom paneli.</span>
          </Toggle>
        </Panel>
        <Panel>
          <h2 className="mb-2 font-semibold">Miešanie</h2>
          <Toggle checked={s.shuffleQuestions} onChange={(v) => set({ shuffleQuestions: v })}>
            Premiešať poradie otázok v novom pokuse
            <span className="block text-xs text-slate-500 dark:text-slate-400">Aj pri poradí z banky sa dve rovnaké formy nedajú za sebou, ak to výber umožňuje.</span>
          </Toggle>
          <Toggle checked={s.shuffleOptions} onChange={(v) => set({ shuffleOptions: v })}>
            Premiešať poradie možností a ponúk v dropdownoch
            <span className="block text-xs text-slate-500 dark:text-slate-400">Pravda/Nepravda má vždy stabilné poradie.</span>
          </Toggle>
        </Panel>
        <Panel>
          <h2 className="mb-1 font-semibold">Bodovanie (tréningové, nie oficiálne)</h2>
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Platí pre nové pokusy; staršie výsledky si zachovajú režim, s ktorým boli uložené.</p>
          <fieldset>
            <legend className="sr-only">Bodovanie otázok s viacerými odpoveďami</legend>
            <Radio name="scoring" value="strict" current={s.scoringMode} onChange={(v) => set({ scoringMode: v })}>
              Prísne – viac odpovedí: 1 bod iba za úplne správny výber
            </Radio>
            <Radio name="scoring" value="partial" current={s.scoringMode} onChange={(v) => set({ scoringMode: v })}>
              Čiastkové – max(0, TP/správne − FP/nesprávne)
            </Radio>
          </fieldset>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Jedna odpoveď a pravda/nepravda: 1 alebo 0. Doplň kód a výpočty: podiel správnych položiek. Záporné body sa nepoužívajú.
          </p>
        </Panel>
        <Panel className="space-y-3">
          <h2 className="font-semibold">Záloha</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Exportuje iba lokálne dáta tejto aplikácie (uložené, história, nastavenia). Žiadne osobné údaje.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportBackup}>
              <Download aria-hidden className="h-4 w-4" /> Exportovať zálohu
            </Button>
            <Button onClick={() => fileRef.current?.click()}>
              <Upload aria-hidden className="h-4 w-4" /> Importovať zálohu
            </Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          {message && (
            <p role="status" className={`text-sm ${message.tone === 'ok' ? 'text-slate-700 dark:text-slate-300' : 'text-red-700 dark:text-red-300'}`}>
              {message.text}
            </p>
          )}
        </Panel>
        <Panel className="space-y-3 lg:col-span-2">
          <h2 className="font-semibold">Reset</h2>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setPending('progress')}>
              <Trash2 aria-hidden className="h-4 w-4" /> Vymazať pokrok (história + rozpracovaný pokus)
            </Button>
            <Button onClick={() => setPending('saved')}>
              <Trash2 aria-hidden className="h-4 w-4" /> Vymazať uložené otázky
            </Button>
            <Button variant="danger" onClick={() => setPending('all')}>
              <Trash2 aria-hidden className="h-4 w-4" /> Úplný reset
            </Button>
          </div>
          <div className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <p className="font-semibold">Kde sú tvoje dáta?</p>
            <p className="mt-1">
              Všetko sa ukladá iba v <code>localStorage</code> tohto prehliadača. Dáta pretrvajú po zatvorení prehliadača na rovnakej adrese
              (origin) a v rovnakom profile, ale môžu sa vymazať pri čistení údajov prehliadača, v anonymnom okne alebo pri zmene domény. Neprenášajú
              sa automaticky medzi zariadeniami – na prenos použi export/import zálohy. Nič sa neposiela na server.
            </p>
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={pending === 'progress'}
        title="Vymazať pokrok?"
        tone="danger"
        confirmLabel="Vymazať pokrok"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          dispatch({ type: 'resetProgress' })
          setPending(null)
          setMessage({ tone: 'ok', text: 'Pokrok bol vymazaný. Uložené otázky zostali.' })
        }}
      >
        Odstráni celú históriu odpovedí ({state.attempts.length} záznamov) a rozpracovaný pokus. Uložené otázky zostanú. Akciu nemožno vrátiť.
      </ConfirmDialog>
      <ConfirmDialog
        open={pending === 'saved'}
        title="Vymazať uložené otázky?"
        tone="danger"
        confirmLabel="Vymazať uložené"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          dispatch({ type: 'resetSaved' })
          setPending(null)
          setMessage({ tone: 'ok', text: 'Uložené otázky boli vymazané. História zostala.' })
        }}
      >
        Odstráni {Object.keys(state.saved).length} záložiek. História odpovedí zostane. Akciu nemožno vrátiť.
      </ConfirmDialog>
      <ConfirmDialog
        open={pending === 'all'}
        title="Úplný reset?"
        tone="danger"
        confirmLabel="Vymazať všetko"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          dispatch({ type: 'resetProgress' })
          dispatch({ type: 'resetSaved' })
          dispatch({ type: 'replace', slice: 'settings', value: { ...DEFAULT_SETTINGS } })
          setPending(null)
          setMessage({ tone: 'ok', text: 'Všetky lokálne dáta boli vymazané.' })
        }}
      >
        Vymaže históriu, rozpracovaný pokus, uložené otázky aj nastavenia. Akciu nemožno vrátiť – zváž najprv export zálohy.
      </ConfirmDialog>
      <ConfirmDialog
        open={!!importing}
        title="Importovať zálohu"
        confirmLabel="Zlúčiť"
        onCancel={() => setPending(null)}
        onConfirm={() => importing && applyImport(importing, 'merge')}
        extra={{ label: 'Nahradiť všetko', onClick: () => importing && applyImport(importing, 'replace') }}
      >
        Záloha obsahuje {importing ? Object.keys(importing.saved).length : 0} uložených otázok a {importing?.attempts.length ?? 0} záznamov histórie
        {importing?.exportedAt ? ` (export ${new Date(importing.exportedAt).toLocaleString('sk-SK')})` : ''}.{' '}
        <strong>Zlúčiť</strong> pridá nové záznamy k existujúcim, <strong>Nahradiť všetko</strong> prepíše uložené, históriu aj nastavenia.
      </ConfirmDialog>
    </div>
  )
}
