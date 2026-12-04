# ChatFriends

Простий груповий чат у стилі Telegram: один загальний чат «всі з усіма», без каналів і новин.
Повідомлення зберігаються у Firebase Realtime Database.

## Можливості

- вхід за нікнеймом (без пароля), нікнейм можна змінити кнопкою у шапці;
- уся історія переписки з датами й часом надсилання;
- статуси: 🕓 надсилається → ✓ надіслано → ✓✓ прочитано (наведіть на галочки, щоб побачити, хто прочитав);
- роздільник «Непрочитані повідомлення» і лічильник нових повідомлень;
- світла й темна тема (за налаштуваннями системи), адаптивно для телефону;
- Enter — надіслати, Shift+Enter — новий рядок.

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

1. Firebase Console → **Realtime Database** → вкладка **Rules**.
2. Вставте вміст `database.rules.json` і натисніть **Publish**.

Структура даних:

```
rooms/
  main/
    messages/{id}: { uid, nick, text, ts }
    reads/{uid}:   { nick, ts }   // час останнього прочитаного повідомлення
```

> Вхід без пароля: будь-хто може назватися будь-яким ніком. Для справжніх облікових записів
> пізніше можна підключити Firebase Authentication.
