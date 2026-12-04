import { useCallback, useEffect, useRef, useState } from "react";
import {
  get, onChildAdded, onChildChanged, onDisconnect, onValue, push, remove, serverTimestamp, set,
} from "firebase/database";
import {
  connectedRef, messagesRef, onlineRef, onlineRefOf, reactionRefOf, reactionsRef, readRefOf, readsRef,
  typingRef, typingRefOf,
} from "./firebase.js";

function normalize(key, data) {
  if (!data || typeof data.text !== "string") return null;
  const r = data.replyTo;
  return {
    key,
    uid: String(data.uid || ""),
    nick: String(data.nick || "без імені"),
    photo: typeof data.photo === "string" ? data.photo : "",
    text: data.text,
    ts: typeof data.ts === "number" ? data.ts : Date.now(),
    replyTo: r && typeof r.key === "string"
      ? { key: r.key, nick: String(r.nick || ""), text: String(r.text || "") }
      : null,
  };
}

const TYPING_TTL = 6000; // скільки вважаємо людину "друкує" після останнього сигналу

/**
 * Підписка на загальний чат у Firebase Realtime Database:
 * повідомлення, позначки "прочитано", реакції, хто онлайн і хто друкує.
 */
export function useChat(user, nick, onError) {
  const uid = user.uid;
  const photo = user.photoURL || "";

  const [messages, setMessages] = useState([]);
  const [readers, setReaders] = useState({});      // uid -> { nick, ts }
  const [reactions, setReactions] = useState({});  // msgKey -> emojiId -> uid -> nick
  const [online, setOnline] = useState({});        // uid -> { nick, photo }
  const [typing, setTyping] = useState({});        // uid -> { nick, ts }
  const [pending, setPending] = useState(() => new Set());
  const [myRead, setMyRead] = useState(0);
  const [initialRead, setInitialRead] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());

  const seen = useRef(new Set());
  const myReadRef = useRef(0);
  const readyRef = useRef(false);
  const lastNickRef = useRef(nick);
  const nickRef = useRef(nick);
  const onErrorRef = useRef(onError);
  nickRef.current = nick;
  onErrorRef.current = onError;

  // ---------- Повідомлення, позначки, реакції ----------
  useEffect(() => {
    let cancelled = false;
    const unsubs = [];
    const fail = (e) => onErrorRef.current?.(e);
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
      unsubs.push(onValue(reactionsRef, (s) => setReactions(s.val() || {}), fail));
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

  // ---------- Онлайн (presence) ----------
  useEffect(() => {
    const fail = (e) => onErrorRef.current?.(e);
    const me = onlineRefOf(uid);
    const unsubConn = onValue(connectedRef, async (s) => {
      if (s.val() !== true) return;
      try {
        await onDisconnect(me).remove();
        await set(me, { nick: nickRef.current, photo });
      } catch (e) { fail(e); }
    });
    const unsubOnline = onValue(onlineRef, (s) => setOnline(s.val() || {}), fail);
    const unsubTyping = onValue(typingRef, (s) => setTyping(s.val() || {}), fail);
    onDisconnect(typingRefOf(uid)).remove().catch(() => {});
    const tick = setInterval(() => setNow(Date.now()), 2000);
    return () => {
      unsubConn();
      unsubOnline();
      unsubTyping();
      clearInterval(tick);
      remove(me).catch(() => {});
      remove(typingRefOf(uid)).catch(() => {});
    };
  }, [uid, photo]);

  // Зміна нікнейму — оновлюємо записи учасника (лише після завантаження своєї позначки)
  useEffect(() => {
    if (!readyRef.current || lastNickRef.current === nick) return;
    lastNickRef.current = nick;
    const fail = (e) => onErrorRef.current?.(e);
    set(readRefOf(uid), { nick, ts: myReadRef.current }).catch(fail);
    set(onlineRefOf(uid), { nick, photo }).catch(fail);
  }, [uid, nick, photo]);

  const markRead = useCallback((ts) => {
    if (!(ts > myReadRef.current)) return;
    myReadRef.current = ts;
    setMyRead(ts);
    set(readRefOf(uid), { nick: nickRef.current, ts }).catch((e) => onErrorRef.current?.(e));
  }, [uid]);

  // ---------- "друкує…" ----------
  const typingTimer = useRef(null);
  const typingSent = useRef(0);
  const stopTyping = useCallback(() => {
    clearTimeout(typingTimer.current);
    typingSent.current = 0;
    remove(typingRefOf(uid)).catch(() => {});
  }, [uid]);
  const notifyTyping = useCallback(() => {
    const t = Date.now();
    if (t - typingSent.current > 2500) {
      typingSent.current = t;
      set(typingRefOf(uid), { nick: nickRef.current, ts: serverTimestamp() }).catch(() => {});
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, 4000);
  }, [uid, stopTyping]);

  // ---------- Надсилання ----------
  const send = useCallback(async (text, replyTo) => {
    stopTyping();
    const msgRef = push(messagesRef);
    const key = msgRef.key;
    setPending((p) => new Set(p).add(key));
    const done = () => setPending((p) => { const n = new Set(p); n.delete(key); return n; });
    const data = { uid, nick: nickRef.current, text, ts: serverTimestamp() };
    if (photo) data.photo = photo.slice(0, 500);
    if (replyTo) data.replyTo = { key: replyTo.key, nick: replyTo.nick, text: replyTo.text.slice(0, 140) };
    try {
      await set(msgRef, data);
      done();
      return true;
    } catch (e) {
      done();
      seen.current.delete(key);
      setMessages((prev) => prev.filter((m) => m.key !== key));
      onErrorRef.current?.(e);
      return false;
    }
  }, [uid, photo, stopTyping]);

  // ---------- Реакції ----------
  const toggleReaction = useCallback((msgKey, emojiId) => {
    const mine = reactions[msgKey]?.[emojiId]?.[uid];
    const r = reactionRefOf(msgKey, emojiId, uid);
    (mine ? remove(r) : set(r, nickRef.current)).catch((e) => onErrorRef.current?.(e));
  }, [reactions, uid]);

  const typingNames = Object.entries(typing)
    .filter(([id, t]) => id !== uid && t && now - (t.ts || 0) < TYPING_TTL)
    .map(([, t]) => t.nick || "хтось");

  return {
    messages, readers, reactions, online, typingNames, pending, myRead, initialRead, loaded,
    send, markRead, toggleReaction, notifyTyping,
  };
}
