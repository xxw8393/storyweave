export type EnvMode = 'fogport' | 'snow' | 'stars' | 'quiet';
export type EdgeTabId = 'axiom' | 'era' | 'chars' | 'timeline' | 'scrapbook' | 'ai';

export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  rule: string;
  metal: 'gold' | 'silver' | 'copper';
}

export interface TimelineNote {
  id: string;
  t: string;
  desc: string;
  warn: boolean;
}

export interface InspirationItem {
  id: string;
  tag: string;
  text: string;
}

export interface StickerItem {
  src: string;
  cap: string;
}

export interface Chapter {
  id: string;
  title: string;
  contentHtml: string;
}

export interface ChapterSnapshot {
  id: string;
  chapterId: string;
  label: string;
  time: string;
  contentHtml: string;
}

export interface StoryWeaveProject {
  id: string;
  title: string;
  chapters: Chapter[];
  activeChapterId: string;
  chapterTitle: string;
  contentHtml: string;
  env: EnvMode;
  axiom: string;
  eraPreset: string;
  forbidden: string[];
  allowlist: string[];
  chars: CharacterProfile[];
  timelineNotes: TimelineNote[];
  inspirations: InspirationItem[];
  stickers: StickerItem[];
  lockedSpans: string[];
  snapshots?: ChapterSnapshot[];
  dailyGoal?: number;
  aiLog: string;
}

export interface LocalModelConfig {
  enabled: boolean;
  baseUrl: string;
  model: string;
  temperature?: number;
}
