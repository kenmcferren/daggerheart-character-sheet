import { useEffect, useState, type ReactNode } from 'react'

/**
 * The wizards' step list (Series 23, layout C). Desktop: a panel down the left with a progress bar and the named steps
 * (ticked when done, "!" when a visited step has a problem). Phone: a "Step 3 of 11 · Ancestry" header with a thin
 * progress bar; tapping it opens the same panel as a sheet. `children` go under the list (the running summary).
 */
export type StepState = 'current' | 'done' | 'issue' | 'todo'
export type StepItem = { id: string; title: string; state: StepState; disabled?: boolean; pick?: string }

export function StepPanel({ label, steps, at, done, onGo, line, children }: {
  label: string; steps: StepItem[]; at: number
  /** How many steps count as done, for the progress bar (Review left out). */
  done: { count: number; of: number }
  onGo: (i: number) => void
  /** Shown at the right of the phone header (the picks so far); "Steps" when empty. */
  line?: string
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [at])
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])
  const pct = done.of ? Math.round((done.count / done.of) * 100) : 0
  const bar = <div className="progress steps-bar" role="progressbar" aria-valuemin={0} aria-valuemax={done.of} aria-valuenow={done.count} aria-label={`${label}: ${done.count} of ${done.of} done`}><div style={{ width: `${pct}%` }} /></div>
  return (
    <div className={`steps${open ? ' open' : ''}`}>
      <button type="button" className="steps-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="steps-head-t"><strong>Step {at + 1} of {steps.length} · {steps[at]?.title}</strong><span>{line || 'Steps'} {open ? '▴' : '▾'}</span></span>
        {bar}
      </button>
      {open && <div className="steps-shade" onClick={() => setOpen(false)} />}
      <aside className="steps-panel">
        <div className="steps-desk-bar">{bar}</div>
        <nav aria-label={label}>
          <ol>
            {steps.map((s, i) => (
              <li key={s.id}>
                <button type="button" className={`step ${s.state}`} title={s.title} aria-label={`${i + 1}. ${s.title}${s.pick ? `: ${s.pick}` : ''}`} disabled={s.disabled} aria-current={i === at ? 'step' : undefined} onClick={() => onGo(i)}>
                  <span className="dot" aria-hidden>{s.state === 'done' ? '✓' : s.state === 'issue' ? '!' : i + 1}</span>
                  <span className="label">{s.title}</span>
                  {s.pick && <small className="pick">{s.pick}</small>}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        {children}
      </aside>
    </div>
  )
}

/** The running numbers under the step list: trait tiles, then name/value rows (a creator or a ship). */
export function StepSummary({ traits, stats }: { traits?: readonly (readonly [string, string])[]; stats: [string, string][] }) {
  if (!traits?.length && !stats.length) return null
  return (
    <div className="steps-sum">
      {traits && traits.length > 0 && <div className="steps-traits">{traits.map(([t, v]) => <div key={t}><small>{t}</small><strong>{v}</strong></div>)}</div>}
      {stats.length > 0 && <dl>{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    </div>
  )
}
