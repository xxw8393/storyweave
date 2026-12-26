import { DEFAULT_MODEL_CONFIG, DEFAULT_PROJECT } from './defaultData';
import { LocalModelConfig, StoryWeaveProject } from './types';

const DB_NAME = 'storyweave_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_META = 'meta';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllProjects(): Promise<StoryWeaveProject[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as StoryWeaveProject[];
        resolve(list.length > 0 ? list : [DEFAULT_PROJECT]);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('storyweave_projects_fallback_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as StoryWeaveProject[];
        if (parsed.length > 0) return parsed;
      }
    } catch {}
    return [DEFAULT_PROJECT];
  }
}

export async function saveProjectToDB(project: StoryWeaveProject): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('storyweave_projects_fallback_v1');
      const list: StoryWeaveProject[] = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((p) => p.id === project.id);
      if (idx >= 0) list[idx] = project;
      else list.unshift(project);
      localStorage.setItem('storyweave_projects_fallback_v1', JSON.stringify(list));
    } catch {}
  }
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('storyweave_projects_fallback_v1');
      if (!raw) return;
      const list = (JSON.parse(raw) as StoryWeaveProject[]).filter((p) => p.id !== id);
      localStorage.setItem('storyweave_projects_fallback_v1', JSON.stringify(list));
    } catch {}
  }
}

export async function loadModelConfig(): Promise<LocalModelConfig> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('model_config');
      req.onsuccess = () => resolve(req.result?.value || DEFAULT_MODEL_CONFIG);
      req.onerror = () => resolve(DEFAULT_MODEL_CONFIG);
    });
  } catch {
    try {
      const raw = localStorage.getItem('storyweave_react_model_v1');
      if (raw) return { ...DEFAULT_MODEL_CONFIG, ...JSON.parse(raw) };
    } catch {}
    return DEFAULT_MODEL_CONFIG;
  }
}

export async function saveModelConfig(cfg: LocalModelConfig): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'model_config', value: cfg });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem('storyweave_react_model_v1', JSON.stringify(cfg));
  }
}
