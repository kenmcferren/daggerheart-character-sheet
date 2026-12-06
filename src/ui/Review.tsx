import { exportCharacter } from '../engine/character'
import { ancestryFeatures, deriveStats, weaponPool, armorPool, type Issue } from '../engine/rules'
import type { WizardStep } from '../engine/creation'
import type { Ctx } from './common'
import { freshImport } from './freshImport'
import { PdfPreview } from './PdfPreview'
import { issueStep, titleCase } from './util'
import { classCard } from '../engine/classCards'
import { initialProgress } from '../engine/levelup'
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { WikiName } from './WikiLink'
import { go } from './nav'
import { lineageStore } from './data'
import { withGear } from '../engine/gear'
import type { Gear } from '../engine/library'
import type { WikiKind } from '../wiki/links'

type A = any

export function Review({ ctx, issues, steps, onJump, onHome, extra }: { ctx: Ctx; issues: Issue[]; steps: WizardStep[]; onJump: (id: string) => void; onHome: () => void; extra?: React.ReactNode }) {
  const { ch, cr, setup } = ctx
  const reg = setup.registry
  const stats = deriveStats(ch, setup)
  const name = (kind: 'classes' | 'subclasses' | 'communities' | 'ancestries' | 'domainCards', id: string | null) => (id ? (reg[kind].get(id) as A)?.name ?? id : '—')
  const pool = [...weaponPool(setup).entries, ...armorPool(setup)]
  const gear = ch.choices.equipmentIds.map((id) => (pool.find((p) => p.id === id) as A)?.name ?? id)
  // Names link to the rules wiki where it has them (Series 19).
  const named = (kind: WikiKind, names: string[]): ReactNode => (names.length ? names.map((n, i) => <Fragment key={i}>{i > 0 && ', '}<WikiName kind={kind} name={n} /></Fragment>) : '—')
  const one = (kind: WikiKind, n: string) => (n === '—' ? n : <WikiName kind={kind} name={n} />)
  const built = Object.entries(cr.frameChoices).filter(([, v]) => typeof v === 'object').map(([k, v]) => `${titleCase(k)}: ${(v as A).name ?? ''}`)
  const jump = (id: string, label: string) => <button type="button" className="link" onClick={() => onJump(id)}>{label}</button>

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportCharacter(ch)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = `${(ch.name || 'character').replace(/[^\w-]+/g, '-')}.json`; a.click()
    URL.revokeObjectURL(url)
  }
  // Once the gear has been edited on the character page, the review previews and prints that gear too.
  const [saved, setSaved] = useState<Gear | null>(null)
  useEffect(() => { void lineageStore.get(ch.lineageId).then((r) => setSaved(r.gear), () => {}) }, [ch.lineageId])
  const shown = withGear(ch, saved)
  const makePdf = () => freshImport(async () => (await import('../pdf/browser')).downloadSheet(shown, setup))
  const ancestry = cr.mixedAncestry ? named('ancestry', ancestryFeatures(ch, setup).map((f) => f.from)) : one('ancestry', name('ancestries', ch.choices.ancestryId))
  const rows: [string, string, ReactNode][] = [
    ['class', 'Class', one('class', name('classes', ch.choices.classId))],
    ['subclass', 'Subclass', one('subclass', name('subclasses', ch.choices.subclassId))],
    ['ancestry', 'Ancestry', ancestry],
    ['community', 'Community', one('community', name('communities', ch.choices.communityId))],
    ['traits', 'Traits', Object.entries(ch.traits).map(([t, v]) => `${titleCase(t)} ${(v as number) > 0 ? '+' : ''}${v}`).join(', ') || '—'],
    ['equipment', 'Equipment', gear.length ? <>{named('item', gear)}{built.length ? `, ${built.join(', ')}` : ''}</> : built.join(', ') || '—'],
    ['background', 'Name / pronouns', [ch.name, cr.pronouns].filter(Boolean).join(' · ') || '—'],
    ['experiences', 'Experiences', [...cr.experiences.filter(Boolean).map((e) => `${e} +2`), ...initialProgress(ch, reg).experiences.filter((e) => e.grant).map((e) => (e.note ? `${e.text} (${e.note})` : `${e.text} +${e.bonus}`))].join(', ') || '—'],
    ['domain-cards', 'Domain cards', named('card', ch.choices.domainCardIds.map((id) => { const c = reg.domainCards.get(id); return c ? classCard(c, reg.classes.get(ch.choices.classId ?? '')).name : id }))],
  ]
  return (
    <>
      {issues.length ? (
        <section className="panel warn">
          <h3>Still to fix</h3>
          <ul>{issues.map((i, n) => <li key={n}>{i.message} {jump(issueStep(i, steps), 'Go to step')}</li>)}</ul>
        </section>
      ) : <p className="ok">Everything is filled in and legal.</p>}
      <dl className="summary">
        {rows.map(([id, k, v]) => <div key={id}><dt>{k}</dt><dd>{v} {jump(id, 'Edit')}</dd></div>)}
      </dl>
      <section className="panel">
        <h3>Starting numbers</h3>
        <div className="stat-tiles">
          {([['Level', stats.level], ['Evasion', stats.evasion], ['Hit Points', stats.hitPoints], ['Stress', stats.stress], ['Hope', stats.hope], ['Proficiency', stats.proficiency], ['Armor Score', stats.armorScore], ['Thresholds', `${stats.majorThreshold} / ${stats.severeThreshold}`]] as const).map(([k, v]) => (
            <div key={k}><small>{k}</small><strong>{v}</strong></div>
          ))}
        </div>
        <div className="stat-lines">
          <p><strong>Kit:</strong> {stats.kit.join('; ')}</p>
          <p><strong>Downtime moves:</strong> {stats.downtimeMoves.map((m) => m.name).join(', ')}</p>
        </div>
      </section>
      <PdfPreview ch={shown} setup={setup} />
      {extra}
      <div className="nav">
        <button type="button" onClick={download}>Export JSON</button>
        <button type="button" className="primary" onClick={() => void makePdf()}>Make PDF</button>
        {issues.length === 0 && <button type="button" onClick={() => go({ kind: 'tracker', character: ch.lineageId })}>Track at the table</button>}
        <button type="button" onClick={onHome}>Save Locally</button>
      </div>
      <p className="hint">Your character is saved on this device. Make PDF downloads a printable two-page sheet; Export JSON keeps a backup. Save Locally opens the character's page, with its gear (everything is already saved on this device).</p>
    </>
  )
}
