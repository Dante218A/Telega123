import { useState } from "react";
import Login from "./components/Login.jsx";
import Chat from "./components/Chat.jsx";
import { newId } from "./utils.js";

function getUid() {
  let uid = localStorage.getItem("telega.uid");
  if (!uid) {
    uid = newId();
    localStorage.setItem("telega.uid", uid);
  }
  return uid;
}

export default function App() {
  const [uid] = useState(getUid);
  const [nick, setNick] = useState(() => localStorage.getItem("telega.nick") || "");
  const [editing, setEditing] = useState(false);

  const saveNick = (v) => {
    localStorage.setItem("telega.nick", v);
    setNick(v);
    setEditing(false);
  };

  return (
    <>
      {(!nick || editing) && <Login initial={nick} onSubmit={saveNick} />}
      {nick && <Chat uid={uid} nick={nick} hidden={editing} onChangeNick={() => setEditing(true)} />}
    </>
  );
}
