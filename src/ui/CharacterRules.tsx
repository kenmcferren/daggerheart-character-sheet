import { useMemo, type ReactNode } from 'react'
import type { Character } from '../engine/character'
import type { CreationSetup } from '../engine/creation'
import { characterRules, type RuleGroup, type RuleItem } from './ruleGroups'
import { Feature, Rules, Section, WikiMore } from './common'
import { WikiName } from './WikiLink'

/**
 * The character page's "Cards and features": the full rules text the sheet condenses, with names and terms linked to the wiki.
 * `domainCards` replaces the "Domain cards" group (the tracker splits it into Loadout and Vault, Series 22).
 */
export function CharacterRules({ ch, setup, title = 'Cards and features', hint = true, domainCards }: {
  ch: Character; setup: CreationSetup; title?: string; hint?: boolean; domainCards?: (g: RuleGroup) => ReactNode
}) {
  const groups = useMemo(() => characterRules(ch, setup), [ch, setup])
  if (!groups.length) return null
  return (
    <section className="panel char-rules">
      <h2>{title}</h2>
      {hint && <p className="hint">The full rules text, as written. The sheet prints a shorter version.</p>}
      {groups.map((g) => domainCards && g.title === 'Domain cards' ? <div key={g.title}>{domainCards(g)}</div> : (
        <Section key={g.title} title={g.title} open={false}>
          {g.wiki && <WikiMore {...g.wiki} />}
          {g.items.map((f, i) => f.card ? <DomainCard key={i} f={f} /> : <Feature key={i} f={f} owner={f.owner} label={f.label} />)}
        </Section>
      ))}
    </section>
  )
}

/** One domain card's full text; `children` go under it (the tracker's move buttons). */
export function DomainCard({ f, children }: { f: RuleItem; children?: ReactNode }) {
  return (
    <div className="feature char-card">
      <strong><WikiName kind="card" name={f.card!.wikiName}>{f.name}</WikiName></strong> <span className="meta-inline">· {f.card!.meta}</span>
      <Rules text={f.rules} />
      {children}
    </div>
  )
}
