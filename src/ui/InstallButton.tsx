import { useEffect, useState } from 'react'

/** Chrome/Edge/Android offer install through this event; Safari and Firefox never fire it, so no button shows there. */
interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

// Captured at module load: the event can fire before the header mounts.
let pending: InstallPrompt | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pending = e as InstallPrompt; notify() })
  window.addEventListener('appinstalled', () => { pending = null; notify() })
}

/** "Install" in the header, only while the browser offers to install the app. */
export function InstallButton() {
  const [offer, setOffer] = useState(pending)
  useEffect(() => {
    const f = () => setOffer(pending)
    listeners.add(f)
    f()
    return () => { listeners.delete(f) }
  }, [])
  if (!offer) return null
  const install = async () => {
    await offer.prompt()
    await offer.userChoice.catch(() => null)
    pending = null // a prompt can only be used once; the browser fires a new event if it offers again
    notify()
  }
  return <button type="button" className="install" onClick={() => void install()} title="Install this app on your device">Install</button>
}
