// テキスト特化の自動インポートパーサー
// 対応形式: .txt / .md / .json / .csv / ChatGPT・Claude 会話履歴 .json / TARUSHIRU バックアップ .json

import { JournalEntry, ImportSourceType } from '@/types';

export interface ParsedEntry {
  date: string;              // ISO 8601
  content: string;
  dateConfidence: 'high' | 'medium' | 'low';  // 検出の信頼度
  sourceSnippet?: string;    // 元ファイルでの近傍文字列（検証用）
}

export interface ParseResult {
  entries: ParsedEntry[];
  sourceType: ImportSourceType;
  warnings: string[];
  detectedDateRange?: { from: string; to: string };
}

const DATE_PATTERNS: Array<{ re: RegExp; conf: 'high' | 'medium' | 'low' }> = [
  // ISO形式 YYYY-MM-DD
  { re: /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/, conf: 'high' },
  // 日本語形式 2024年12月1日
  { re: /(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/, conf: 'high' },
  // 英語形式 Dec 1, 2024
  {
    re: /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2}),?\s+(\d{4})\b/i,
    conf: 'high',
  },
  // 部分形式 MM/DD (年なし) - 低信頼度
  { re: /\b(\d{1,2})[-/](\d{1,2})\b/, conf: 'low' },
];

const MONTH_MAP: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function tryParseDate(s: string, fallbackYear: number): { iso: string; conf: 'high' | 'medium' | 'low' } | null {
  for (const p of DATE_PATTERNS) {
    const m = s.match(p.re);
    if (!m) continue;

    let y: number, mo: number, d: number;
    if (p.re === DATE_PATTERNS[2].re) {
      // 英語形式
      mo = MONTH_MAP[m[1].toLowerCase()];
      d = parseInt(m[2]);
      y = parseInt(m[3]);
    } else if (p.re === DATE_PATTERNS[3].re) {
      // MM/DD (年なし)
      mo = parseInt(m[1]);
      d = parseInt(m[2]);
      y = fallbackYear;
      if (mo > 12 || d > 31) continue;
    } else {
      y = parseInt(m[1]);
      mo = parseInt(m[2]);
      d = parseInt(m[3]);
    }

    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) continue;

    const date = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
    if (isNaN(date.getTime())) continue;

    return { iso: date.toISOString(), conf: p.conf };
  }
  return null;
}

// ============================
// .txt / .md パーサー
// ============================
// 日付っぽい行で区切る（ヘディングや日付単独行など）
export function parseTextOrMarkdown(text: string, fileName: string): ParseResult {
  const lines = text.split(/\r?\n/);
  const entries: ParsedEntry[] = [];
  const warnings: string[] = [];
  const currentYear = new Date().getFullYear();

  let currentDate: string | null = null;
  let currentConf: 'high' | 'medium' | 'low' = 'low';
  let buffer: string[] = [];

  const flush = () => {
    if (!currentDate || buffer.length === 0) return;
    const content = buffer.join('\n').trim();
    if (content.length < 5) return;
    entries.push({ date: currentDate, content, dateConfidence: currentConf });
  };

  for (const line of lines) {
    const trimmed = line.trim();
    // 日付っぽい行か判定
    const parsed = tryParseDate(trimmed, currentYear);
    const isHeading = /^#+\s/.test(trimmed) || /^={3,}|^-{3,}/.test(trimmed);
    const isDateLine =
      parsed &&
      (trimmed.length < 50 || isHeading) &&
      // 日付が行の前方にある
      (trimmed.indexOf(parsed.iso.slice(0, 4)) < trimmed.length / 2 ||
        trimmed.indexOf('年') < trimmed.length / 2);

    if (isDateLine && parsed) {
      flush();
      currentDate = parsed.iso;
      currentConf = parsed.conf;
      buffer = [];
      // 日付行のあとに本文が続く場合
      const afterDate = trimmed.replace(/^#+\s*/, '');
      if (afterDate.length > 15) {
        buffer.push(afterDate);
      }
    } else if (trimmed || buffer.length > 0) {
      buffer.push(line);
    }
  }
  flush();

  // 日付が全く取れなかった場合、本文を段落ブロックで複数エントリーに分割する
  if (entries.length === 0 && text.trim().length > 20) {
    warnings.push('日付を検出できませんでした。段落ごとに分割し、ファイル名の日付かインポート日を使います。');
    const fallbackDate = extractDateFromFilename(fileName) || new Date().toISOString();
    const chunks = splitIntoChunks(text.trim());

    if (chunks.length === 1) {
      // 本当に1まとまりしかない短いテキスト
      entries.push({
        date: fallbackDate,
        content: chunks[0],
        dateConfidence: 'low',
      });
    } else {
      // 複数チャンクに分割。日付をずらして並ぶようにする（1件ごとに1日ずつずらす）
      const base = new Date(fallbackDate);
      chunks.forEach((chunk, i) => {
        const d = new Date(base);
        d.setDate(d.getDate() - (chunks.length - 1 - i));  // 古→新の順に並べる
        entries.push({
          date: d.toISOString(),
          content: chunk,
          dateConfidence: 'low',
        });
      });
      warnings.push(`${chunks.length}個のブロックに分割しました（日付推定）。`);
    }
  }

  const sourceType: ImportSourceType = /\.md$/i.test(fileName) ? 'markdown' : 'txt';
  return buildResult(entries, sourceType, warnings);
}

// 空行区切り/見出し区切り/固定長区切りで分割
function splitIntoChunks(text: string, maxLen = 2000, minLen = 100): string[] {
  // まず空行(2つ以上の連続改行)で分割
  const paragraphs = text.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);

  const chunks: string[] = [];
  let buf = '';

  for (const p of paragraphs) {
    if (buf.length + p.length + 2 <= maxLen) {
      buf = buf ? `${buf}\n\n${p}` : p;
    } else {
      if (buf.length >= minLen) chunks.push(buf);
      // 段落自体が長すぎる場合は固定長でさらに分割
      if (p.length > maxLen) {
        for (let i = 0; i < p.length; i += maxLen) {
          chunks.push(p.slice(i, i + maxLen));
        }
        buf = '';
      } else {
        buf = p;
      }
    }
  }
  if (buf.length >= minLen) chunks.push(buf);
  else if (buf && chunks.length > 0) chunks[chunks.length - 1] += `\n\n${buf}`;
  else if (buf) chunks.push(buf);

  // 100件を超える場合は後半優先で100件に絞る（安全策）
  return chunks.length > 100 ? chunks.slice(-100) : chunks;
}

function extractDateFromFilename(fileName: string): string | null {
  const m = fileName.match(/(\d{4})[-_]?(\d{1,2})[-_]?(\d{1,2})/);
  if (!m) return null;
  const y = parseInt(m[1]);
  const mo = parseInt(m[2]);
  const d = parseInt(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return new Date(Date.UTC(y, mo - 1, d, 12)).toISOString();
}

// ============================
// .json パーサー（複数種を自動判別）
// ============================
export function parseJson(text: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { entries: [], sourceType: 'json', warnings: ['JSONとして解釈できませんでした'] };
  }

  // 1. TARUSHIRU バックアップ形式
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const asObj = parsed as any;
  if (asObj?.app === 'TARUSHIRU' && asObj?.data?.journal) {
    const entries: ParsedEntry[] = asObj.data.journal.map((e: JournalEntry) => ({
      date: e.date,
      content: e.content,
      dateConfidence: 'high' as const,
    }));
    return buildResult(entries, 'tarushiru_backup', warnings);
  }

  // 2. ChatGPT エクスポート conversations.json 形式
  // 配列で、各要素に title, create_time, mapping を持つ
  if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.mapping && parsed[0]?.title !== undefined) {
    return parseChatGPT(asObj as ChatGPTConversation[], warnings);
  }

  // 3. Claude エクスポート形式（conversations.json）
  // 配列で、各要素に uuid, name, chat_messages を持つ
  if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.chat_messages) {
    return parseClaude(asObj as ClaudeConversation[], warnings);
  }

  // 4. 汎用的な { date, content } の配列
  if (Array.isArray(parsed)) {
    const entries: ParsedEntry[] = [];
    for (const item of parsed as Record<string, unknown>[]) {
      const date = extractDateField(item);
      const content = extractContentField(item);
      if (date && content) {
        entries.push({ date, content, dateConfidence: 'high' });
      }
    }
    if (entries.length > 0) {
      return buildResult(entries, 'json', warnings);
    }
  }

  warnings.push(`未対応のJSON形式です (${fileName})。{ date, content } の配列形式か、ChatGPT/Claudeの履歴をお試しください。`);
  return { entries: [], sourceType: 'json', warnings };
}

function extractDateField(item: Record<string, unknown>): string | null {
  const keys = ['date', 'created_at', 'createdAt', 'timestamp', 'time', 'datetime'];
  for (const k of keys) {
    const v = item[k];
    if (typeof v === 'string') {
      const d = new Date(v);
      if (!isNaN(d.getTime())) return d.toISOString();
    } else if (typeof v === 'number') {
      const d = new Date(v > 10_000_000_000 ? v : v * 1000);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
  }
  return null;
}

function extractContentField(item: Record<string, unknown>): string | null {
  const keys = ['content', 'text', 'body', 'message', 'entry', 'note'];
  for (const k of keys) {
    const v = item[k];
    if (typeof v === 'string' && v.length > 2) return v;
  }
  return null;
}

// ============================
// ChatGPT 会話履歴
// ============================
interface ChatGPTConversation {
  title: string;
  create_time: number;
  mapping: Record<string, ChatGPTNode>;
}
interface ChatGPTNode {
  id: string;
  message?: {
    author: { role: string };
    create_time?: number;
    content?: { parts?: string[]; content_type?: string };
  };
}

// ChatGPT履歴は選択肢がある:
// userMode: 'user_only' = ユーザー発言のみ / 'conversation' = 会話全体
export function parseChatGPT(
  conversations: ChatGPTConversation[],
  warnings: string[],
  userMode: 'user_only' | 'conversation' = 'user_only',
): ParseResult {
  const entries: ParsedEntry[] = [];

  for (const conv of conversations) {
    const nodes = Object.values(conv.mapping || {});
    const messages = nodes
      .filter((n) => n.message?.content?.parts && n.message.author.role !== 'system')
      .map((n) => ({
        role: n.message!.author.role,
        text: (n.message!.content!.parts || []).join('\n').trim(),
        time: n.message!.create_time || conv.create_time,
      }))
      .filter((m) => m.text.length > 5);

    if (messages.length === 0) continue;

    if (userMode === 'user_only') {
      const userMessages = messages.filter((m) => m.role === 'user');
      for (const m of userMessages) {
        const d = new Date(m.time * 1000);
        if (isNaN(d.getTime())) continue;
        entries.push({
          date: d.toISOString(),
          content: m.text.slice(0, 5000),
          dateConfidence: 'high',
        });
      }
    } else {
      // 会話全体を1エントリーに
      const d = new Date(conv.create_time * 1000);
      if (isNaN(d.getTime())) continue;
      const body = messages
        .map((m) => `【${m.role === 'user' ? '自分' : 'AI'}】\n${m.text}`)
        .join('\n\n')
        .slice(0, 10000);
      entries.push({
        date: d.toISOString(),
        content: `[${conv.title || '会話'}]\n${body}`,
        dateConfidence: 'high',
      });
    }
  }

  if (entries.length === 0) {
    warnings.push('ChatGPT履歴からユーザー発言を抽出できませんでした。');
  }

  return buildResult(entries, 'chatgpt', warnings);
}

// ============================
// Claude 会話履歴
// ============================
interface ClaudeConversation {
  uuid: string;
  name: string;
  created_at?: string;
  chat_messages: Array<{
    uuid: string;
    text: string;
    sender: 'human' | 'assistant';
    created_at: string;
  }>;
}

export function parseClaude(
  conversations: ClaudeConversation[],
  warnings: string[],
  userMode: 'user_only' | 'conversation' = 'user_only',
): ParseResult {
  const entries: ParsedEntry[] = [];

  for (const conv of conversations) {
    const messages = (conv.chat_messages || []).filter((m) => m.text && m.text.length > 5);
    if (messages.length === 0) continue;

    if (userMode === 'user_only') {
      for (const m of messages.filter((x) => x.sender === 'human')) {
        const d = new Date(m.created_at);
        if (isNaN(d.getTime())) continue;
        entries.push({ date: d.toISOString(), content: m.text.slice(0, 5000), dateConfidence: 'high' });
      }
    } else {
      const d = new Date(conv.created_at || messages[0].created_at);
      if (isNaN(d.getTime())) continue;
      const body = messages
        .map((m) => `【${m.sender === 'human' ? '自分' : 'AI'}】\n${m.text}`)
        .join('\n\n')
        .slice(0, 10000);
      entries.push({
        date: d.toISOString(),
        content: `[${conv.name || '会話'}]\n${body}`,
        dateConfidence: 'high',
      });
    }
  }

  if (entries.length === 0) {
    warnings.push('Claude履歴からユーザー発言を抽出できませんでした。');
  }

  return buildResult(entries, 'claude', warnings);
}

// ============================
// .csv パーサー（簡易）
// ============================
export function parseCsv(text: string): ParseResult {
  const warnings: string[] = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) {
    return { entries: [], sourceType: 'csv', warnings: ['データ行が見つかりません'] };
  }

  const header = lines[0].split(/,|\t/).map((h) => h.trim().toLowerCase());
  const dateIdx = header.findIndex((h) => /date|日付|time|created/i.test(h));
  const contentIdx = header.findIndex((h) => /content|text|日記|entry|note|本文/i.test(h));

  if (dateIdx === -1 || contentIdx === -1) {
    warnings.push('CSVの列を特定できませんでした（date/content列が必要）。1列目=日付、2列目=本文として処理します。');
  }

  const effectiveDateIdx = dateIdx >= 0 ? dateIdx : 0;
  const effectiveContentIdx = contentIdx >= 0 ? contentIdx : 1;

  const entries: ParsedEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length <= effectiveContentIdx) continue;
    const rawDate = cols[effectiveDateIdx]?.trim();
    const content = cols[effectiveContentIdx]?.trim();
    if (!rawDate || !content) continue;
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) continue;
    entries.push({
      date: d.toISOString(),
      content: content.replace(/^"|"$/g, '').slice(0, 5000),
      dateConfidence: 'high',
    });
  }

  return buildResult(entries, 'csv', warnings);
}

function splitCsvLine(line: string): string[] {
  // 簡易CSVパーサ（クオート対応）
  const out: string[] = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuote) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') inQuote = false;
      else cur += c;
    } else {
      if (c === '"') inQuote = true;
      else if (c === ',' || c === '\t') { out.push(cur); cur = ''; }
      else cur += c;
    }
  }
  out.push(cur);
  return out;
}

// ============================
// 共通: 整形と重複メタ付与
// ============================
function buildResult(entries: ParsedEntry[], sourceType: ImportSourceType, warnings: string[]): ParseResult {
  entries.sort((a, b) => a.date.localeCompare(b.date));
  const dates = entries.map((e) => e.date).filter(Boolean);
  const detectedDateRange = dates.length
    ? { from: dates[0].slice(0, 10), to: dates[dates.length - 1].slice(0, 10) }
    : undefined;
  return { entries, sourceType, warnings, detectedDateRange };
}

// ============================
// 重複判定: 既存のJournalEntryと内容が近いか
// ============================
export function findDuplicates(existing: JournalEntry[], incoming: ParsedEntry[]): Set<number> {
  const dupes = new Set<number>();
  const existingKeys = new Set<string>();
  for (const e of existing) {
    existingKeys.add(normalizeKey(e.date, e.content));
  }
  incoming.forEach((p, i) => {
    if (existingKeys.has(normalizeKey(p.date, p.content))) dupes.add(i);
  });
  return dupes;
}

function normalizeKey(date: string, content: string): string {
  const d = date.slice(0, 10);
  const c = content.replace(/\s+/g, '').slice(0, 80);
  return `${d}::${c}`;
}

// ファイル拡張子から適切なパーサーを呼ぶ
export async function parseFile(file: File, chatMode: 'user_only' | 'conversation' = 'user_only'): Promise<ParseResult> {
  const text = await file.text();
  const name = file.name.toLowerCase();

  if (name.endsWith('.json')) {
    let result = parseJson(text, file.name);
    // ChatGPTだったときは userMode を反映して再パース
    if (result.sourceType === 'chatgpt' || result.sourceType === 'claude') {
      try {
        const parsed = JSON.parse(text);
        if (result.sourceType === 'chatgpt') result = parseChatGPT(parsed as ChatGPTConversation[], [], chatMode);
        else result = parseClaude(parsed as ClaudeConversation[], [], chatMode);
      } catch {}
    }
    return result;
  }
  if (name.endsWith('.csv') || name.endsWith('.tsv')) {
    return parseCsv(text);
  }
  return parseTextOrMarkdown(text, file.name);
}
