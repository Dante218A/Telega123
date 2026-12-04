import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CloseIcon, ReplyIcon, SendIcon, SmileIcon } from "../icons.jsx";
import { EMOJI_PICKER } from "../utils.js";

export default function Composer({ onSend, onTyping, replyTo, onCancelReply }) {
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(false);
  const ref = useRef(null);

  // Поле росте разом з текстом
  useLayoutEffect(() => {
    const el = ref.current;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [text]);

  useEffect(() => { if (replyTo) ref.current.focus(); }, [replyTo]);

  const submit = async (e) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    setEmoji(false);
    ref.current.focus();
    const ok = await onSend(value);
    if (!ok) setText(value); // не вдалося — повертаємо текст у поле
  };

  const addEmoji = (e) => {
    const el = ref.current;
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    setText(text.slice(0, start) + e + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + e.length;
    });
  };

  return (
    <div className="composer-wrap">
      {replyTo && (
        <div className="reply-bar glass">
          <ReplyIcon />
          <div className="reply-info">
            <div className="reply-nick">Відповідь для {replyTo.nick}</div>
            <div className="reply-text">{replyTo.text}</div>
          </div>
          <button className="icon-btn" title="Скасувати" onClick={onCancelReply}><CloseIcon /></button>
        </div>
      )}

      {emoji && (
        <div className="emoji-panel glass">
          {EMOJI_PICKER.map((e) => <button key={e} onClick={() => addEmoji(e)}>{e}</button>)}
        </div>
      )}

      <form className="composer" autoComplete="off" onSubmit={submit}>
        <div className="input-pill glass">
          <button
            type="button"
            className={"icon-btn emoji-btn" + (emoji ? " active" : "")}
            title="Емодзі"
            onClick={() => setEmoji((v) => !v)}
          >
            <SmileIcon />
          </button>
          <textarea
            ref={ref}
            rows={1}
            maxLength={4000}
            placeholder="Напишіть повідомлення…"
            value={text}
            onChange={(e) => { setText(e.target.value); if (e.target.value) onTyping(); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
              if (e.key === "Escape") { setEmoji(false); onCancelReply(); }
            }}
          />
        </div>
        <button type="submit" className="send-btn" title="Надіслати (Enter)" disabled={!text.trim()}>
          <SendIcon />
        </button>
      </form>
    </div>
  );
}
