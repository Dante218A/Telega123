# ChatFriends

Простий груповий чат у стилі Telegram: один загальний чат «всі з усіма», без каналів і новин.
Повідомлення зберігаються у Firebase Realtime Database.

## Можливості

- вхід через **Google** або **GitHub** (Firebase Authentication), аватарки з профілю;
- уся історія переписки з датами й часом, статуси 🕓 → ✓ → ✓✓ (хто прочитав — у підказці);
- **реакції** 👍❤️😂😮😢🔥 (подвійний клік по повідомленню — ❤️), **відповіді** з цитатою;
- видно, **хто онлайн** і **хто друкує**;
- панель емодзі, повідомлення лише з емодзі показуються великими, 🎉 запускає конфетті;
- звук нового повідомлення (можна вимкнути), світла й темна тема;
- роздільник «Непрочитані повідомлення», адаптивний дизайн для телефону.

## Технології

React 19 + Vite, Firebase Realtime Database. Сайт публікується автоматично при кожному push у `main`:

- Vercel: <https://chatfriends.vercel.app/>
- GitHub Pages (GitHub Actions, `.github/workflows/deploy.yml`): <https://dante218a.github.io/ChatFriends/>

## Файли

| Файл | Що це |
|---|---|
| `index.html` | точка входу Vite |
| `src/main.jsx`, `src/App.jsx` | запуск застосунку, вибір екрана (вхід / чат) |
| `src/components/` | `Login`, `Chat`, `Message`, `Composer` |
| `src/useChat.js` | хук: підписка на повідомлення й позначки «прочитано», надсилання |
| `src/firebase.js` | конфігурація Firebase |
| `src/style.css` | оформлення |
| `database.rules.json` | правила безпеки Realtime Database |

## Запуск локально

Потрібен Node.js.

```powershell
npm install
```

```powershell
npm run dev
```

Відкрийте адресу, яку покаже Vite (зазвичай <http://localhost:5173>).
Для перевірок є окрема кімната, щоб не засмічувати основний чат: `?room=test`.

Збірка для продакшну: `npm run build` (результат у `dist/`).

## Налаштування Firebase

1. **Authentication → Sign-in method**: увімкнути **Google**; для **GitHub** створити OAuth App
   (GitHub → Settings → Developer settings → OAuth Apps) з callback URL
   `https://prtoject-218.firebaseapp.com/__/auth/handler` і вставити Client ID / Secret у Firebase.
2. **Authentication → Settings → Authorized domains**: додати `chatfriends.vercel.app` і `dante218a.github.io`.
3. **Realtime Database → Rules**: вставити вміст `database.rules.json` і натиснути **Publish**.

Структура даних:

```
rooms/
  main/
    messages/{id}:  { uid, nick, text, ts, photo?, replyTo? { key, nick, text } }
    reads/{uid}:    { nick, ts }        // час останнього прочитаного повідомлення
    reactions/{id}/{like|love|lol|wow|sad|fire}/{uid}: nick
    online/{uid}:   { nick, photo }     // зникає при відключенні
    typing/{uid}:   { nick, ts }
```

> Писати можна лише після входу і лише від свого імені (правила перевіряють `auth.uid`).
