import { ChatIcon, GithubLogo, GoogleLogo } from "../icons.jsx";

const FEATURES = [
  ["💬", "Один чат для всієї компанії"],
  ["😂", "Реакції та відповіді на повідомлення"],
  ["🟢", "Видно, хто онлайн і хто друкує"],
];

export default function Login({ onSignIn, busy, error }) {
  return (
    <div className="login">
      <div className="aurora" aria-hidden="true"><span /><span /><span /></div>
      <div className="login-card glass">
        <div className="login-logo" aria-hidden="true"><ChatIcon /></div>
        <h1>ChatFriends</h1>
        <p className="login-sub">Затишний чат для друзів. Увійдіть, щоб приєднатися до розмови.</p>

        <ul className="login-features">
          {FEATURES.map(([e, t]) => <li key={t}><span>{e}</span>{t}</li>)}
        </ul>

        <div className="login-buttons">
          <button className="btn btn-google" disabled={busy} onClick={() => onSignIn("google")}>
            <GoogleLogo /> Увійти через Google
          </button>
          <button className="btn btn-github" disabled={busy} onClick={() => onSignIn("github")}>
            <GithubLogo /> Увійти через GitHub
          </button>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}
        <p className="login-note">Ми бачимо лише ваше ім'я та фото профілю. Пароль ми не отримуємо.</p>
      </div>
    </div>
  );
}
