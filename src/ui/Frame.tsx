import type { ReactNode } from 'react'
import { formatRoute, type Route, type Tab } from './routes'
import { go } from './nav'
import { ThemeToggle } from './ThemeToggle'
import { WikiPeek } from './WikiLink'
import { InstallButton } from './InstallButton'

/** Frame option A (owner pick, Series 17): tabs sit in the header on desktop and in a bar along the bottom on phones. */
const TABS: { tab: Tab; name: string; route: Route; icon: ReactNode }[] = [
  { tab: 'characters', name: 'Characters', route: { kind: 'characters' }, icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></> },
  { tab: 'create', name: 'Create', route: { kind: 'create' }, icon: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8v8M8 12h8" /></> },
  { tab: 'tracker', name: 'Tracker', route: { kind: 'tracker' }, icon: <><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 7l4.5 8h-9z" /></> },
  { tab: 'wiki', name: 'Wiki', route: { kind: 'wiki' }, icon: <><path d="M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2z" /><path d="M5 20a2 2 0 0 0 2 2h12v-4" /></> },
]

export function Frame({ tab, title, kicker, status, children }: { tab: Tab; title: string; kicker?: string; status?: string; children: ReactNode }) {
  // Two copies, one shown per width: the phone bar lives outside the sticky header, because a fixed bar
  // nested in a sticky element stutters while scrolling on mobile browsers.
  const tabs = (where: string) => (
    <nav className={`frame-tabs ${where}`} aria-label="Sections">
      {TABS.map((t) => (
        <a key={t.tab} href={formatRoute(t.route)} className={t.tab === tab ? 'on' : undefined} aria-current={t.tab === tab ? 'page' : undefined}
          onClick={(e) => { e.preventDefault(); go(t.route) }}>
          <span className="frame-icon"><svg viewBox="0 0 24 24" aria-hidden>{t.icon}</svg></span>{t.name}
        </a>
      ))}
    </nav>
  )
  return (
    <div className="frame">
      <header className="frame-head">
        <div className="frame-title">{kicker && <small>{kicker}</small>}<span>{title}</span></div>
        {tabs('frame-tabs-top')}
        <span className="frame-status" aria-live="polite">{status}</span>
        <InstallButton />
        <ThemeToggle />
      </header>
      <main className="frame-main">{children}</main>
      {tabs('frame-tabs-bottom')}
      <WikiPeek />
    </div>
  )
}
