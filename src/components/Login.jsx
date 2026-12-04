import { useState } from "react";
import { PlaneIcon } from "../icons.jsx";

export default function Login({ initial = "", onSubmit }) {
  const [value, setValue] = useState(initial);

  const submit = (e) => {
    e.preventDefault();
    const v = value.trim().replace(/\s+/g, " ").slice(0, 32);
    if (v) onSubmit(v);
  };

  return (
    <div className="login">
      <form className="login-card" autoComplete="off" onSubmit={submit}>
        <div className="login-logo" aria-hidden="true"><PlaneIcon /></div>
        <h1>Telega123</h1>
        <p className="login-sub">Один загальний чат для всіх. Як вас називати?</p>
        <input
          type="text"
          maxLength={32}
          placeholder="Ваш нікнейм"
          required
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
        <button type="submit">Увійти в чат</button>
      </form>
    </div>
  );
}
