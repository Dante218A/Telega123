import { memo, useState } from "react";
import { initials, nickColor } from "../utils.js";

function Avatar({ name, photo, size = 36, online = false }) {
  const [broken, setBroken] = useState(false);
  const color = nickColor(name || "?");
  return (
    <span className="avatar" style={{ width: size, height: size, "--av": color }}>
      {photo && !broken
        ? <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        : <span className="avatar-initials" style={{ fontSize: size * 0.4 }}>{initials(name)}</span>}
      {online && <span className="avatar-online" />}
    </span>
  );
}

export default memo(Avatar);
