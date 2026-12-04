import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useChat } from "../useChat.js";
import { ROOM } from "../firebase.js";
import { dayKey, dayLabel, plural } from "../utils.js";
import { DownIcon, PencilIcon } from "../icons.jsx";
import Message from "./Message.jsx";
import Composer from "./Composer.jsx";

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

export default function Chat({ uid, nick, hidden, onChangeNick }) {
  const [toast, showToast] = useToast();
  const onError = useCallback((err) => {
    console.error(err);
    const denied = String(err?.code || err?.message).toLowerCase().includes("permission");
    showToast(denied
      ? "Немає доступу до бази Firebase. Перевірте правила Realtime Database (див. README)."
      : "Помилка з'єднання з базою: " + (err?.message || err), 10000);
  }, [showToast]);

  const { messages, readers, pending, myRead, initialRead, loaded, send, markRead } = useChat(uid, nick, onError);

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
    if (loaded && atBottomRef.current && document.visibilityState === "visible" && !hidden) markRead(lastTs);
  }, [loaded, hidden, lastTs, markRead]);

  const onScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const b = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    atBottomRef.current = b;
    setAtBottom(b);
    tryMarkRead();
  }, [tryMarkRead]);

  // Прокрутка: на старті — до непрочитаних або вниз; далі — вниз, якщо ми були внизу або це наше повідомлення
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
      const last = messages[messages.length - 1];
      if (last.uid === uid || atBottomRef.current) el.scrollTop = el.scrollHeight;
    }
    prevLen.current = messages.length;
    onScroll();
  }, [messages, loaded, sepKey, uid, onScroll]);

  useEffect(() => {
    document.addEventListener("visibilitychange", tryMarkRead);
    window.addEventListener("focus", tryMarkRead);
    return () => {
      document.removeEventListener("visibilitychange", tryMarkRead);
      window.removeEventListener("focus", tryMarkRead);
    };
  }, [tryMarkRead]);

  // Повернулися з екрана зміни ніку — знову внизу
  useLayoutEffect(() => {
    if (!hidden && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [hidden]);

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

  // Інші учасники й час, до якого вони дочитали
  const others = useMemo(
    () => Object.entries(readers)
      .filter(([rid]) => rid !== uid)
      .map(([, r]) => ({ nick: r?.nick || "без імені", ts: r?.ts || 0 })),
    [readers, uid],
  );
  const participants = Object.keys(readers).length;

  const handleSend = useCallback((text) => {
    setSepKey(null);
    return send(text);
  }, [send]);

  // Готуємо список: роздільники дат, групи бульбашок, статуси
  const items = useMemo(() => messages.map((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const newDay = !prev || dayKey(prev.ts) !== dayKey(m.ts);
    const sep = m.key === sepKey;
    const first = newDay || sep || prev.uid !== m.uid || m.ts - prev.ts > GROUP_GAP;
    const nextBreaks = !next || dayKey(next.ts) !== dayKey(m.ts) || next.key === sepKey
      || next.uid !== m.uid || next.ts - m.ts > GROUP_GAP;
    const out = m.uid === uid;
    let status, readBy;
    if (out) {
      const names = others.filter((r) => r.ts >= m.ts).map((r) => r.nick);
      status = pending.has(m.key) ? "pending" : names.length ? "read" : "sent";
      readBy = names.join(", ");
    }
    return { m, out, first, last: nextBreaks, newDay, sep, status, readBy };
  }), [messages, sepKey, uid, others, pending]);

  return (
    <div className="app" hidden={hidden}>
      <header className="topbar">
        <div className="chat-avatar" aria-hidden="true">C</div>
        <div className="chat-title">
          <div className="chat-name">Загальний чат</div>
          <div className="chat-sub">
            {loaded
              ? `${participants} ${plural(participants, "учасник", "учасники", "учасників")}`
              : "підключення…"}
            {ROOM !== "main" && ` · кімната «${ROOM}»`}
          </div>
        </div>
        <button className="icon-btn" title="Змінити нікнейм" onClick={onChangeNick}>
          <span className="me-nick">{nick}</span>
          <PencilIcon />
        </button>
      </header>

      <main className="messages" ref={listRef} onScroll={onScroll} aria-live="polite">
        {!loaded && <div className="loading">Завантаження повідомлень…</div>}
        {loaded && !messages.length && (
          <div className="date-sep">Повідомлень ще немає — напишіть першим!</div>
        )}
        {items.map(({ m, out, first, last, newDay, sep, status, readBy }) => (
          <Fragment key={m.key}>
            {newDay && <div className="date-sep">{dayLabel(m.ts)}</div>}
            {sep && <div className="unread-sep">Непрочитані повідомлення</div>}
            <Message m={m} out={out} first={first} last={last} status={status} readBy={readBy} />
          </Fragment>
        ))}
      </main>

      {!atBottom && (
        <button
          className="to-bottom"
          title="До нових повідомлень"
          onClick={() => listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })}
        >
          <DownIcon />
          {unread > 0 && <span className="badge">{unread > 99 ? "99+" : unread}</span>}
        </button>
      )}

      <Composer onSend={handleSend} />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
