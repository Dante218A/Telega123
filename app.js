import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js";
import {
  getDatabase, ref, push, set, get, onChildAdded, onChildChanged, onValue, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

// Конфігурація веб-застосунку Firebase (ці ключі публічні за задумом Firebase,
// доступ до даних захищають правила бази — див. database.rules.json)
const firebaseConfig = {
  apiKey: "AIzaSyBRZ9k2DyPXwsVOAxl2JT5DS2TBfJ3X-Xo",
  authDomain: "prtoject-218.firebaseapp.com",
  databaseURL: "https://prtoject-218-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "prtoject-218",
  storageBucket: "prtoject-218.firebasestorage.app",
  messagingSenderId: "778893356801",
  appId: "1:778893356801:web:0f12ae29dd153028c7b500",
  measurementId: "G-H19LD9BFYN",
};

const fbApp = initializeApp(firebaseConfig);
isSupported().then((ok) => ok && getAnalytics(fbApp)).catch(() => {});
const db = getDatabase(fbApp);

// Кімната: за замовчуванням "main"; ?room=test — окрема кімната для перевірок
const ROOM = (new URLSearchParams(location.search).get("room") || "main")
  .replace(/[^\w-]/g, "").slice(0, 40) || "main";
const messagesRef = ref(db, `rooms/${ROOM}/messages`);
const readsRef = ref(db, `rooms/${ROOM}/reads`);

// ---------- Користувач ----------
function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}
const uid = localStorage.getItem("telega.uid") || newId();
localStorage.setItem("telega.uid", uid);
let nick = localStorage.getItem("telega.nick") || "";
const myReadRef = ref(db, `rooms/${ROOM}/reads/${uid}`);

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const loginEl = $("login"), loginForm = $("login-form"), nickInput = $("nick-input");
const appEl = $("app"), list = $("messages"), loadingEl = $("loading");
const subEl = $("chat-sub"), meNickEl = $("me-nick");
const form = $("composer"), textEl = $("text"), sendBtn = $("send");
const toBottomBtn = $("to-bottom"), badgeEl = $("unread-badge"), toastEl = $("toast");

// ---------- Стан ----------
const messages = [];            // [{key, uid, nick, text, ts, el}]
const byKey = new Map();
const readers = new Map();      // uid -> {nick, ts}
const pending = new Set();      // ключі моїх повідомлень, ще не підтверджених сервером
let myRead = 0;                 // час останнього прочитаного мною повідомлення
let loaded = false;
let started = false;
let unreadSep = null;

// ---------- Утиліти ----------
const NAME_COLORS = ["#e17076", "#eda86c", "#a695e7", "#7bc862", "#6ec9cb", "#65aadd", "#ee7aae", "#d4a72c"];
function nickColor(s) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

const timeFmt = new Intl.DateTimeFormat("uk-UA", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" });
const dayYearFmt = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric" });
const dayKey = (ts) => new Date(ts).toDateString();
function dayLabel(ts) {
  const d = new Date(ts), now = new Date();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Сьогодні";
  if (d.toDateString() === yesterday.toDateString()) return "Вчора";
  return (d.getFullYear() === now.getFullYear() ? dayFmt : dayYearFmt).format(d);
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

let toastTimer;
function toast(msg, ms = 5000) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), ms);
}

function dbError(err) {
  console.error(err);
  const denied = String(err && (err.code || err.message)).toLowerCase().includes("permission");
  toast(denied
    ? "Немає доступу до бази Firebase. Перевірте правила Realtime Database (див. README)."
    : "Помилка з'єднання з базою: " + (err && err.message ? err.message : err), 10000);
}

const ICONS = {
  check: '<svg viewBox="0 0 24 24"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z"/></svg>',
  checks: '<svg viewBox="0 0 24 24"><path d="m1.8 13.4 1.4-1.4 4.6 4.6-1.4 1.4zm5.8 3.2L18.2 6l1.4 1.4L7.6 19.4 4.4 16.2l1.4-1.4zm4.6 0L22.8 6l1.4 1.4-12 12-1.9-1.9 1.4-1.4z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7z"/></svg>',
};

// Текст із клікабельними посиланнями (без innerHTML — захист від XSS)
const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
function renderText(container, text) {
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    if (m.index > last) container.append(text.slice(last, m.index));
    const a = document.createElement("a");
    a.href = m[0]; a.textContent = m[0];
    a.target = "_blank"; a.rel = "noopener noreferrer";
    container.append(a);
    last = m.index + m[0].length;
  }
  if (last < text.length) container.append(text.slice(last));
}

// ---------- Прокрутка ----------
const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 60;
const scrollToBottom = () => { list.scrollTop = list.scrollHeight; };

function unreadCount() {
  let n = 0;
  for (let i = messages.length - 1; i >= 0 && messages[i].ts > myRead; i--) {
    if (messages[i].uid !== uid) n++;
  }
  return n;
}

function updateBottomUi() {
  const bottom = atBottom();
  toBottomBtn.hidden = bottom;
  const n = unreadCount();
  badgeEl.hidden = n === 0;
  badgeEl.textContent = n > 99 ? "99+" : n;
  document.title = n ? `(${n}) Telega123` : "Telega123 — загальний чат";
}

// Позначити всі видимі повідомлення прочитаними
function markRead() {
  if (!loaded || document.visibilityState !== "visible" || !atBottom() || !messages.length) return;
  const lastTs = messages[messages.length - 1].ts;
  if (lastTs > myRead) {
    myRead = lastTs;
    set(myReadRef, { nick, ts: myRead }).catch(dbError);
  }
  updateBottomUi();
}

// ---------- Статус "прочитано" ----------
function readersOf(m) {
  const names = [];
  for (const [rid, r] of readers) if (rid !== uid && r.ts >= m.ts) names.push(r.nick || "без імені");
  return names;
}

function renderStatus(m) {
  if (m.uid !== uid) return;
  const st = m.el.querySelector(".status");
  m.el.classList.toggle("pending", pending.has(m.key));
  if (pending.has(m.key)) {
    st.className = "status"; st.innerHTML = ICONS.clock; st.title = "Надсилається…";
    return;
  }
  const names = readersOf(m);
  st.className = names.length ? "status read" : "status";
  st.innerHTML = names.length ? ICONS.checks : ICONS.check;
  st.title = names.length ? "Прочитали: " + names.join(", ") : "Надіслано, ще не прочитано";
}

function renderAllStatuses() {
  for (const m of messages) if (m.uid === uid) renderStatus(m);
}

// ---------- Рендер повідомлень ----------
function addSep(cls, label) {
  const d = document.createElement("div");
  d.className = cls; d.textContent = label;
  list.append(d);
  return d;
}

function addMessage(key, data) {
  if (byKey.has(key) || !data || typeof data.text !== "string") return;
  const m = {
    key,
    uid: String(data.uid || ""),
    nick: String(data.nick || "без імені"),
    text: data.text,
    ts: typeof data.ts === "number" ? data.ts : Date.now(),
    el: null,
  };
  const prev = messages[messages.length - 1];
  const out = m.uid === uid;
  const stick = loaded && (out || atBottom());

  let newGroup = !prev || prev.uid !== m.uid || m.ts - prev.ts > 5 * 60 * 1000;
  if (!prev || dayKey(prev.ts) !== dayKey(m.ts)) {
    addSep("date-sep", dayLabel(m.ts));
    newGroup = true;
  }
  // Роздільник "Непрочитані" — лише при першому завантаженні історії
  if (!loaded && !unreadSep && !out && m.ts > myRead && myRead > 0) {
    unreadSep = addSep("unread-sep", "Непрочитані повідомлення");
    newGroup = true;
  }
  if (newGroup && prev) prev.el.classList.add("last");
  else if (prev) prev.el.classList.remove("last");

  const row = document.createElement("div");
  row.className = `msg ${out ? "out" : "in"} last${newGroup ? " first" : ""}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";

  if (!out && newGroup) {
    const a = document.createElement("div");
    a.className = "author";
    a.textContent = m.nick;
    a.style.color = nickColor(m.nick);
    bubble.append(a);
  }
  const text = document.createElement("div");
  text.className = "text";
  renderText(text, m.text);

  const meta = document.createElement("span");
  meta.className = "meta";
  const time = document.createElement("time");
  time.textContent = timeFmt.format(m.ts);
  time.title = new Date(m.ts).toLocaleString("uk-UA");
  meta.append(time);
  if (out) {
    const st = document.createElement("span");
    st.className = "status";
    meta.append(st);
  }
  text.append(meta);
  bubble.append(text);
  row.append(bubble);
  list.append(row);

  m.el = row;
  messages.push(m);
  byKey.set(key, m);
  renderStatus(m);

  if (loaded) {
    if (stick) scrollToBottom();
    markRead();
    updateBottomUi();
  }
}

function updateMessage(key, data) {
  const m = byKey.get(key);
  if (!m || !data) return;
  if (typeof data.ts === "number" && data.ts !== m.ts) {
    m.ts = data.ts;
    const t = m.el.querySelector("time");
    t.textContent = timeFmt.format(m.ts);
    t.title = new Date(m.ts).toLocaleString("uk-UA");
    renderStatus(m);
  }
}

function updateSubtitle() {
  const n = readers.size;
  subEl.textContent = `${n} ${plural(n, "учасник", "учасники", "учасників")}` +
    (ROOM !== "main" ? ` · кімната «${ROOM}»` : "");
}

// ---------- Надсилання ----------
async function send() {
  const text = textEl.value.trim();
  if (!text) return;
  textEl.value = "";
  autosize();
  textEl.focus();
  if (unreadSep) { unreadSep.remove(); unreadSep = null; }

  const msgRef = push(messagesRef);
  pending.add(msgRef.key);
  try {
    await set(msgRef, { uid, nick, text, ts: serverTimestamp() });
    pending.delete(msgRef.key);
    const m = byKey.get(msgRef.key);
    if (m) renderStatus(m);
  } catch (err) {
    pending.delete(msgRef.key);
    const m = byKey.get(msgRef.key);
    if (m) { m.el.remove(); messages.splice(messages.indexOf(m), 1); byKey.delete(m.key); }
    textEl.value = text;
    autosize();
    dbError(err);
  }
}

function autosize() {
  textEl.style.height = "auto";
  textEl.style.height = Math.min(textEl.scrollHeight, 180) + "px";
  sendBtn.disabled = !textEl.value.trim();
}

form.addEventListener("submit", (e) => { e.preventDefault(); send(); });
textEl.addEventListener("input", autosize);
textEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
});
list.addEventListener("scroll", () => { updateBottomUi(); markRead(); }, { passive: true });
document.addEventListener("visibilitychange", markRead);
window.addEventListener("focus", markRead);
toBottomBtn.addEventListener("click", () => {
  list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
});

// ---------- Вхід / нікнейм ----------
function showLogin() {
  nickInput.value = nick;
  appEl.hidden = true;
  loginEl.hidden = false;
  nickInput.focus();
  nickInput.select();
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = nickInput.value.trim().replace(/\s+/g, " ").slice(0, 32);
  if (!v) return;
  nick = v;
  localStorage.setItem("telega.nick", nick);
  loginEl.hidden = true;
  appEl.hidden = false;
  meNickEl.textContent = nick;
  if (started) {
    set(myReadRef, { nick, ts: myRead }).catch(dbError);
    scrollToBottom();
  } else {
    start();
  }
  textEl.focus();
});

$("change-nick").addEventListener("click", showLogin);

// ---------- Запуск ----------
async function start() {
  started = true;
  meNickEl.textContent = nick;
  try {
    const snap = await get(myReadRef);
    myRead = (snap.val() && snap.val().ts) || 0;
    await set(myReadRef, { nick, ts: myRead });
  } catch (err) {
    dbError(err);
  }

  onValue(readsRef, (snap) => {
    readers.clear();
    snap.forEach((c) => { readers.set(c.key, c.val() || {}); });
    updateSubtitle();
    renderAllStatuses();
  }, dbError);

  onChildAdded(messagesRef, (snap) => addMessage(snap.key, snap.val()), dbError);
  onChildChanged(messagesRef, (snap) => updateMessage(snap.key, snap.val()), dbError);

  // Подія value приходить після всіх child_added для наявної історії
  onValue(messagesRef, () => {
    loaded = true;
    loadingEl.remove();
    if (!messages.length) {
      const empty = addSep("date-sep", "Повідомлень ще немає — напишіть першим!");
      empty.classList.add("empty-hint");
    }
    if (unreadSep) unreadSep.scrollIntoView({ block: "start" });
    else scrollToBottom();
    updateBottomUi();
    markRead();
  }, dbError, { onlyOnce: true });
}

// Порожня підказка зникає з першим повідомленням
new MutationObserver(() => {
  const hint = list.querySelector(".empty-hint");
  if (hint && messages.length) hint.remove();
}).observe(list, { childList: true });

if (nick) {
  appEl.hidden = false;
  start();
} else {
  showLogin();
}
