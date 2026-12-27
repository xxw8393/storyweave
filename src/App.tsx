import React, { useEffect, useMemo, useRef, useState } from 'react';
import Highlight from '@tiptap/extension-highlight';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { buildSystemPrompt, callLocalChat, testLocalModel } from './ai';
import { DEFAULT_MODEL_CONFIG, DEFAULT_PROJECT, ERA_PRESETS } from './defaultData';
import { deleteProjectFromDB, loadAllProjects, loadModelConfig, saveModelConfig, saveProjectToDB } from './storage';
import { EdgeTabId, EnvMode, LocalModelConfig, StoryWeaveProject } from './types';

export default function App() {
  const [projects, setProjects] = useState<StoryWeaveProject[]>([DEFAULT_PROJECT]);
  const [activeId, setActiveId] = useState<string>(DEFAULT_PROJECT.id);
  const project = useMemo(
    () => projects.find((p) => p.id === activeId) || projects[0] || DEFAULT_PROJECT,
    [projects, activeId]
  );
  const setProject = (updater: (prev: StoryWeaveProject) => StoryWeaveProject) => {
    setProjects((prevList) =>
      prevList.map((item) => {
        if (item.id !== project.id) return item;
        const next = updater(item);
        void saveProjectToDB(next);
        return next;
      })
    );
  };

  const [modelCfg, setModelCfg] = useState<LocalModelConfig>(DEFAULT_MODEL_CONFIG);
  const [activeTab, setActiveTab] = useState<EdgeTabId | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);
  const [modelStatus, setModelStatus] = useState('');
  const [toast, setToast] = useState('');
  const [selectedText, setSelectedText] = useState('');
  const [newAllow, setNewAllow] = useState('');
  const [newInsp, setNewInsp] = useState('');
  const [inspFilter, setInspFilter] = useState('全部');
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([
    { role: 'ai', text: '把你的脑洞告诉我，我们可以聊出反转与冲突，再一键提炼成新章节。' },
  ]);
  const [chatInput, setChatInput] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beaconRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<any>(null);

  const activeChapter = useMemo(() => {
    const list = project.chapters && project.chapters.length > 0
      ? project.chapters
      : [{ id: 'ch_1', title: project.chapterTitle || '第一章', contentHtml: project.contentHtml || '' }];
    return list.find((c) => c.id === project.activeChapterId) || list[0];
  }, [project]);

  const editor = useEditor({
    extensions: [StarterKit, Highlight.configure({ multicolor: true })],
    content: activeChapter.contentHtml,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      setProject((prev) => {
        const list = prev.chapters && prev.chapters.length > 0
          ? prev.chapters
          : [{ id: 'ch_1', title: prev.chapterTitle || '第一章', contentHtml: prev.contentHtml || '' }];
        const nextChapters = list.map((c) =>
          c.id === (prev.activeChapterId || list[0].id) ? { ...c, contentHtml: html } : c
        );
        return { ...prev, chapters: nextChapters, contentHtml: html };
      });
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to } = ed.state.selection;
      const txt = ed.state.doc.textBetween(from, to, ' ').trim();
      setSelectedText(txt.length >= 2 ? txt : '');
    },
  });

  const plainText = editor ? editor.getText() : '';
  const wordCount = useMemo(() => plainText.replace(/\s/g, '').length, [plainText]);
  const bookWordCount = useMemo(() => {
    const list = project.chapters || [];
    return list.reduce((sum, c) => sum + c.contentHtml.replace(/<[^>]+>/g, '').replace(/\s/g, '').length, 0);
  }, [project.chapters]);

  const alerts = useMemo(() => {
    const activeForbidden = project.forbidden.filter((w) => !project.allowlist.includes(w));
    const era = activeForbidden.filter((w) => plainText.includes(w));
    const ooc = ['惊恐地大叫', '求求你别杀我', '吓哭了'].filter((w) => plainText.includes(w));
    return { era, ooc };
  }, [plainText, project.forbidden, project.allowlist]);

  const switchChapter = (chId: string) => {
    const list = project.chapters || [];
    const target = list.find((c) => c.id === chId);
    if (!target) return;
    setProject((p) => ({ ...p, activeChapterId: chId, chapterTitle: target.title, contentHtml: target.contentHtml }));
    if (editor) editor.commands.setContent(target.contentHtml || '<p></p>');
  };

  const addChapter = () => {
    const nextNum = (project.chapters || []).length + 1;
    const title = window.prompt('新章节标题：', `第 ${nextNum} 章 · 未命名`);
    if (!title || !title.trim()) return;
    const newCh = { id: `ch_${Date.now()}`, title: title.trim(), contentHtml: '<p></p>' };
    setProject((p) => ({
      ...p,
      chapters: [...(p.chapters || []), newCh],
      activeChapterId: newCh.id,
      chapterTitle: newCh.title,
      contentHtml: newCh.contentHtml,
    }));
    if (editor) editor.commands.setContent('<p></p>');
    showToast(`已新增「${newCh.title}」`);
  };

  const deleteCurrentChapter = () => {
    const list = project.chapters || [];
    if (list.length <= 1) {
      showToast('至少保留一章');
      return;
    }
    if (!window.confirm(`确认删除「${activeChapter.title}」吗？`)) return;
    const nextList = list.filter((c) => c.id !== activeChapter.id);
    setProject((p) => ({
      ...p,
      chapters: nextList,
      activeChapterId: nextList[0].id,
      chapterTitle: nextList[0].title,
      contentHtml: nextList[0].contentHtml,
    }));
    if (editor) editor.commands.setContent(nextList[0].contentHtml || '<p></p>');
    showToast('已删除章节');
  };

  const exportFullMarkdown = () => {
    const list = project.chapters || [{ id: 'ch_1', title: project.chapterTitle, contentHtml: project.contentHtml }];
    const lines = [`# 《${project.title}》`, '', `> 核心公理：${project.axiom}`, ''];
    list.forEach((c) => {
      const text = c.contentHtml
        .replace(/<\/p>\s*<p>/gi, '\n\n')
        .replace(/<[^>]+>/g, '')
        .trim();
      lines.push(`## ${c.title}`, '', text || '（待撰写）', '');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.title || '小说'}_全书导出.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('已导出全书 Markdown');
  };

  const exportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.title || 'storyweave'}_备份.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('已导出 JSON 备份');
  };

  const importJsonBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StoryWeaveProject;
        if (!parsed.title && !parsed.chapterTitle) throw new Error('invalid');
        const restored: StoryWeaveProject = {
          ...DEFAULT_PROJECT,
          ...parsed,
          id: parsed.id || `proj_${Date.now()}`,
        };
        setProjects((prev) => [restored, ...prev.filter((p) => p.id !== restored.id)]);
        setActiveId(restored.id);
        void saveProjectToDB(restored);
        const firstCh = restored.chapters?.[0];
        if (editor) editor.commands.setContent(firstCh?.contentHtml || restored.contentHtml || '<p></p>');
        showToast(`已导入恢复《${restored.title}》`);
      } catch {
        showToast('⚠ 备份文件格式无效');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  useEffect(() => {
    void loadAllProjects().then((list) => {
      setProjects(list);
      setActiveId(list[0].id);
      if (editor) editor.commands.setContent(list[0].contentHtml || '');
    });
    void loadModelConfig().then(setModelCfg);
  }, []);

  useEffect(() => {
    void saveModelConfig(modelCfg);
  }, [modelCfg]);

  const switchProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    setActiveId(id);
    if (editor) editor.commands.setContent(target.contentHtml || '');
    showToast(`已切换至《${target.title}》`);
  };

  const createNewProject = () => {
    const name = window.prompt('新作品名称：', '未命名作品');
    if (!name || !name.trim()) return;
    const newProj: StoryWeaveProject = {
      ...DEFAULT_PROJECT,
      id: `proj_${Date.now()}`,
      title: name.trim(),
      chapterTitle: '第一章 · 序幕',
      contentHtml: '<p></p>',
      lockedSpans: [],
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveId(newProj.id);
    void saveProjectToDB(newProj);
    if (editor) editor.commands.setContent('<p></p>');
    showToast(`已创建《${newProj.title}》`);
  };

  const deleteCurrentProject = () => {
    if (projects.length <= 1) {
      showToast('至少保留一部作品');
      return;
    }
    if (!window.confirm(`确认删除《${project.title}》吗？`)) return;
    const nextList = projects.filter((p) => p.id !== project.id);
    void deleteProjectFromDB(project.id);
    setProjects(nextList);
    setActiveId(nextList[0].id);
    if (editor) editor.commands.setContent(nextList[0].contentHtml || '');
    showToast('已删除作品');
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  // Dynamic ambient environment canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = (canvas.width = window.innerWidth);
    let H = (canvas.height = window.innerHeight);
    let raf = 0;
    let intensity = 0.7;

    const count = project.env === 'quiet' ? 0 : project.env === 'fogport' ? 85 : 65;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      len: project.env === 'fogport' ? 12 + Math.random() * 14 : 1.5 + Math.random() * 2.5,
      speed: project.env === 'fogport' ? 5.5 + Math.random() * 5 : 0.4 + Math.random() * 0.9,
      drift: project.env === 'fogport' ? -1.3 : (Math.random() - 0.5) * 0.5,
      alpha: 0.14 + Math.random() * 0.3,
    }));

    const onResize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const pulse = setInterval(() => {
      if (project.env === 'fogport' && beaconRef.current) {
        beaconRef.current.classList.add('on');
        intensity = 0.9;
        setTimeout(() => {
          beaconRef.current?.classList.remove('on');
          intensity = 0.45;
        }, 3000);
      } else {
        intensity = intensity > 0.6 ? 0.35 : 0.78;
      }
    }, 9000);

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      for (const p of particles) {
        p.x += p.drift;
        p.y += p.speed;
        if (p.y > H + 20) {
          p.y = -20;
          p.x = Math.random() * W;
        }
        ctx.globalAlpha = p.alpha * intensity;
        if (project.env === 'fogport') {
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.drift * 1.8, p.y + p.len);
          ctx.stroke();
        } else {
          ctx.fillStyle = project.env === 'snow' ? '#94a3b8' : '#818cf8';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.len, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(pulse);
      window.removeEventListener('resize', onResize);
    };
  }, [project.env]);

  async function callLocalLLM(_system: string, user: string): Promise<string | null> {
    return callLocalChat(modelCfg, buildSystemPrompt(project), user);
  }

  const toggleVoice = () => {
    if (isRecording) {
      recRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      showToast('当前浏览器不支持原生语音识别，可直接输入概述');
      return;
    }
    const rec = new SR();
    rec.lang = 'zh-CN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => setIsRecording(true);
    rec.onresult = (ev: any) => {
      let t = '';
      for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
      setVoiceInput(t);
    };
    rec.onend = () => setIsRecording(false);
    recRef.current = rec;
    rec.start();
  };

  const expandVoiceOutline = async () => {
    const summary = voiceInput.trim();
    if (!summary || !editor) return;
    const llmText = await callLocalLLM(
      `你是文学创作助手，严格遵守核心公理：${project.axiom}`,
      `请将以下口述概述扩写为富有画面感的中文正文：\n${summary}`
    );
    const out =
      llmText ||
      `夜色沉得像一块拧不出水的黑布。${summary.replace(/。$/, '')}。空气里浮着潮湿的铁锈味，远处雾笛断续拉长。`;
    editor.chain().focus('end').insertContent(`<p>${out}</p>`).run();
    setVoiceInput('');
    showToast(llmText ? '本地模型已扩写进正文' : '已将口述概述扩写进正文');
  };

  const saveSnapshot = (label: string) => {
    if (!editor) return;
    const snap = {
      id: `snap_${Date.now()}`,
      chapterId: activeChapter.id,
      label,
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      contentHtml: editor.getHTML(),
    };
    setProject((prev) => ({
      ...prev,
      snapshots: [snap, ...(prev.snapshots || [])].slice(0, 12),
    }));
  };

  const lockSelected = () => {
    if (!selectedText || !editor) return;
    editor.chain().focus().setHighlight({ color: '#fde68a' }).run();
    setProject((prev) => ({
      ...prev,
      lockedSpans: prev.lockedSpans.includes(selectedText) ? prev.lockedSpans : [selectedText, ...prev.lockedSpans],
      aiLog: `🔒 已固化片段（已标为淡金底色，后续 AI 重写/扩写将跳过）：\n“${selectedText.slice(0, 80)}”`,
    }));
    showToast('已固化并高亮选中片段');
    setActiveTab('ai');
  };

  const rewriteSelected = async (mode: 'rewrite' | 'polish') => {
    if (!selectedText || !editor) return;
    const locked = project.lockedSpans.some((s) => selectedText.includes(s) || s.includes(selectedText));
    if (locked) {
      showToast('⚠ 该片段已固化，请先解除固化');
      return;
    }
    saveSnapshot(mode === 'polish' ? 'AI 润色前' : 'AI 重写前');
    const llm = await callLocalLLM(
      `严格遵守核心公理：${project.axiom}。严禁改动已固化片段：${project.lockedSpans.join(' / ')}`,
      `${mode === 'polish' ? '仅润色' : '仅重写'}以下片段：\n${selectedText}`
    );
    const out =
      llm ||
      (mode === 'polish'
        ? `${selectedText.replace(/。$/, '')}——空气像一根绷紧的弦。`
        : `${selectedText.replace(/。$/, '')}。灯光在潮湿木纹上微晃，沉默比质问更有压迫感。`);
    editor.chain().focus().insertContent(out).run();
    showToast(mode === 'polish' ? '已润色选中片段（已自动存快照）' : '已重写选中片段（已自动存快照）');
  };

  const triggerAI = async (mode: 'continue' | 'check') => {
    if (!editor) return;
    if (mode === 'check') {
      const msg = alerts.era.length
        ? `发现时代违和词：${alerts.era.join('、')}`
        : alerts.ooc.length
        ? `发现潜在 OOC：${alerts.ooc.join('、')}`
        : '✓ 全面体检通过：符合核心公理、时代边界与人物人设。';
      setProject((p) => ({ ...p, aiLog: msg }));
      setActiveTab('ai');
      return;
    }
    const llm = await callLocalLLM(
      `你是文学创作助手，严格遵守核心公理：${project.axiom}`,
      `请接着下面内容写一段（约80字）：\n${plainText.slice(-400)}`
    );
    editor
      .chain()
      .focus('end')
      .insertContent(`<p>${llm || '“五年前你没说完的话，今晚打算继续咽下去吗？”苏晚收起雨伞，雨水顺着伞骨滴落。'}</p>`)
      .run();
    showToast(llm ? '本地模型已续写' : '已按人设续写');
  };

  const handleStickerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProject((p) => ({ ...p, stickers: [{ src: String(reader.result), cap: file.name.slice(0, 14) }, ...p.stickers] }));
      showToast('已贴入图片');
    };
    reader.readAsDataURL(file);
  };

  const sendBrainstorm = async () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatMsgs((prev) => [...prev, { role: 'user', text }]);
    setChatInput('');
    const llm = await callLocalLLM('', `脑洞讨论：${text}\n请结合核心公理与人物人设给出简洁有张力的剧情建议。`);
    const reply =
      llm ||
      `这个点子很有张力！建议分两步埋进剧情：先用细节侧面暗示「${text.slice(0, 18)}」，再在下一场对峙里引爆人物两难。你可以点下方「提炼成新章节」直接建章。`;
    setChatMsgs((prev) => [...prev, { role: 'ai', text: reply }]);
  };

  const distillChatToChapter = () => {
    const lastUser = [...chatMsgs].reverse().find((m) => m.role === 'user')?.text || '脑洞新章';
    const nextNum = (project.chapters || []).length + 1;
    const newCh = {
      id: `ch_${Date.now()}`,
      title: `第 ${nextNum} 章 · ${lastUser.slice(0, 12)}`,
      contentHtml: `<p>${lastUser}</p>`,
    };
    setProject((p) => ({
      ...p,
      chapters: [...(p.chapters || []), newCh],
      activeChapterId: newCh.id,
      chapterTitle: newCh.title,
      contentHtml: newCh.contentHtml,
    }));
    if (editor) editor.commands.setContent(newCh.contentHtml);
    showToast(`已从脑洞提炼「${newCh.title}」`);
  };

  const changeEraPreset = (preset: string) => {
    const list = ERA_PRESETS[preset];
    if (!list) return;
    setProject((p) => ({ ...p, eraPreset: preset, forbidden: [...list], allowlist: [] }));
    showToast(`已切换时代锁：${preset}`);
  };

  const testModel = async () => {
    setModelStatus('测试中...');
    const res = await testLocalModel(modelCfg);
    setModelStatus(res.message);
  };

  const toggleTab = (tab: EdgeTabId) => setActiveTab((prev) => (prev === tab ? null : tab));

  return (
    <>
      <canvas ref={canvasRef} id="envCanvas" />
      <div ref={beaconRef} className="beacon-sweep" />

      <div className="app">
        <header className="topbar">
          <div className="brand">
            <div className="brand-seal">织</div>
            <span>叙织手帐</span>
            <select
              value={project.id}
              onChange={(e) => switchProject(e.target.value)}
              style={{ marginLeft: 4, padding: '3px 8px', fontSize: 12.5 }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  《{p.title}》
                </option>
              ))}
            </select>
            <button onClick={createNewProject} style={{ padding: '4px 10px', fontSize: 12 }}>
              + 新建
            </button>
            {projects.length > 1 && (
              <button onClick={deleteCurrentProject} style={{ padding: '4px 8px', fontSize: 12 }}>
                删
              </button>
            )}
          </div>
          <div className="top-controls">
            <select value={project.env} onChange={(e) => setProject((p) => ({ ...p, env: e.target.value as EnvMode }))}>
              <option value="fogport">环境：雾港雨夜</option>
              <option value="snow">环境：竹林微雪</option>
              <option value="stars">环境：星际尘埃</option>
              <option value="quiet">环境：静谧书房</option>
            </select>
            <button onClick={exportFullMarkdown}>导出 MD</button>
            <button onClick={exportJsonBackup}>备份</button>
            <label style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
              <span
                style={{
                  border: '1px solid var(--hairline)',
                  background: 'rgba(255, 255, 255, 0.85)',
                  borderRadius: 999,
                  padding: '6px 13px',
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                导入
              </span>
              <input type="file" accept="application/json" style={{ display: 'none' }} onChange={importJsonBackup} />
            </label>
            <button onClick={() => setFocusMode((v) => !v)}>{focusMode ? '退出专注' : '专注'}</button>
            <button onClick={() => setShowModelModal(true)}>
              {modelCfg.enabled ? `● ${modelCfg.model}` : '⚙ 本地模型'}
            </button>
          </div>
        </header>

        <div className="stage" style={focusMode ? { paddingRight: 28, paddingLeft: 28 } : undefined}>
          <div className="journal-page" style={focusMode ? { maxWidth: 760 } : undefined}>
            <div className="page-meta" style={{ gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 220 }}>
                <select
                  value={activeChapter.id}
                  onChange={(e) => switchChapter(e.target.value)}
                  style={{ maxWidth: 200, padding: '4px 8px', fontSize: 12.5 }}
                >
                  {(project.chapters || [activeChapter]).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <button onClick={addChapter} style={{ padding: '4px 9px', fontSize: 12 }}>+ 章</button>
                {(project.chapters || []).length > 1 && (
                  <button onClick={deleteCurrentChapter} style={{ padding: '4px 8px', fontSize: 12 }}>删</button>
                )}
                <input
                  className="chapter-input"
                  style={{ fontSize: 18, width: '100%', minWidth: 120 }}
                  value={activeChapter.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setProject((p) => ({
                      ...p,
                      chapterTitle: nextTitle,
                      chapters: (p.chapters || []).map((c) =>
                        c.id === activeChapter.id ? { ...c, title: nextTitle } : c
                      ),
                    }));
                  }}
                />
              </div>
              <div className="meta-right">
                <span>本章 {wordCount} / {project.dailyGoal || 2000} 字</span>
                <span>全书 {bookWordCount} 字</span>
                <span>已保存</span>
              </div>
            </div>

            {selectedText && editor && (
              <div className="sel-toolbar">
                <button style={{ padding: '3px 8px', fontWeight: 700 }} onClick={() => editor.chain().focus().toggleBold().run()} title="加粗">B</button>
                <button style={{ padding: '3px 8px', fontStyle: 'italic' }} onClick={() => editor.chain().focus().toggleItalic().run()} title="斜体">I</button>
                {['#fef08a', '#bbf7d0', '#bae6fd', '#fecdd3'].map((c) => (
                  <button
                    key={c}
                    title="荧光笔高亮"
                    style={{ width: 18, height: 18, padding: 0, borderRadius: '50%', background: c, border: '1px solid rgba(0,0,0,0.16)' }}
                    onClick={() => editor.chain().focus().toggleHighlight({ color: c }).run()}
                  />
                ))}
                <button style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => editor.chain().focus().unsetHighlight().run()} title="清除高亮">无</button>
                <button className="primary" onClick={lockSelected}>🔒 固化</button>
                <button onClick={() => rewriteSelected('rewrite')}>↻ 重写</button>
                <button onClick={() => rewriteSelected('polish')}>✦ 润色</button>
              </div>
            )}

            <div className="editor-wrap">
              <EditorContent editor={editor} />
            </div>

            {showVoice && (
              <div className="voice-strip">
                {isRecording && <span className="badge danger">● 正在聆听…</span>}
                <input
                  style={{ flex: 1, minWidth: 200 }}
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                  placeholder="口述或输入一段剧情概述…"
                />
                <button onClick={toggleVoice}>{isRecording ? '停止' : '开始说话'}</button>
                <button className="primary" onClick={expandVoiceOutline}>✦ AI 扩写进正文</button>
                <button onClick={() => setShowVoice(false)}>收起</button>
              </div>
            )}

            <div className="ai-bar">
              <div className="ai-bar-left">
                <button className="primary" onClick={() => setShowVoice(true)}>🎙 语音口述→扩写</button>
                <button onClick={() => triggerAI('continue')}>✦ 续写</button>
                <button onClick={() => triggerAI('check')}>手动全检</button>
                <button onClick={() => toggleTab('scrapbook')}>+ 灵感 / 贴图</button>
              </div>
              <div className="env-status">
                <span className={`dot ${alerts.era.length ? 'danger' : alerts.ooc.length ? 'warn' : ''}`} />
                <span>
                  {alerts.era.length
                    ? `时代边界预警：${alerts.era.join('、')}`
                    : alerts.ooc.length
                    ? '人物人设检测到潜在 OOC'
                    : '世界规则正常 · 边缘书签静默守护中'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Edge Frameless Tucked-In Bookmarks */}
      <div className="edge-tabs">
        <button className={`edge-tab ${activeTab === 'axiom' ? 'active' : ''}`} onClick={() => toggleTab('axiom')} title="核心公理">
          <span className="tab-dot" />
          <svg width="52" height="52" viewBox="0 0 36 36" fill="none">
            <defs>
              <linearGradient id="gCodex" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3a4ff"/><stop offset="50%" stopColor="#6d4db8"/><stop offset="100%" stopColor="#3c2270"/></linearGradient>
              <linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fff0b3"/><stop offset="50%" stopColor="#d4a02c"/><stop offset="100%" stopColor="#8a5a08"/></linearGradient>
            </defs>
            <path d="M7 6a2.5 2.5 0 0 1 2.5-2.5H27a2 2 0 0 1 2 2V29a2 2 0 0 1-2 2H9.5A2.5 2.5 0 0 1 7 28.5V6z" fill="url(#gCodex)" stroke="#f6dfa0" strokeWidth="1.3"/>
            <rect x="7" y="4" width="4.2" height="26.5" rx="1.2" fill="rgba(45,20,85,0.45)"/>
            <rect x="13" y="8" width="13" height="2.2" rx="1" fill="url(#gGold)"/>
            <circle cx="19.5" cy="18" r="5" fill="url(#gGold)" stroke="#fff7d6" strokeWidth="0.7"/>
            <path d="M19.5 14.8l1.1 2.1 2.1 1.1-2.1 1.1-1.1 2.1-1.1-2.1-2.1-1.1 2.1-1.1z" fill="#4a2b00"/>
          </svg>
        </button>

        <button className={`edge-tab ${activeTab === 'era' ? 'active' : ''} ${alerts.era.length ? 'alert-danger' : ''}`} onClick={() => toggleTab('era')} title="时代边界 · 外滩">
          <span className="tab-dot" />
          <svg width="58" height="48" viewBox="0 0 60 48" fill="none">
            <defs>
              <linearGradient id="gBund" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f6c177"/><stop offset="52%" stopColor="#c96b45"/><stop offset="100%" stopColor="#6b2e26"/></linearGradient>
            </defs>
            <path d="M5 42 V28 Q5 21 12 21 Q19 21 19 28 V42 Z" fill="url(#gBund)" stroke="#ffe8c2" strokeWidth="0.9"/>
            <path d="M21 42 V13 L25 9 L29 5 L33 9 L37 13 V42 Z" fill="url(#gBund)" stroke="#ffe8c2" strokeWidth="1"/>
            <circle cx="29" cy="18" r="4.2" fill="#fff8e1" stroke="#6b2e26" strokeWidth="0.8"/>
            <path d="M39 42 V22 L45 14 L51 22 V42 Z" fill="url(#gBund)" stroke="#ffe8c2" strokeWidth="0.9"/>
            <rect x="2" y="40.5" width="54" height="4.5" rx="2" fill="#4a1f1a" stroke="#f6c177" strokeWidth="0.8"/>
          </svg>
        </button>

        <button className={`edge-tab ${activeTab === 'chars' ? 'active' : ''} ${alerts.ooc.length ? 'alert-warn' : ''}`} onClick={() => toggleTab('chars')} title="人物人设">
          <span className="tab-dot" />
          <svg width="54" height="48" viewBox="0 0 54 48" fill="none">
            <defs>
              <linearGradient id="gBustFront" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f6d5c1"/><stop offset="52%" stopColor="#d48c6a"/><stop offset="100%" stopColor="#9e5638"/></linearGradient>
              <linearGradient id="gBustBack" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#dbe4f0"/><stop offset="55%" stopColor="#94a3b8"/><stop offset="100%" stopColor="#58667a"/></linearGradient>
            </defs>
            <circle cx="35.5" cy="15.5" r="5.6" fill="url(#gBustBack)" stroke="rgba(255,255,255,0.85)" strokeWidth="1"/>
            <path d="M25.5 39.5 C26.2 29.8, 30.2 24.5, 35.5 24.5 C41 24.5, 45 29.8, 45.8 39.5 C45.9 40.8, 44.8 41.8, 43.5 41.8 H27.5 C26.2 41.8, 25.4 40.8, 25.5 39.5 Z" fill="url(#gBustBack)" stroke="rgba(255,255,255,0.8)" strokeWidth="1"/>
            <circle cx="21" cy="14" r="6.8" fill="url(#gBustFront)" stroke="#fff8f3" strokeWidth="1.2"/>
            <path d="M8.5 41 C9.2 29.5, 14.2 23.2, 21 23.2 C27.8 23.2, 32.8 29.5, 33.5 41 C33.6 42.6, 32.3 43.8, 30.7 43.8 H11.3 C9.7 43.8, 8.4 42.6, 8.5 41 Z" fill="url(#gBustFront)" stroke="#fff8f3" strokeWidth="1.2"/>
          </svg>
        </button>

        <button className={`edge-tab ${activeTab === 'timeline' ? 'active' : ''}`} onClick={() => toggleTab('timeline')} title="世界线">
          <span className="tab-dot" />
          <svg width="52" height="46" viewBox="0 0 36 36" fill="none">
            <path d="M6 25 C12 25, 13 18, 19 18 L30 18" stroke="#14b8a6" strokeWidth="2.4" strokeLinecap="round"/>
            <path d="M14 21 C18 21, 19 10, 29 10" stroke="#34d399" strokeWidth="2" strokeLinecap="round"/>
            <path d="M19 18 C22 18, 23 26, 29 26" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="6.5" cy="25" r="2.8" fill="#0f766e" stroke="#fff" strokeWidth="0.9"/>
            <circle cx="29" cy="10" r="2.8" fill="#34d399" stroke="#fff" strokeWidth="0.9"/>
            <circle cx="29" cy="18" r="2.8" fill="#14b8a6" stroke="#fff" strokeWidth="0.9"/>
            <circle cx="29" cy="26" r="2.6" fill="#f59e0b" stroke="#fff" strokeWidth="0.9"/>
          </svg>
        </button>

        <button className={`edge-tab ${activeTab === 'scrapbook' ? 'active' : ''}`} onClick={() => toggleTab('scrapbook')} title="灵感">
          <span className="tab-dot" />
          <svg width="50" height="50" viewBox="0 0 36 36" fill="none">
            <defs>
              <radialGradient id="gSpark" cx="40%" cy="35%" r="65%"><stop offset="0%" stopColor="#ffffff"/><stop offset="55%" stopColor="#fde047"/><stop offset="100%" stopColor="#eab308"/></radialGradient>
            </defs>
            <path d="M17 4 L19.8 13.8 L29.5 16.5 L19.8 19.2 L17 29 L14.2 19.2 L4.5 16.5 L14.2 13.8 Z" fill="url(#gSpark)" stroke="#fff" strokeWidth="1"/>
            <path d="M27.5 6 L28.6 9.4 L32 10.5 L28.6 11.6 L27.5 15 L26.4 11.6 L23 10.5 L26.4 9.4 Z" fill="#fef08a"/>
          </svg>
        </button>

        <button className={`edge-tab ${activeTab === 'ai' ? 'active' : ''}`} onClick={() => toggleTab('ai')} title="AI 助手">
          <span className="tab-dot" />
          <svg width="50" height="48" viewBox="0 0 48 48" fill="none">
            <defs>
              <radialGradient id="gAiOrb" cx="32%" cy="28%" r="72%"><stop offset="0%" stopColor="#e0f2fe"/><stop offset="32%" stopColor="#60a5fa"/><stop offset="68%" stopColor="#8b5cf6"/><stop offset="100%" stopColor="#ec4899"/></radialGradient>
            </defs>
            <circle cx="24" cy="24" r="14.5" fill="url(#gAiOrb)" stroke="rgba(255,255,255,0.85)" strokeWidth="1.3"/>
            <ellipse cx="24" cy="24" rx="19" ry="7.5" transform="rotate(-24 24 24)" stroke="#8b5cf6" strokeWidth="2" fill="none" opacity="0.8"/>
            <path d="M24 14.5 L26 22 L33.5 24 L26 26 L24 33.5 L22 26 L14.5 24 L22 22 Z" fill="#ffffff"/>
          </svg>
        </button>
      </div>

      {/* Slide-out Drawer */}
      <aside className={`drawer ${activeTab ? 'open' : ''}`}>
        <div className="drawer-head">
          <span>
            {activeTab === 'axiom' && '核心公理'}
            {activeTab === 'era' && '时代边界'}
            {activeTab === 'chars' && '人物人设'}
            {activeTab === 'timeline' && '世界线'}
            {activeTab === 'scrapbook' && '灵感'}
            {activeTab === 'ai' && 'AI 助手'}
          </span>
          <button onClick={() => setActiveTab(null)}>收起</button>
        </div>
        <div className="drawer-body">
          {activeTab === 'axiom' && (
            <>
              <div className="note-card axiom">
                <span className="badge accent">全书最高公理</span>
                <p style={{ marginTop: 6 }}>{project.axiom}</p>
              </div>
              <textarea rows={4} value={project.axiom} onChange={(e) => setProject((p) => ({ ...p, axiom: e.target.value }))} />
            </>
          )}

          {activeTab === 'era' && (
            <>
              {alerts.era.length > 0 ? (
                <div className="note-card danger">⚠ 当前正文命中违禁词：{alerts.era.join('、')}</div>
              ) : (
                <div className="note-card"><span className="badge ok">通过</span> 未发现超时代 / 跨题材元素。</div>
              )}
              <div className="note-card">
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 4 }}>禁止元素：</div>
                {project.forbidden.filter((w) => !project.allowlist.includes(w)).join('、')}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input style={{ flex: 1 }} value={newAllow} onChange={(e) => setNewAllow(e.target.value)} placeholder="允许例外元素…" />
                <button
                  onClick={() => {
                    if (!newAllow.trim()) return;
                    setProject((p) => ({ ...p, allowlist: [...p.allowlist, newAllow.trim()] }));
                    setNewAllow('');
                  }}
                >
                  + 允许
                </button>
              </div>
            </>
          )}

          {activeTab === 'chars' && (
            <>
              <button
                className="primary"
                onClick={() => {
                  const name = window.prompt('新角色姓名：');
                  if (!name || !name.trim()) return;
                  const role = window.prompt('角色定位：', '配角') || '配角';
                  const rule = window.prompt('人设与说话风格约束：', '待补充') || '待补充';
                  const metals: Array<'gold' | 'silver' | 'copper'> = ['gold', 'silver', 'copper'];
                  const metal = metals[project.chars.length % 3];
                  setProject((p) => ({
                    ...p,
                    chars: [...p.chars, { id: `c_${Date.now()}`, name: name.trim(), role: role.trim(), rule: rule.trim(), metal }],
                  }));
                }}
              >
                + 新增人物
              </button>
              {project.chars.map((c) => (
                <div key={c.id} className="note-card" style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
                  <div className={`metal-avatar ${c.metal}`}>{c.name[0]}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong>{c.name}</strong> <span className="badge accent">{c.role}</span>
                      </div>
                      <button
                        style={{ padding: '2px 7px', fontSize: 11 }}
                        onClick={() => setProject((p) => ({ ...p, chars: p.chars.filter((x) => x.id !== c.id) }))}
                      >
                        删
                      </button>
                    </div>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: 12, marginTop: 4 }}>{c.rule}</div>
                  </div>
                </div>
              ))}
            </>
          )}

          {activeTab === 'timeline' && (
            <>
              <button
                className="primary"
                onClick={() => {
                  const t = window.prompt('时间点（如 Day 3 · 22:00）：', `Day ${project.timelineNotes.length + 1}`);
                  if (!t || !t.trim()) return;
                  const desc = window.prompt('事件与角色轨迹说明：', '') || '';
                  setProject((p) => ({
                    ...p,
                    timelineNotes: [...p.timelineNotes, { id: `t_${Date.now()}`, t: t.trim(), desc: desc.trim(), warn: false }],
                  }));
                }}
              >
                + 添加时间线节点
              </button>
              {project.timelineNotes.map((n) => (
                <div key={n.id} className="note-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="badge ok">{n.t}</span>
                    <button
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={() => setProject((p) => ({ ...p, timelineNotes: p.timelineNotes.filter((x) => x.id !== n.id) }))}
                    >
                      删
                    </button>
                  </div>
                  <div style={{ marginTop: 4 }}>{n.desc}</div>
                </div>
              ))}
            </>
          )}

          {activeTab === 'scrapbook' && (
            <>
              <div style={{ display: 'flex', gap: 6 }}>
                <input style={{ flex: 1 }} value={newInsp} onChange={(e) => setNewInsp(e.target.value)} placeholder="随手记一条灵感…" />
                <button
                  className="primary"
                  onClick={() => {
                    if (!newInsp.trim()) return;
                    setProject((p) => ({ ...p, inspirations: [{ id: String(Date.now()), tag: '灵感', text: newInsp.trim() }, ...p.inspirations] }));
                    setNewInsp('');
                  }}
                >
                  添加
                </button>
              </div>
              <label style={{ border: '1px dashed rgba(0,0,0,0.2)', borderRadius: 10, padding: 9, textAlign: 'center', fontSize: 12, color: 'var(--ink-secondary)', cursor: 'pointer' }}>
                + 上传参考图 / 贴图（仅存本地）
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleStickerUpload} />
              </label>
              {project.stickers.length > 0 && (
                <div className="sticker-grid">
                  {project.stickers.map((s, idx) => (
                    <div key={idx} className="sticker-card">
                      <img src={s.src} alt={s.cap} />
                      <div className="cap">{s.cap}</div>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {['全部', '伏笔', '台词', '灵感'].map((tag) => (
                  <button
                    key={tag}
                    className={inspFilter === tag ? 'primary' : ''}
                    style={{ padding: '2px 9px', fontSize: 11.5 }}
                    onClick={() => setInspFilter(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              {project.inspirations
                .filter((n) => inspFilter === '全部' || n.tag === inspFilter)
                .map((n) => (
                <div key={n.id} className="note-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="badge accent">{n.tag}</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        style={{ padding: '2px 7px', fontSize: 11 }}
                        onClick={() => {
                          if (!editor) return;
                          editor.chain().focus('end').insertContent(`<p>${n.text}</p>`).run();
                          showToast('已插入正文末尾');
                        }}
                      >
                        插入
                      </button>
                      <button
                        style={{ padding: '2px 7px', fontSize: 11 }}
                        onClick={() => setProject((p) => ({ ...p, inspirations: p.inspirations.filter((x) => x.id !== n.id) }))}
                      >
                        删
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop: 4 }}>{n.text}</div>
                </div>
              ))}
            </>
          )}

          {activeTab === 'ai' && (
            <>
              <div className="note-card" style={{ whiteSpace: 'pre-wrap' }}>{project.aiLog}</div>
              {(project.snapshots || []).length > 0 && (
                <div className="note-card">
                  <strong>版本快照（{(project.snapshots || []).length}）</strong>
                  {(project.snapshots || []).map((snap) => (
                    <div key={snap.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--ink-secondary)', marginTop: 6 }}>
                      <span>{snap.time} · {snap.label}</span>
                      <button
                        style={{ padding: '2px 8px', fontSize: 11 }}
                        onClick={() => {
                          if (!editor) return;
                          editor.commands.setContent(snap.contentHtml);
                          showToast(`已恢复快照：${snap.label}`);
                        }}
                      >
                        恢复
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {project.lockedSpans.length > 0 && (
                <div className="note-card">
                  <strong>已固化定稿（{project.lockedSpans.length}）</strong>
                  {project.lockedSpans.map((s, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--ink-secondary)', marginTop: 6 }}>
                      <span style={{ flex: 1 }}>“{s.slice(0, 36)}{s.length > 36 ? '…' : ''}”</span>
                      <button
                        style={{ padding: '2px 8px', fontSize: 11, flexShrink: 0 }}
                        onClick={() => setProject((p) => ({ ...p, lockedSpans: p.lockedSpans.filter((_, idx) => idx !== i) }))}
                      >
                        解除
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="note-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>脑洞对话</strong>
                  <button className="primary" style={{ padding: '3px 9px', fontSize: 11.5 }} onClick={distillChatToChapter}>
                    ✦ 提炼成新章节
                  </button>
                </div>
                <div style={{ maxHeight: 160, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {chatMsgs.map((m, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: 12,
                        padding: '6px 9px',
                        borderRadius: 10,
                        alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                        background: m.role === 'user' ? 'rgba(0,113,227,0.12)' : 'rgba(0,0,0,0.04)',
                        maxWidth: '92%',
                      }}
                    >
                      {m.text}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    style={{ flex: 1 }}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void sendBrainstorm();
                    }}
                    placeholder="聊一个新反转或场景脑洞…"
                  />
                  <button className="primary" onClick={() => void sendBrainstorm()}>
                    发送
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>

      {showModelModal && (
        <div className="modal-mask" onClick={() => setShowModelModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <span>本地大模型配置（Ollama / LM Studio）</span>
              <button onClick={() => setShowModelModal(false)}>✕</button>
            </div>
            <div className="drawer-body">
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={() => setModelCfg((m) => ({ ...m, baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:14b' }))}>Ollama</button>
                <button onClick={() => setModelCfg((m) => ({ ...m, baseUrl: 'http://localhost:1234/v1', model: 'local-model' }))}>LM Studio</button>
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input type="checkbox" checked={modelCfg.enabled} onChange={(e) => setModelCfg((m) => ({ ...m, enabled: e.target.checked }))} />
                <span>启用本地模型（失败自动回退演示模式）</span>
              </label>
              <input value={modelCfg.baseUrl} onChange={(e) => setModelCfg((m) => ({ ...m, baseUrl: e.target.value }))} placeholder="http://localhost:11434/v1" />
              <input value={modelCfg.model} onChange={(e) => setModelCfg((m) => ({ ...m, model: e.target.value }))} placeholder="qwen2.5:14b" />
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-secondary)' }}>
                <span>创意度（Temperature）：{(modelCfg.temperature ?? 0.7).toFixed(2)}</span>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={modelCfg.temperature ?? 0.7}
                  onChange={(e) => setModelCfg((m) => ({ ...m, temperature: parseFloat(e.target.value) }))}
                />
              </label>
              {modelStatus && <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{modelStatus}</div>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button onClick={testModel}>测试连接</button>
                <button className="primary" onClick={() => setShowModelModal(false)}>保存</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
