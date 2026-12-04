import { useEffect, useState } from "react";
import Login from "./components/Login.jsx";
import Chat from "./components/Chat.jsx";
import { useAuth } from "./useAuth.js";

// Тема: "auto" (як у системі), "light" або "dark"
function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem("chatfriends.theme") || "auto");
  useEffect(() => {
    localStorage.setItem("chatfriends.theme", theme);
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  const isDark = theme === "dark" || (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  return [isDark, () => setTheme(isDark ? "light" : "dark")];
}

export default function App() {
  const { user, error, busy, signIn, signOut } = useAuth();
  const [isDark, toggleTheme] = useTheme();

  if (user === undefined) {
    return <div className="splash"><div className="spinner" /></div>;
  }
  if (!user) {
    return <Login onSignIn={signIn} busy={busy} error={error} />;
  }
  return <Chat key={user.uid} user={user} onSignOut={signOut} isDark={isDark} onToggleTheme={toggleTheme} />;
}
