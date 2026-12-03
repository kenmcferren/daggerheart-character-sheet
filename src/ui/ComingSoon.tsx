/** Placeholder tabs (Series 17 step 4). Each has a row in Docs/deferred-queue.md; replace when its series lands. */
const PLANNED = {
  tracker: {
    title: 'Play tracker',
    lead: 'Track a character at the table, on top of the saved sheet.',
    items: ['Mark Hit Points, Stress, Hope and Armor Slots', 'Gold, conditions and consumable counts', 'Short and long rests, loadout and vault swaps', 'Undo for every mark'],
    meanwhile: 'Until then, make a PDF from a character and track on paper.',
  },
  wiki: {
    title: 'Rules wiki',
    lead: 'Look up rules and content from the SRD and the enabled packs.',
    items: ['Classes, ancestries, communities, domain cards and equipment', 'Search across everything', 'Keyword links between entries'],
    meanwhile: 'Until then, the printed sheet carries the rules text for your own character.',
  },
} as const

export function ComingSoon({ tab }: { tab: keyof typeof PLANNED }) {
  const p = PLANNED[tab]
  return (
    <div className="start">
      <section className="panel">
        <h2>{p.title}</h2>
        <p className="hint">Coming in a later series. {p.lead}</p>
        <ul>{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
        <p className="hint">{p.meanwhile}</p>
      </section>
    </div>
  )
}
