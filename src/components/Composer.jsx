import { useLayoutEffect, useRef, useState } from "react";
import { SendIcon } from "../icons.jsx";

export default function Composer({ onSend }) {
  const [text, setText] = useState("");
  const ref = useRef(null);

  // Поле росте разом з текстом
  useLayoutEffect(() => {
    const el = ref.current;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  }, [text]);

  const submit = async (e) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    ref.current.focus();
    const ok = await onSend(value);
    if (!ok) setText(value); // не вдалося — повертаємо текст у поле
  };

  return (
    <form className="composer" autoComplete="off" onSubmit={submit}>
      <textarea
        ref={ref}
        rows={1}
        maxLength={4000}
        placeholder="Повідомлення…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
        }}
      />
      <button type="submit" className="send-btn" title="Надіслати (Enter)" disabled={!text.trim()}>
        <SendIcon />
      </button>
    </form>
  );
}
