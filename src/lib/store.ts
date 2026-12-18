/**
 * Tiny client-side store for user progress, persisted in localStorage.
 * v1 has no accounts: saved / tried / skipped live in this browser only.
 */
import { useSyncExternalStore } from 'react';

export type ListKey = 'saved' | 'tried' | 'skipped';
const KEY = (k: ListKey) => `aix:${k}`;
const EVENT = 'aix:store';

const EMPTY: readonly string[] = Object.freeze([]);
const snapshots = new Map<ListKey, readonly string[]>();

function read(key: ListKey): readonly string[] {
  if (typeof localStorage === 'undefined') return EMPTY;
  try {
    const raw = localStorage.getItem(KEY(key));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function write(key: ListKey, ids: readonly string[]) {
  snapshots.set(key, ids);
  try {
    localStorage.setItem(KEY(key), JSON.stringify(ids));
  } catch {
    /* storage full or blocked: keep in memory for this visit */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

export function getList(key: ListKey): readonly string[] {
  if (!snapshots.has(key)) snapshots.set(key, read(key));
  return snapshots.get(key)!;
}

export function addTo(key: ListKey, id: string) {
  const list = getList(key);
  if (!list.includes(id)) write(key, [...list, id]);
}

export function removeFrom(key: ListKey, id: string) {
  const list = getList(key);
  if (list.includes(id)) write(key, list.filter((x) => x !== id));
}

export function toggle(key: ListKey, id: string) {
  if (getList(key).includes(id)) removeFrom(key, id);
  else addTo(key, id);
}

export function clearList(key: ListKey) {
  write(key, []);
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith('aix:')) {
      snapshots.clear();
      cb();
    }
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', onStorage); // other tabs
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', onStorage);
  };
}

export function useList(key: ListKey): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => getList(key),
    () => EMPTY,
  );
}
