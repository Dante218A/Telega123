import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { auth, githubProvider, googleProvider } from "./firebase.js";

const ERRORS = {
  "auth/popup-closed-by-user": null, // користувач сам закрив вікно — не помилка
  "auth/cancelled-popup-request": null,
  "auth/popup-blocked": "Браузер заблокував вікно входу. Дозвольте спливаючі вікна для цього сайту.",
  "auth/operation-not-allowed": "Цей спосіб входу ще не ввімкнено у Firebase (Authentication → Sign-in method).",
  "auth/unauthorized-domain": "Цей домен не додано до дозволених у Firebase (Authentication → Settings → Authorized domains).",
  "auth/account-exists-with-different-credential":
    "Акаунт з цією поштою вже входив іншим способом. Спробуйте іншу кнопку входу.",
  "auth/network-request-failed": "Немає з'єднання з інтернетом.",
};

export function useAuth() {
  const [user, setUser] = useState(undefined); // undefined — ще перевіряємо, null — не увійшов
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u || null)), []);

  const signIn = async (which) => {
    setError("");
    setBusy(true);
    try {
      await signInWithPopup(auth, which === "github" ? githubProvider : googleProvider);
    } catch (e) {
      console.error(e);
      const msg = e.code in ERRORS ? ERRORS[e.code] : "Не вдалося увійти: " + (e.message || e.code);
      if (msg) setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return { user, error, busy, signIn, signOut: () => signOut(auth) };
}
