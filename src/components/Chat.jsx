import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useChat } from "../useChat.js";
import { ROOM } from "../firebase.js";
import { dayKey, dayLabel, plural } from "../utils.js";
import { confetti, hasParty, popSound } from "../effects.js";
import {
  BellIcon, BellOffIcon, ChatIcon, DownIcon, LogoutIcon, MoonIcon, PencilIcon, SunIcon,
} from "../icons.jsx";
import Message from "./Message.jsx";
import Composer from "./Composer.jsx";
import Avatar from "./Avatar.jsx";

const GROUP_GAP = 5 * 60 * 1000; // нова група бульбашок, якщо пауза більше 5 хв

function useToast() {
  const [text, setText] = useState("");
  const timer = useRef();
  const show = useCallback((msg, ms = 6000) => {
    setText(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setText(""), ms);
  }, []);
  return [text, show];
}

function defaultNick(user) {
  return (user.displayName || user.email?.split("@")[0] || "Гість").trim().slice(0, 32);
}

function typingLabel(names) {
  if (!names.length) return "";
  if (names.length === 1) return `${names[0]} друкує`;
  if (names.length === 2) return `${names[0]} і ${names[1]} друкують`;
  return `${names.length} учасники друкують`;
}

export default function Chat({ user, onSignOut, isDark, onToggleTheme }) {
  const uid = user.uid;
  const nickKey = "chatfriends.nick." + uid;
  const [nick, setNick] = useState(() => localStorage.getItem(nickKey) || defaultNick(user));
  const [sound, setSound] = useState(() => localStorage.getItem("chatfriends.sound") !== "off");
  const [menu, setMenu] = useState(false);
  const [editingNick, setEditingNick] = useState(false);
  const [nickDraft, setNickDraft] = useState(nick);
  const [replyTo, setReplyTo] = useState(null);
  const [toast, showToast] = useToast();

  useEffect(() => { localStorage.setItem("chatfriends.sound", sound ? "on" : "off"); }, [sound]);

  const onError = useCallback((err) => {
    console.error(err);
    const denied = String(err?.code || err?.message).toLowerCase().includes("permission");
    showToast(denied
      ? "Немає доступу до бази Firebase. Перевірте правила Realtime Database (див. README)."
      : "Помилка з'єднання з базою: " + (err?.message || err), 10000);
  }, [showToast]);

  const {
    messages, readers, reactions, online, typingNames, pending, myRead, initialRead, loaded,
    send, markRead, toggleReaction, notifyTyping,
  } = useChat(user, nick, onError);

  const listRef = useRef(null);
  const atBottomRef = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const [sepKey, setSepKey] = useState(undefined); // undefined — ще не визначено, null — роздільника немає
  const prevLen = useRef(0);

  // Роздільник "Непрочитані повідомлення" — визначаємо один раз після завантаження історії
  useLayoutEffect(() => {
    if (!loaded || sepKey !== undefined) return;
    const first = initialRead > 0 && messages.find((m) => m.uid !== uid && m.ts > initialRead);
    setSepKey(first ? first.key : null);
  }, [loaded, sepKey, initialRead, messages, uid]);

  const lastTs = messages.length ? messages[messages.length - 1].ts : 0;

  const tryMarkRead = useCallback(() => {
    if (loaded && atBottomRef.current && document.visibilityState === "visible") markRead(lastTs);
  }, [loaded, lastTs, markRead]);

  const onScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const b = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = b;
    setAtBottom(b);
    tryMarkRead();
  }, [tryMarkRead]);

  // Прокрутка + звук і конфетті для нових повідомлень
  const initialScrollDone = useRef(false);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !loaded || sepKey === undefined) return;
    if (!initialScrollDone.current) {
      initialScrollDone.current = true;
      const sep = el.querySelector(".unread-sep");
      if (sep) sep.scrollIntoView({ block: "start" });
      else el.scrollTop = el.scrollHeight;
    } else if (messages.length > prevLen.current) {
      const fresh = messages.slice(prevLen.current);
      const last = fresh[fresh.length - 1];
      if (last.uid === uid || atBottomRef.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      if (sound && fresh.some((m) => m.uid !== uid)) popSound();
      if (fresh.some((m) => hasParty(m.text))) confetti();
    }
    prevLen.current = messages.length;
    onScroll();
  }, [messages, loaded, sepKey, uid, onScroll, sound]);

  useEffect(() => {
    document.addEventListener("visibilitychange", tryMarkRead);
    window.addEventListener("focus", tryMarkRead);
    return () => {
      document.removeEventListener("visibilitychange", tryMarkRead);
      window.removeEventListener("focus", tryMarkRead);
    };
  }, [tryMarkRead]);

  // Лічильник непрочитаних
  const unread = useMemo(() => {
    let n = 0;
    for (let i = messages.length - 1; i >= 0 && messages[i].ts > myRead; i--) {
      if (messages[i].uid !== uid) n++;
    }
    return n;
  }, [messages, myRead, uid]);

  useEffect(() => {
    document.title = unread ? `(${unread}) ChatFriends` : "ChatFriends — загальний чат";
  }, [unread]);

  const others = useMemo(
    () => Object.entries(readers)
      .filter(([rid]) => rid !== uid)
      .map(([, r]) => ({ nick: r?.nick || "без імені", ts: r?.ts || 0 })),
    [readers, uid],
  );
  const participants = Object.keys(readers).length;
  const onlineList = Object.entries(online).map(([id, o]) => ({ id, nick: o?.nick || "?", photo: o?.photo || "" }));
  const typingText = typingLabel(typingNames);

  const handleSend = useCallback((text) => {
    setSepKey(null);
    const r = replyTo;
    setReplyTo(null);
    return send(text, r);
  }, [send, replyTo]);

  const handleReply = useCallback((m) => setReplyTo({ key: m.key, nick: m.nick, text: m.text }), []);

  const jumpTo = useCallback((key) => {
    const el = document.getElementById("m-" + key);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
  }, []);

  const saveNick = (e) => {
    e.preventDefault();
    const v = nickDraft.trim().replace(/\s+/g, " ").slice(0, 32);
    if (!v) return;
    localStorage.setItem(nickKey, v);
    setNick(v);
    setEditingNick(false);
  };

  // Список: роздільники дат, групи бульбашок, статуси
  const items = useMemo(() => messages.map((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const newDay = !prev || dayKey(prev.ts) !== dayKey(m.ts);
    const sep = m.key === sepKey;
    const first = newDay || sep || prev.uid !== m.uid || m.ts - prev.ts > GROUP_GAP;
    const last = !next || dayKey(next.ts) !== dayKey(m.ts) || next.key === sepKey
      || next.uid !== m.uid || next.ts - m.ts > GROUP_GAP;
    const out = m.uid === uid;
    let status, readBy;
    if (out) {
      const names = others.filter((r) => r.ts >= m.ts).map((r) => r.nick);
      status = pending.has(m.key) ? "pending" : names.length ? "read" : "sent";
      readBy = names.join(", ");
    }
    return { m, out, first, last, newDay, sep, status, readBy };
  }), [messages, sepKey, uid, others, pending]);

  return (
    <div className="app">
      <div className="aurora" aria-hidden="true"><span /><span /><span /></div>

      <header className="topbar glass">
        <div className="chat-logo" aria-hidden="true"><ChatIcon /></div>
        <div className="chat-title">
          <div className="chat-name">ChatFriends{ROOM !== "main" && <span className="room-tag">{ROOM}</span>}</div>
          <div className={"chat-sub" + (typingText ? " typing" : "")}>
            {typingText
              ? <>{typingText}<span className="dots"><i /><i /><i /></span></>
              : loaded
                ? <><span className="online-dot" />{onlineList.length} онлайн · {participants} {plural(participants, "учасник", "учасники", "учасників")}</>
                : "підключення…"}
          </div>
        </div>

        <div className="online-stack" title={onlineList.map((o) => o.nick).join(", ")}>
          {onlineList.slice(0, 4).map((o) => <Avatar key={o.id} name={o.nick} photo={o.photo} size={28} online />)}
          {onlineList.length > 4 && <span className="more">+{onlineList.length - 4}</span>}
        </div>

        <button className="icon-btn round" title={isDark ? "Світла тема" : "Темна тема"} onClick={onToggleTheme}>
          {isDark ? <SunIcon /> : <MoonIcon />}
        </button>
        <button className="icon-btn round" title={sound ? "Вимкнути звук" : "Увімкнути звук"} onClick={() => setSound((s) => !s)}>
          {sound ? <BellIcon /> : <BellOffIcon />}
        </button>
        <div className="profile">
          <button className="profile-btn" onClick={() => setMenu((v) => !v)} title={nick}>
            <Avatar name={nick} photo={user.photoURL} size={36} />
          </button>
          {menu && (
            <div className="menu glass" onMouseLeave={() => setMenu(false)}>
              <div className="menu-head">
                <Avatar name={nick} photo={user.photoURL} size={44} />
                <div>
                  <div className="menu-nick">{nick}</div>
                  <div className="menu-mail">{user.email || user.providerData[0]?.providerId}</div>
                </div>
              </div>
              <button onClick={() => { setNickDraft(nick); setEditingNick(true); setMenu(false); }}>
                <PencilIcon /> Змінити нікнейм
              </button>
              <button className="danger" onClick={onSignOut}><LogoutIcon /> Вийти</button>
            </div>
          )}
        </div>
      </header>

      <main className="messages" ref={listRef} onScroll={onScroll} aria-live="polite">
        {!loaded && <div className="loading"><div className="spinner" />Завантаження повідомлень…</div>}
        {loaded && !messages.length && (
          <div className="empty">
            <div className="empty-emoji">👋</div>
            <div>Тут поки тихо. Напишіть першим!</div>
          </div>
        )}
        {items.map(({ m, out, first, last, newDay, sep, status, readBy }) => (
          <Fragment key={m.key}>
            {newDay && <div className="date-sep"><span>{dayLabel(m.ts)}</span></div>}
            {sep && <div className="unread-sep"><span>Непрочитані повідомлення</span></div>}
            <Message
              m={m} out={out} first={first} last={last} status={status} readBy={readBy}
              reactions={reactions[m.key]} myUid={uid}
              onReact={toggleReaction} onReply={handleReply} onJump={jumpTo}
            />
          </Fragment>
        ))}
      </main>

      {!atBottom && (
        <button
          className="to-bottom glass"
          title="До нових повідомлень"
          onClick={() => listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })}
        >
          <DownIcon />
          {unread > 0 && <span className="badge">{unread > 99 ? "99+" : unread}</span>}
        </button>
      )}

      <Composer onSend={handleSend} onTyping={notifyTyping} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} />

      {editingNick && (
        <div className="modal-bg" onClick={() => setEditingNick(false)}>
          <form className="modal glass" onClick={(e) => e.stopPropagation()} onSubmit={saveNick}>
            <h2>Ваш нікнейм</h2>
            <p>Так вас бачитимуть інші учасники чату.</p>
            <input autoFocus maxLength={32} value={nickDraft} onChange={(e) => setNickDraft(e.target.value)} />
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditingNick(false)}>Скасувати</button>
              <button type="submit" className="btn btn-primary">Зберегти</button>
            </div>
          </form>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
