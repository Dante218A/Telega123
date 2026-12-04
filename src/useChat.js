import { useCallback, useEffect, useRef, useState } from "react";
import { get, onChildAdded, onChildChanged, onValue, push, serverTimestamp, set } from "firebase/database";
import { messagesRef, readRefOf, readsRef } from "./firebase.js";

function normalize(key, data) {
  if (!data || typeof data.text !== "string") return null;
  return {
    key,
    uid: String(data.uid || ""),
    nick: String(data.nick || "без імені"),
    text: data.text,
    ts: typeof data.ts === "number" ? data.ts : Date.now(),
  };
}

/**
 * Підписка на загальний чат у Firebase Realtime Database.
 * Повертає повідомлення, хто що прочитав, і функції надсилання / позначення прочитаного.
 */
export function useChat(uid, nick, onError) {
  const [messages, setMessages] = useState([]);
  const [readers, setReaders] = useState({});        // uid -> { nick, ts }
  const [pending, setPending] = useState(() => new Set());
  const [myRead, setMyRead] = useState(0);
  const [initialRead, setInitialRead] = useState(0); // myRead на момент входу — для роздільника "Непрочитані"
  const [loaded, setLoaded] = useState(false);

  const seen = useRef(new Set());
  const myReadRef = useRef(0);
  const readyRef = useRef(false);     // своя позначка "прочитано" вже завантажена з бази
  const lastNickRef = useRef(nick);   // нік, який записано в базу
  const nickRef = useRef(nick);
  const onErrorRef = useRef(onError);
  nickRef.current = nick;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    const unsubs = [];
    const fail = (e) => onErrorRef.current?.(e);
    // Кожна підписка починає з чистого списку (важливо для StrictMode і гарячого перезавантаження)
    seen.current = new Set();
    setMessages([]);
    setLoaded(false);
    readyRef.current = false;

    (async () => {
      let r = 0;
      try {
        const snap = await get(readRefOf(uid));
        r = snap.val()?.ts || 0;
        if (cancelled) return;
        await set(readRefOf(uid), { nick: nickRef.current, ts: r });
      } catch (e) {
        fail(e);
      }
      if (cancelled) return;
      readyRef.current = true;
      lastNickRef.current = nickRef.current;
      myReadRef.current = Math.max(myReadRef.current, r);
      setMyRead(myReadRef.current);
      setInitialRead(r);

      unsubs.push(onValue(readsRef, (s) => setReaders(s.val() || {}), fail));
      unsubs.push(onChildAdded(messagesRef, (s) => {
        const m = normalize(s.key, s.val());
        if (!m || seen.current.has(m.key)) return;
        seen.current.add(m.key);
        setMessages((prev) => [...prev, m]);
      }, fail));
      unsubs.push(onChildChanged(messagesRef, (s) => {
        const m = normalize(s.key, s.val());
        if (m) setMessages((prev) => prev.map((x) => (x.key === m.key ? m : x)));
      }, fail));
      // value приходить після всіх child_added для наявної історії
      unsubs.push(onValue(messagesRef, () => setLoaded(true), fail, { onlyOnce: true }));
    })();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [uid]);

  // Зміна нікнейму — оновлюємо запис у списку учасників.
  // Лише після того, як прочитали свою позначку з бази, інакше затремо її нулем.
  useEffect(() => {
    if (!readyRef.current || lastNickRef.current === nick) return;
    lastNickRef.current = nick;
    set(readRefOf(uid), { nick, ts: myReadRef.current }).catch((e) => onErrorRef.current?.(e));
  }, [uid, nick]);

  const markRead = useCallback((ts) => {
    if (!(ts > myReadRef.current)) return;
    myReadRef.current = ts;
    setMyRead(ts);
    set(readRefOf(uid), { nick: nickRef.current, ts }).catch((e) => onErrorRef.current?.(e));
  }, [uid]);

  const send = useCallback(async (text) => {
    const msgRef = push(messagesRef);
    const key = msgRef.key;
    setPending((p) => new Set(p).add(key));
    const done = () => setPending((p) => { const n = new Set(p); n.delete(key); return n; });
    try {
      await set(msgRef, { uid, nick: nickRef.current, text, ts: serverTimestamp() });
      done();
      return true;
    } catch (e) {
      done();
      seen.current.delete(key);
      setMessages((prev) => prev.filter((m) => m.key !== key));
      onErrorRef.current?.(e);
      return false;
    }
  }, [uid]);

  return { messages, readers, pending, myRead, initialRead, loaded, send, markRead };
}
