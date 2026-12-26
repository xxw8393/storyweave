# 叙织手帐（StoryWeave）产品需求文档（PRD）与技术描述文档

> **版本**：v1.0  
> **文档状态**：正式基线版（基于交互原型 [storyweave_journal.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/085fb175-d6df-477d-b621-3bcf82d3ae7f/storyweave_journal.html) 与工作台原型 [storyweave.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/085fb175-d6df-477d-b621-3bcf82d3ae7f/storyweave.html) 沉淀）  
> **核心理念**：面向 AI 时代的**本地优先、全流程 AI 介入、以创作者为主导**的新一代文学创作软件。

---

## 第一部分：产品需求文档（PRD）

### 1. 产品定位与愿景
传统的写作软件本质上是“电子打字机”，只解决排版和存稿，创作构思、人设自洽、时间线核对、世界观推演完全依赖作者大脑硬扛。

**叙织手帐（StoryWeave）** 是一款**手帐形态、本地优先（Local-First）的全流程 AI 文学创作空间**：
- 从“一句脑洞”出发，通过连续对话逐步整理出**大纲、核心公理、人物档案、时间线与世界线**；
- 在正文写作阶段，**把主屏幕彻底留给干净书写**，将世界规则与工具收纳为精致的**边缘书签图标**；
- 平时静默守护，仅在出现冲突时轻柔变色提示；**所有 AI 能力均由用户自主选择何时触发**；
- 原生支持**对接本地大模型（Ollama / LM Studio / vLLM）**，保障未发布手稿 100% 留在本地。

### 2. 核心设计原则
1. **创作者主权（Human-in-the-Loop）**：AI 是副驾驶而非代笔，只有用户主动点击或选中片段时才介入，且支持对满意段落执行 **`固化`**（Locked Canon），防止后续改写破坏定稿。
2. **公理驱动（Axiom-First Worldbuilding）**：世界设定不只是事后补洞，而是像《三体》“黑暗森林法则”一样先立**核心公理**，再推演衍生铁律、人物选择与故事结局。
3. **静默守护、克制提醒**：无冲突时界面极致安静（书签无多余白点或角标）；一旦正文出现超时代词汇或潜在 OOC，对应书签才亮起提示点并轻柔呼吸。
4. **干净纸面 + 精致拟物边缘**：整体遵循 **Apple 美学**（通透毛玻璃、柔和弥散阴影、极细分隔线、留白呼吸感）；写作主体为纯粹空白纸面，不强行画格子；周围边缘的六枚书签各自采用不同轮廓与锤子 OS 风拟物图标。

---

### 3. 功能模块与详细需求

#### 3.1 干净单页写作主屏（Writing Canvas）
- 支持完整的现代化文本编辑体验（自动保存、字数统计、章节标题编辑、Markdown 导出、撤销/重做与快捷键兼容）。
- 主体为纯白/微暖空白纸面，不添加横线格子或多余装饰线。
- 底部保留一条低干扰毛玻璃工具栏，提供：`语音口述→扩写`、`续写`、`润色文风`、`手动全检`、`+ 灵感/贴图` 与世界规则健康状态指示。

#### 3.2 语音口述 → AI 扩写（Voice-to-Prose）
- 点击 `语音口述→扩写` 后在主屏底部展开轻巧的口述条，**不覆盖现有正文**。
- 支持浏览器原生中文语音识别（后续桌面端支持本地 Whisper 离线模型），边说边转文字形成一段剧情概述。
- 点击 `AI 扩写进正文`，系统将“口述概述 + 前文语境 + 核心公理 + 时代边界 + 人物人设”一并交给本地模型，扩写为富有画面感与人物自洽的正文段落并追加到文末。

#### 3.3 划选文字操作：固化 / 重写 / 润色
- 在正文划选任意片段（≥ 2 字）时浮现轻量操作条：
  - **🔒 固化（Lock / Solidify）**：将该片段加入作品定稿保护列表；后续 AI 重写/扩写自动将其作为不可篡改的事实约束；若用户误选已固化片段点击重写，系统拦截提醒。
  - **↻ AI 重写**：仅重写选中部分，原地无损替换。
  - **✦ 润色**：仅提升选中文字的文学质感与节奏，保持原意与人设。

#### 3.4 右侧边缘六枚差异化书签（Edge Index Tabs）
图标内部**不堆砌文字**（仅悬停显示名称提示），平时**不显示白点**，仅在检测到冲突时显示预警点并轻柔呼吸：

| 书签顺序 | 模块 | 形态与图标 | 核心能力 |
| :--- | :--- | :--- | :--- |
| 1 | **核心公理** | 微圆角紫金书签 · **法典** | 维护决定全书底层逻辑的最高公理与衍生铁律，支持由公理推演约束 |
| 2 | **时代边界** | 矩形珊瑚橘票根 · **35mm 胶片** | 预设题材/时代（写实悬疑/武侠/古代/科幻/仙侠），拦截跨题材与超时代词，支持“允许例外”白名单 |
| 3 | **人物人设** | 浮雕金边圆徽章 · **三人群体像** | 维护角色性格、说话风格、动机与底线；抽屉内以金/银/古铜金属徽章呈现，实时检测 OOC |
| 4 | **世界线 / 时间** | 翡翠燕尾丝带 · **分叉世界线** | 追踪关键时间点、地点、信息差与时空冲突，支持分支推演 |
| 5 | **灵感贴图** | 有机绿叶书签 · **四角闪光** | 随时记录灵感便签与上传本地参考图（以树叶形图片书签呈现），可送入对话或转成大纲 |
| 6 | **AI 助手** | 圆角蔚蓝徽牌 · **`AI` 字母** | 集中展示手动全检报告、润色建议与已固化片段状态，按需触发 |

#### 3.5 动态作品世界环境渲染
- 主写作页背后为全屏 Canvas 动态环境层，随作品氛围**间断性变化**（如 `雾港雨夜`：斜雨密度起伏 + 间断性远方灯塔微光扫过；`竹林微雪`；`星际尘埃`；`静谧书房`）。
- 整体透明度克制，营造沉浸感而不干扰文字阅读。

#### 3.6 本地模型接入配置（Local LLM Connector）
- 支持 OpenAI 兼容协议一键预设：`Ollama`（`11434`）、`LM Studio`（`1234`）、`vLLM / llama.cpp`（`8000`）。
- 提供「测试连接」按钮；当本地服务未启动时自动优雅回退到本地模拟逻辑，保证界面可随时演示与写作。

---

### 4. MVP 版本里程碑规划
- **Phase 1（已完成）**：单页手帐原型 + 六枚差异化拟物书签 + 动态环境渲染 + 语音口述扩写入口 + 划选固化/重写 + 时代防串台锁 + 本地模型配置弹窗。
- **Phase 2**：接入真实 Ollama / LM Studio 全链路（对话提炼大纲、OOC 深度复核、时间线冲突检测、世界线推演全部走真实本地模型）。
- **Phase 3**：桌面端打包（Tauri + 本地 SQLite 作品库 + 可选本地 Whisper 离线语音识别）与多作品切换、富文本编辑器（TipTap / ProseMirror）升级。

---

## 第二部分：技术描述文档（Technical Specification）

### 1. 总体架构

```mermaid
flowchart TD
    A["写作主屏 (Editor / Voice Strip / Selection Bar)"] --> B["状态管理与本地持久化 (LocalStorage / SQLite)"]
    A --> C["静默规则守护引擎 (毫秒级词典与规则初筛)"]
    C -->|"命中违和/OOC"| D["边缘书签状态机 (预警点 + 呼吸动画)"]
    A -->|"用户手动触发 AI"| E["Context Assembler (上下文拼装器)"]
    B --> E
    E --> F["System Prompt (核心公理 + 时代锁 + 人物 + 固化定稿)"]
    F --> G["本地模型适配层 (OpenAI 兼容 HTTP)"]
    G --> H["Ollama / LM Studio / vLLM"]
    G -.->|"连接失败优雅回退"| I["本地规则模拟响应"]
```

### 2. 核心技术栈建议
- **当前原型形态**：零依赖单文件 HTML/CSS/JS（`storyweave_journal.html`），双击即可在现代浏览器运行，所有数据与贴图保存在浏览器 `localStorage`。
- **正式桌面端演进推荐**：
  - **外壳**：`Tauri`（体积小、内存低、原生文件系统读写、无跨域限制，轻松直连 `localhost:11434`）。
  - **编辑器内核**：`TipTap` / `ProseMirror`（原生支持区间高亮标记、固化片段 inline/block Mark 锁定、撤销重做历史、Markdown 导入导出）。
  - **本地存储**：`SQLite`（多作品管理、章节版本快照、灵感池全文检索、贴图本地路径引用）。
  - **语音识别**：浏览器 `Web Speech API`（在线/系统听写）+ 可选 `whisper.cpp` 本地离线推理插件。

### 3. 核心数据模型（TypeScript 接口）

```ts
export interface StoryWeaveProject {
  id: string;
  title: string;
  chapterTitle: string;
  content: string;
  env: 'fogport' | 'snow' | 'stars' | 'quiet';
  axiom: string;                    // 最高核心公理（如“雾港沉默法则”）
  eraGuard: {
    preset: string;                 // 写实悬疑 / 传统武侠 / 古代历史 / 硬核科幻 / 东方仙侠
    forbidden: string[];            // 禁止出现的超时代/跨题材元素
    allowlist: string[];            // 创作者显式允许的例外白名单
  };
  characters: Array<{
    id: string;
    name: string;
    role: string;
    traits: string;
    speechStyle: string;
    motivation: string;
    taboo: string;
    metal: 'gold' | 'silver' | 'copper';
  }>;
  timelineNotes: Array<{
    id: string;
    timestamp: string;
    description: string;
    hasConflict: boolean;
  }>;
  inspirations: Array<{
    id: string;
    tag: string;
    text: string;
    used: boolean;
  }>;
  stickers: Array<{
    src: string;                    // DataURL 或本地文件路径
    caption: string;
  }>;
  lockedSpans: string[];            // 用户「固化」的定稿片段，AI 不可改动
}

export interface LocalModelConfig {
  enabled: boolean;
  baseUrl: string;                  // 例：http://localhost:11434/v1
  model: string;                    // 例：qwen2.5:14b / deepseek-r1:14b
  apiKey?: string;
}
```

### 4. 本地大模型 Context 拼装与调用规范
每次用户主动触发 AI（口述扩写、续写、重写、润色、对话提炼）时，由 `Context Assembler` 自动生成结构化 `System Prompt`：
1. **最高优先级**：`核心公理（Axiom）` 与 `衍生铁律`；
2. **硬性边界**：`时代/题材防串台锁`（列出禁止词与允许例外）；
3. **人物约束**：当前出场角色的性格、口癖、动机与底线；
4. **不可变事实**：所有 `lockedSpans`（已固化定稿）；
5. **局部上下文**：当前章节末尾 300–500 字或用户划选片段。

接口统一采用标准 `POST {baseUrl}/chat/completions`（兼容 Ollama、LM Studio、vLLM、llama.cpp），并设置超时与异常捕获：当本地服务不可达或 CORS 未放行时，给出非阻塞 Toast 提示并回退到模拟模式。

### 5. 双层规则守护机制
- **第一层（实时、本地、零成本）**：监听编辑器 `input` 事件，执行毫秒级关键词与正则扫描（时代禁词减去 `allowlist`、基础 OOC 特征词），驱动右侧边缘书签切换 `.alert-warn` / `.alert-danger` 状态。
- **第二层（按需、语义级）**：当用户点击 `手动全检` 或抽屉内复核按钮时，调用本地模型对语义隐含的时代违和、性格跳变与时间线信息差进行深度审查并输出改写建议。

### 6. 安全与隐私
- 默认纯本地运行，**不向任何第三方云端上传手稿、灵感或贴图**。
- 贴图图片在原型版通过 `FileReader` 转 Base64 存储于本地 `localStorage`；正式桌面端改为写入用户本地作品目录，避免占用浏览器存储配额。
- 导出功能纯客户端生成 Blob 下载，支持 `.md` 正文与 `.json` 全量备份。

---

## 第三部分：开源对标矩阵与架构决策记录（ADR）

### 1. 开源创作软件对标矩阵
| 对标维度 | 参考开源项目 | 借鉴要点 | 叙织手帐的差异化设计 |
| :--- | :--- | :--- | :--- |
| **整体长篇结构** | Kindling (MIT)、novelWriter (GPLv3) | 轻量跨平台、纯文本/Markdown 可追溯、大纲/场景与正文联动 | 主屏幕彻底留白给写作，六枚边缘书签平时半藏、悬停微露、选中完全滑出 |
| **人物与设定库** | bibisco (GPL)、Manuskript (GPLv3) | 深度人物档案、场景追踪、卡片视图 | 核心公理（类比《三体》黑暗森林）驱动底层逻辑 + 时代防串台锁 + 静默 OOC 监测 |
| **灵感池卡片** | Blinko | 随时捕捉的轻量卡片流 | 手帐灵感便签 + 贴图 + 语音口述→AI 扩写，一键送入对话或转成大纲 |
| **本地模型接入** | OpenWrite、AI-Writer | 直连 Ollama / 自带 Key，无订阅绑架 | 划选文字「固化（Locked Canon）」保护定稿 + 自动拼装核心公理/人物/时代边界上下文 |
| **极简专注面** | FocusWriter / Ghostwriter | 打开即是纯粹写作纸面 | Apple 美学毛玻璃 + 锤子 OS 精致无框拟物图标 + 间断性动态世界环境渲染 |

### 2. ADR-001：正式工程技术栈决策（已确认）
- **决策日期**：2026-12-26
- **决策状态**：已采纳（Accepted）
- **核心选型**：
  - **前端框架**：`React 18` + `TypeScript` + `Vite`（开发快、生态成熟、易于后续打包桌面端）
  - **编辑器内核**：`TipTap`（基于 `ProseMirror`），原生支持富文本/Markdown、撤销重做、区间高亮与**选中文字内联固化锁定**
  - **桌面端演进**：预留 `Tauri` 打包能力（低内存、原生文件系统、无浏览器跨域限制，直连本地 `Ollama` / `LM Studio`）
  - **数据存储**：Web 阶段使用 `IndexedDB`（或 `localStorage` 轻量回退），桌面端切换 `SQLite`
  - **UI 与美学**：Apple 通透毛玻璃美学 + 干净空白写作纸面 + 六枚无外框差异化拟物边缘图标（公理法典、外滩时代剪影、层叠人物剪影、翡翠分叉世界线、四角闪光灵感、流光虹彩 AI 球）
  - **语音输入**：浏览器原生 `Web Speech API`（`zh-CN`），后续可选接本地 `whisper.cpp` 离线识别
- **工程目录**：`/home/antigravity/storyweave`

