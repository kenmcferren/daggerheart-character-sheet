import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Character } from '../engine/character'
import { exportCharacterFile, fileName, fileText } from '../engine/libraryFile'
import { MAX_LEVEL, progressOf } from '../engine/levelup'
import { describeHistory } from './describe'
import { libraryStores, normalize, setupOf, store } from './data'
import type { Creation } from '../engine/character'
import type { Gear } from '../engine/library'
import { withGear } from '../engine/gear'
import { GearPanel } from './GearPanel'
import { download } from './util'
import { freshImport } from './freshImport'
import { PdfPreview } from './PdfPreview'
import { Versions } from './Versions'
import { WikiName } from './WikiLink'
import { CharacterRules } from './CharacterRules'
import { go } from './nav'

/** A saved character above level 1: what was gained at each level, all saved versions, and the way to level up again. */
export function CharacterView({ ch: saved, onLevelUp, onOpen, extra }: { ch: Character; onLevelUp: (c: Character) => void; onOpen: (c: Character) => void; extra?: React.ReactNode }) {
  const [ch, setCh] = useState<Character>(() => normalize(saved))
  const [gear, setGear] = useState<Gear | null>(null)
  const setup = useMemo(() => setupOf(ch), [ch.sources])
  const reg = setup.registry
  // Build choices on this page (a frame-built weapon) change this version in place, saved at once; gear is on the library record.
  const update = useCallback((fn: (c: Character, cr: Creation) => void) => {
    setCh((prev) => {
      const next = structuredClone(prev)
      fn(next, next.creation!)
      void store.save(next).catch(() => {})
      return next
    })
  }, [])
  // What prints: the library gear in place of the creator's picks, once the gear has been edited.
  const shown = useMemo(() => withGear(ch, gear), [ch, gear])
  const progress = useMemo(() => progressOf(ch, reg), [ch, reg])
  const history = useMemo(() => describeHistory(ch, reg), [ch, reg])
  const [versions, setVersions] = useState<Character[]>([])
  useEffect(() => { void store.versionsOf(ch.lineageId).then(setVersions) }, [ch])
  const cls = (reg.classes.get(ch.choices.classId ?? '') as { name?: string } | undefined)?.name

  return (
    <div className="wizard">
      <section className="panel">
        <h2>Level {ch.level}{cls ? <> <WikiName kind="class" name={cls} /></> : ''}</h2>
        <p className="hint">Proficiency {progress.proficiency}. Extra Hit Point slots {progress.hitPointSlots}, Stress slots {progress.stressSlots}, Evasion +{progress.evasionBonus}.</p>
        <button type="button" className="primary" disabled={ch.level >= MAX_LEVEL} onClick={() => onLevelUp(ch)}>{ch.level >= MAX_LEVEL ? 'Highest level reached' : `Level up to ${ch.level + 1}`}</button>{' '}
        <button type="button" onClick={() => freshImport(async () => (await import('../pdf/browser')).downloadSheet(shown, setupOf(ch)))}>Make PDF</button>{' '}
        <button type="button" title="Every level, the gear and linked ships, in one file" onClick={async () => { const f = await exportCharacterFile(libraryStores, ch.lineageId); download(fileName(f, false), fileText(f)) }}>Export character</button>{' '}
        {ch.level === 1 && <><button type="button" title="Back into the creator to change level 1 choices" onClick={() => go({ kind: 'creating', id: ch.id })}>Edit choices</button>{' '}</>}
        <button type="button" title="Mark Hit Points, Stress, Hope and the rest at the table" onClick={() => go({ kind: 'tracker', character: ch.lineageId })}>Track at the table</button>
      </section>
      <PdfPreview ch={shown} setup={setup} />
      {extra}
      <GearPanel ch={ch} setup={setup} updateVersion={update} onGear={setGear} />
      <CharacterRules ch={ch} setup={setup} />
      <section className="panel">
        <h2>What was chosen, level by level</h2>
        {history.length === 0 && <p className="hint">Level 1 only: Edit choices shows and changes the creation choices.</p>}
        <ol className="history">
          {history.map((h) => (
            <li key={h.level}><strong>Level {h.level}</strong><ul>{h.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></li>
          ))}
        </ol>
      </section>
      <section className="panel">
        <h2>Saved versions</h2>
        <p className="hint">Each level is saved as its own version. Open an earlier one and level up again to try a different path; nothing is overwritten.</p>
        <Versions versions={versions} currentId={ch.id} onOpen={onOpen} onLevelUp={onLevelUp} onChanged={() => store.versionsOf(ch.lineageId).then(setVersions)} />
      </section>
    </div>
  )
}
