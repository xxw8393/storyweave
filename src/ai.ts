import { LocalModelConfig, StoryWeaveProject } from './types';

export function buildSystemPrompt(project: StoryWeaveProject): string {
  const forbidden = project.forbidden.filter((w) => !project.allowlist.includes(w)).join('、') || '无';
  const chars = project.chars.map((c) => `- ${c.name}（${c.role}）：${c.rule}`).join('\n');
  const locked =
    project.lockedSpans.length > 0
      ? `\n已固化定稿（严禁修改或推翻）：\n${project.lockedSpans.map((s) => `> ${s}`).join('\n')}`
      : '';

  return `你是「叙织手帐」AI 文学创作助手。当前作品：《${project.title}》，当前章节：${project.chapterTitle}。
【核心公理（最高优先级，决定全书逻辑）】：${project.axiom}
【时代/题材防串台锁】：${project.eraPreset}（禁止出现：${forbidden}；允许例外：${project.allowlist.join('、') || '无'}）。
【人物设定】：
${chars}${locked}
请严格遵守以上公理、时代边界与人物性格进行中文创作或校对。`;
}

export async function callLocalChat(
  cfg: LocalModelConfig,
  system: string,
  user: string,
  temperature?: number
): Promise<string | null> {
  if (!cfg.enabled || !cfg.baseUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: cfg.model || 'qwen2.5:14b',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: temperature ?? cfg.temperature ?? 0.7,
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function testLocalModel(cfg: LocalModelConfig): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/models`);
    if (!res.ok) return { ok: false, message: `HTTP ${res.status}` };
    const data = await res.json();
    const names = (data.data || []).map((m: any) => m.id).slice(0, 5).join('、') || '连接成功';
    return { ok: true, message: `✓ 连接成功！模型：${names}` };
  } catch (e: any) {
    return { ok: false, message: `⚠ 未能连接（${e?.message || '网络错误'}），请确认 Ollama / LM Studio 已启动` };
  }
}
