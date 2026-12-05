import type { ReactNode } from 'react'
import type { Character, Creation } from '../engine/character'
import type { CreationSetup } from '../engine/creation'
import type { Issue } from '../engine/rules'
import { titleCase } from './util'
import { terms, WikiName } from './WikiLink'
import { wikiHref, type WikiKind } from '../wiki/links'

export interface Ctx {
  ch: Character
  cr: Creation
  setup: CreationSetup
  /** Mutate a copy of the character; the shell stores the result and autosaves. */
  update: (fn: (c: Character, cr: Creation) => void) => void
  issues: Issue[]
}

/** Rules text, one paragraph or list item per line, with its game terms linked to the wiki (each once). */
export function Rules({ text }: { text: string }) {
  const seen = new Set<string>()
  return <>{text.split('\n').map((l, i) => (l.startsWith('- ') ? <li key={i}>{terms(l.slice(2), seen)}</li> : <p key={i}>{terms(l, seen)}</p>))}</>
}

/** A feature: its name links to the wiki when the wiki has it under `owner` (a class, subclass, ancestry or community name). */
export const Feature = ({ f, owner, label }: { f: { name?: string; rules: string }; owner?: string; label?: string }) => (
  <div className="feature">
    {f.name && <strong>{owner ? <WikiName kind="feature" name={f.name} owner={owner}>{label ?? f.name}</WikiName> : label ?? f.name}. </strong>}
    <Rules text={f.rules} />
  </div>
)

/** Rules text stays behind a details expander; `wiki` puts "<name> in the rules wiki" at the top when the wiki has it. */
export const Details = ({ title = 'Details', wiki, children }: { title?: string; wiki?: { kind: WikiKind; name: string }; children: ReactNode }) => (
  <details className="details"><summary>{title}</summary>{wiki && <WikiMore {...wiki} />}{children}</details>
)

export function WikiMore({ kind, name }: { kind: WikiKind; name: string }) {
  return wikiHref(kind, name) ? <p className="wiki-more"><WikiName kind={kind} name={name}>{name} in the rules wiki</WikiName></p> : null
}

/** Frame annotations for one entry, e.g. kind "classes", id "druid". */
export function Notes({ setup, target }: { setup: CreationSetup; target: string }) {
  const notes = setup.annotations.get(target)
  if (!notes?.length) return null
  return <div className="note">{notes.map((n, i) => <p key={i}>{n.text}</p>)}</div>
}

export function Choice({ selected, onPick, title, meta, disabled, children }: {
  selected: boolean; onPick: () => void; title: string; meta?: string; disabled?: boolean; children?: ReactNode
}) {
  return (
    <div className={`choice${selected ? ' selected' : ''}`}>
      <button type="button" className="pick" aria-pressed={selected} disabled={disabled} onClick={onPick}>
        <span className="title">{title}</span>{meta && <span className="meta">{meta}</span>}
      </button>
      {children}
    </div>
  )
}

export const StepIssues = ({ issues }: { issues: Issue[] }) =>
  issues.length ? <ul className="issues" role="alert">{issues.map((i, n) => <li key={n}>{i.message}</li>)}</ul> : null


export interface PickItem { id: string; title: string; meta?: string; details?: ReactNode; disabled?: boolean; wiki?: WikiKind }

/** A set of buttons, each with its details in a light dropdown; use instead of a select. */
export function PickGrid({ items, selected, onPick }: { items: PickItem[]; selected: string[]; onPick: (id: string) => void }) {
  return (
    <div className="grid">
      {items.map((i) => (
        <Choice key={i.id} title={i.title} meta={i.meta} disabled={i.disabled} selected={selected.includes(i.id)} onPick={() => onPick(i.id)}>
          {i.details && <Details wiki={i.wiki && { kind: i.wiki, name: i.title }}>{i.details}</Details>}
        </Choice>
      ))}
    </div>
  )
}

/** Domain cards as one section per domain (class domains first), each card a button with its rules in a dropdown. */
export function CardPicker({ cards, selected, onPick, domainOrder = [] }: {
  cards: { id: string; name: string; domain: string; level: number; type: string; typeLabel?: string; recallCost: number; rules: string }[]
  selected: string[]; onPick: (id: string) => void; domainOrder?: string[]
}) {
  const domains = [...new Set([...domainOrder, ...cards.map((c) => c.domain).sort()])].filter((d) => cards.some((c) => c.domain === d))
  if (!cards.length) return <p className="hint">No cards are available.</p>
  return (
    <>
      {domains.map((d) => (
        <section key={d}>
          <h3>{titleCase(d)}</h3>
          <PickGrid selected={selected} onPick={onPick}
            items={cards.filter((c) => c.domain === d).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)).map((c) => ({
              id: c.id, title: c.name, meta: `Level ${c.level} · ${titleCase(c.typeLabel ?? c.type)} · Recall ${c.recallCost}`, details: <Rules text={c.rules} />, wiki: 'card',
            }))} />
        </section>
      ))}
    </>
  )
}

/** One item per row: bold name, then " · meta" on the same line, and its details always visible on a second line inside the same button. */
export function GearRow({ selected, onPick, name, meta, detail, wiki, children }: {
  selected: boolean; onPick: () => void; name: string; meta?: string; detail?: ReactNode; wiki?: boolean; children?: ReactNode
}) {
  const href = wiki ? wikiHref('item', name) : undefined
  return (
    <div className={`choice gear${selected ? ' selected' : ''}`}>
      <button type="button" className="pick" aria-pressed={selected} onClick={onPick}>
        <span className="gear-line"><span className="title">{name}</span>{meta && <span className="meta-inline"> · {meta}</span>}</span>
        {detail && <span className="gear-detail">{detail}</span>}
      </button>
      {href && <a className="wiki-link gear-wiki" href={href} aria-label={`${name} in the rules wiki`}>Rules</a>}
      {children}
    </div>
  )
}

/** A collapsible category (open by default): left-aligned title, an optional muted note (what is picked inside), then a rule line. */
export function Section({ title, note, open = true, children }: { title: ReactNode; note?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details className="cat" open={open}>
      <summary><span>{title}</span>{note && <small className="cat-note">{note}</small>}</summary>
      {children}
    </details>
  )
}
