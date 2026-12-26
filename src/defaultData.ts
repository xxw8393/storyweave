import { LocalModelConfig, StoryWeaveProject } from './types';

export const DEFAULT_PROJECT: StoryWeaveProject = {
  id: 'proj_fogport',
  title: '雾港回声',
  activeChapterId: 'ch_1',
  chapters: [
    {
      id: 'ch_1',
      title: '第一章 · 雾港来信',
      contentHtml: `<p>雾港的雨总是斜着落进门缝。</p><p>林深低下头，指腹缓缓摩挲过那枚冰凉的黄铜怀表。表针死死卡在三点十七分，像一段被人强行按停的心跳。五年前的那个凌晨，“海鸥号”就是在这一刻从雷达屏幕上彻底消失的。</p><p>门铃突然响了两声，节奏急促，不像常来修表的老街坊。林深把怀表收入抽屉，抬眼时，苏晚已经站在了滴水的雨伞下。</p>`,
    },
    {
      id: 'ch_2',
      title: '第二章 · 旧档案室',
      contentHtml: `<p>旧档案室里弥漫着潮湿的霉味。林深翻到五年前九月十七日那一页，指尖猛地停住——订书钉还在，纸却齐根断了。</p>`,
    },
  ],
  chapterTitle: '第一章 · 雾港来信',
  contentHtml: `<p>雾港的雨总是斜着落进门缝。</p><p>林深低下头，指腹缓缓摩挲过那枚冰凉的黄铜怀表。表针死死卡在三点十七分，像一段被人强行按停的心跳。五年前的那个凌晨，“海鸥号”就是在这一刻从雷达屏幕上彻底消失的。</p><p>门铃突然响了两声，节奏急促，不像常来修表的老街坊。林深把怀表收入抽屉，抬眼时，苏晚已经站在了滴水的雨伞下。</p>`,
  env: 'fogport',
  axiom:
    '【雾港沉默法则（类比《三体》黑暗森林）】整座雾港依赖航运信用生存。任何可被定罪的旧案公开都会导致封港，因此系统会本能吞噬单一证人，知情者之间天然陷入猜疑链；只有纯机械物理冗余（停摆怀表、旧灯塔）能保存真相。',
  eraPreset: '写实悬疑',
  forbidden: ['仙人', '修仙', '飞剑', '内功', '外星人', '宇宙飞船', '魔法', '会说话的动物', '系统面板'],
  allowlist: [],
  chars: [
    { id: 'lin', name: '林深', role: '前海事调查员 / 修表匠', rule: '冷静克制、短句为主，绝不惊恐大叫或跪地求饶。', metal: 'gold' },
    { id: 'zhou', name: '周明远', role: '港务局副局长', rule: '体面圆滑、喜欢谈“大局”，很少直接撕破脸。', metal: 'silver' },
    { id: 'su', name: '苏晚', role: '调查记者', rule: '锐利直率、语速快，行动力强。', metal: 'copper' },
  ],
  timelineNotes: [
    { id: 't1', t: 'Day 1 · 21:00', desc: '匿名怀表送达旧钟表店（停在 3:17）。', warn: false },
    { id: 't2', t: 'Day 2 · 19:30 → 20:00', desc: '档案室至三号码头仅 30 分钟（已由设定“摩托便道 14 分钟”闭合）。', warn: false },
  ],
  inspirations: [
    { id: 'n1', tag: '伏笔', text: '店里的座钟故意调慢五分钟，提醒林深五年前晚了一步。' },
    { id: 'n2', tag: '台词', text: '周明远：“真相就像沉船里的油污，捞上来之前，港口的鱼还能卖个好价钱。”' },
  ],
  stickers: [],
  lockedSpans: [],
  aiLog: '点击底部「语音口述→扩写 / 续写 / 润色文风 / 手动全检」，由你决定何时让 AI 介入。',
};

export const DEFAULT_MODEL_CONFIG: LocalModelConfig = {
  enabled: false,
  baseUrl: 'http://localhost:11434/v1',
  model: 'qwen2.5:14b',
};
