import { defaultWork, type GradientState, type Work } from './css';

/**
 * Settings and gradient data go in localStorage. Image files are far too big for
 * localStorage's ~5 MB cap, so the image blobs live in IndexedDB (same browser, same refresh-proof).
 */
const STATE_KEY = 'lge:v2';
const OLD_KEY = 'lge:v1';
const DB_NAME = 'linear-gradient-editor';
const STORE = 'images';

export interface PersistedState {
  /** keyed by image id, plus "sample" for the built-in screen */
  works: Record<string, Work>;
  imageIds: string[];
  activeImageId: string | null;
  compareIds: string[];
  /** blank stages have no image file, so their size lives here */
  blanks?: { id: string; name: string; w: number; h: number }[];
}

interface OldState {
  g: GradientState;
  selectedId: number;
  palette: [string, string];
  showGrad: boolean;
  showGuides: boolean;
  importText: string;
  imageIds: string[];
  activeImageId: string | null;
  compareIds?: string[];
}

export interface StoredImage {
  id: string;
  name: string;
  w: number;
  h: number;
  blob: Blob;
}

export function loadState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as PersistedState;
      if (p?.works?.sample) return { ...p, compareIds: p.compareIds ?? [] };
    }
    // migrate the single shared workspace from v1: every image starts from it
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const o = JSON.parse(old) as OldState;
      if (!o?.g || !Array.isArray(o.g.stops) || o.g.stops.length < 2) return null;
      const w: Work = { g: o.g, selectedId: o.selectedId, palette: o.palette, showGrad: o.showGrad, showGuides: o.showGuides, importText: o.importText, bg: '#000000' };
      const works: Record<string, Work> = { sample: w };
      o.imageIds.forEach((id) => (works[id] = structuredClone(w)));
      return { works, imageIds: o.imageIds, activeImageId: o.activeImageId, compareIds: o.compareIds ?? [] };
    }
    return null;
  } catch {
    return null;
  }
}

export const freshWorks = (): Record<string, Work> => ({ sample: defaultWork() });

export function saveState(p: PersistedState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked: keep working without persistence */
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function saveImage(img: StoredImage): Promise<void> {
  try {
    await run('readwrite', (s) => s.put(img));
  } catch {
    /* ignore */
  }
}

export async function deleteImage(id: string): Promise<void> {
  try {
    await run('readwrite', (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}

export async function loadImages(ids: string[]): Promise<StoredImage[]> {
  const out: StoredImage[] = [];
  for (const id of ids) {
    try {
      const rec = await run<StoredImage | undefined>('readonly', (s) => s.get(id));
      if (rec) out.push(rec);
    } catch {
      /* skip */
    }
  }
  return out;
}
