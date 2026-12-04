const NAME_COLORS = ["#e17076", "#eda86c", "#a695e7", "#7bc862", "#6ec9cb", "#65aadd", "#ee7aae", "#d4a72c"];

export function nickColor(s) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

const timeFmt = new Intl.DateTimeFormat("uk-UA", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" });
const dayYearFmt = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric" });

export const formatTime = (ts) => timeFmt.format(ts);
export const formatFull = (ts) => new Date(ts).toLocaleString("uk-UA");
export const dayKey = (ts) => new Date(ts).toDateString();

export function dayLabel(ts) {
  const d = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Сьогодні";
  if (d.toDateString() === yesterday.toDateString()) return "Вчора";
  return (d.getFullYear() === now.getFullYear() ? dayFmt : dayYearFmt).format(d);
}

export function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

// Розбиває текст на шматки й посилання (React сам екранує текст — захист від XSS)
const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
export function splitLinks(text) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: m[0], href: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

// Реакції: ключ у базі -> емодзі (ключі латиницею, бо Firebase не любить спецсимволи в ключах)
export const REACTIONS = [
  ["like", "👍"], ["love", "❤️"], ["lol", "😂"], ["wow", "😮"], ["sad", "😢"], ["fire", "🔥"],
];
export const REACTION_EMOJI = Object.fromEntries(REACTIONS);

export const EMOJI_PICKER = [
  "😀", "😂", "🤣", "😊", "😍", "🥰", "😎", "🤩", "😜", "🤔", "😴", "🥲",
  "😢", "😡", "🤯", "🥳", "😇", "🤗", "🙃", "😏", "👍", "👎", "👏", "🙌",
  "🙏", "💪", "🤝", "👋", "✌️", "🤞", "❤️", "🧡", "💛", "💚", "💙", "💜",
  "🔥", "✨", "🎉", "🎁", "🍕", "🍔", "☕", "🍻", "⚽", "🎮", "🎵", "🚀",
];

// Повідомлення лише з емодзі (до 3 шт.) показуємо великими
const EMOJI_ONLY_RE = /^(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u;
export const isEmojiOnly = (text) => EMOJI_ONLY_RE.test(text.trim());

export function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] || "?").slice(0, 2);
  return s.toUpperCase();
}
