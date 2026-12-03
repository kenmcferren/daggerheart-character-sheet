import { get, set, del, keys } from 'idb-keyval'
import type { KeyValueStore } from './saves'

type StorageManagerLike = { persisted?: () => Promise<boolean>; persist?: () => Promise<boolean> }

let asked: Promise<boolean | null> | null = null

/**
 * Asks the browser once per page load to keep this site's storage, so saves are not cleared when the
 * device runs low on space (Series 18). Resolves true/false, or null where the browser has no such API.
 */
export function keepStorage(storage: StorageManagerLike | undefined = typeof navigator === 'undefined' ? undefined : navigator.storage): Promise<boolean | null> {
  if (!asked) {
    asked = (async () => {
      if (!storage?.persist || !storage.persisted) return null
      if (await storage.persisted()) return true
      return storage.persist().catch(() => false)
    })().catch(() => null)
  }
  return asked
}

/** Test hook: forget the earlier answer. */
export const resetKeepStorage = () => { asked = null }

/** Browser IndexedDB adapter (not unit-tested in node; verify live in the browser). The first save asks to keep storage. */
export const idbStore: KeyValueStore = {
  get: (k) => get(k),
  set: async (k, v) => { await set(k, v); void keepStorage() },
  del: (k) => del(k),
  keys: async () => (await keys()).map(String),
}
