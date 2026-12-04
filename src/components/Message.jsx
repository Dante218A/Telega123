import { memo, useState } from "react";
import { CheckIcon, ChecksIcon, ClockIcon, ReplyIcon, SmileIcon } from "../icons.jsx";
import { formatFull, formatTime, isEmojiOnly, nickColor, REACTION_EMOJI, REACTIONS, splitLinks } from "../utils.js";
import Avatar from "./Avatar.jsx";

function Status({ state, readBy }) {
  if (state === "pending") return <span className="status" title="Надсилається…"><ClockIcon /></span>;
  if (state === "read") return <span className="status read" title={"Прочитали: " + readBy}><ChecksIcon /></span>;
  return <span className="status" title="Надіслано, ще не прочитано"><CheckIcon /></span>;
}

function Message({ m, out, first, last, status, readBy, reactions, myUid, onReact, onReply, onJump }) {
  const [picker, setPicker] = useState(false);
  const [open, setOpen] = useState(false); // на телефоні дії з'являються після тапу
  const big = isEmojiOnly(m.text);

  const chips = REACTIONS
    .map(([id]) => [id, reactions?.[id] ? Object.entries(reactions[id]) : []])
    .filter(([, list]) => list.length);

  const cls = ["msg", out ? "out" : "in", first && "first", last && "last", status === "pending" && "pending",
    big && "big", picker && "picking", open && "open", chips.length && "has-reactions"].filter(Boolean).join(" ");

  const react = (id) => { onReact(m.key, id); setPicker(false); setOpen(false); };
  const tap = (e) => { if (!e.target.closest("a, button")) setOpen((v) => !v); };

  return (
    <div className={cls} id={"m-" + m.key}>
      {!out && (
        <div className="msg-avatar">{last && <Avatar name={m.nick} photo={m.photo} size={34} />}</div>
      )}
      <div className="msg-col">
        <div className="bubble" onClick={tap} onDoubleClick={() => react("love")}>
          {!out && first && (
            <div className="author" style={{ color: nickColor(m.nick) }}>{m.nick}</div>
          )}
          {m.replyTo && (
            <button className="quote" onClick={() => onJump(m.replyTo.key)} title="Перейти до повідомлення">
              <span className="quote-nick">{m.replyTo.nick}</span>
              <span className="quote-text">{m.replyTo.text}</span>
            </button>
          )}
          <div className="text">
            {splitLinks(m.text).map((p, i) =>
              p.href
                ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer">{p.text}</a>
                : <span key={i}>{p.text}</span>,
            )}
            <span className="meta">
              <time title={formatFull(m.ts)}>{formatTime(m.ts)}</time>
              {out && <Status state={status} readBy={readBy} />}
            </span>
          </div>

          <div className="msg-actions">
            <button className="act" title="Відповісти" onClick={() => { onReply(m); setOpen(false); }}><ReplyIcon /></button>
            <button className="act" title="Реакція" onClick={() => setPicker((v) => !v)}><SmileIcon /></button>
          </div>
          {picker && (
            <div className="react-picker" onMouseLeave={() => setPicker(false)}>
              {REACTIONS.map(([id, e]) => (
                <button key={id} onClick={() => react(id)} title={e}>{e}</button>
              ))}
            </div>
          )}
        </div>

        {chips.length > 0 && (
          <div className="reactions">
            {chips.map(([id, list]) => (
              <button
                key={id}
                className={"chip" + (list.some(([uid]) => uid === myUid) ? " mine" : "")}
                title={list.map(([, n]) => n).join(", ")}
                onClick={() => react(id)}
              >
                <span>{REACTION_EMOJI[id]}</span>{list.length}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(Message);
