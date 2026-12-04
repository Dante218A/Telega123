import { memo } from "react";
import { CheckIcon, ChecksIcon, ClockIcon } from "../icons.jsx";
import { formatFull, formatTime, nickColor, splitLinks } from "../utils.js";

function Status({ state, readBy }) {
  if (state === "pending") {
    return <span className="status" title="Надсилається…"><ClockIcon /></span>;
  }
  if (state === "read") {
    return <span className="status read" title={"Прочитали: " + readBy}><ChecksIcon /></span>;
  }
  return <span className="status" title="Надіслано, ще не прочитано"><CheckIcon /></span>;
}

function Message({ m, out, first, last, status, readBy }) {
  const cls = ["msg", out ? "out" : "in", first && "first", last && "last", status === "pending" && "pending"]
    .filter(Boolean).join(" ");

  return (
    <div className={cls}>
      <div className="bubble">
        {!out && first && (
          <div className="author" style={{ color: nickColor(m.nick) }}>{m.nick}</div>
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
      </div>
    </div>
  );
}

export default memo(Message);
