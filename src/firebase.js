import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getDatabase, ref } from "firebase/database";

// Конфігурація веб-застосунку Firebase. Ці ключі публічні за задумом Firebase:
// доступ до даних захищають правила бази (database.rules.json).
const firebaseConfig = {
  apiKey: "AIzaSyBRZ9k2DyPXwsVOAxl2JT5DS2TBfJ3X-Xo",
  authDomain: "prtoject-218.firebaseapp.com",
  databaseURL: "https://prtoject-218-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "prtoject-218",
  storageBucket: "prtoject-218.firebasestorage.app",
  messagingSenderId: "778893356801",
  appId: "1:778893356801:web:0f12ae29dd153028c7b500",
  measurementId: "G-H19LD9BFYN",
};

const app = initializeApp(firebaseConfig);
isSupported().then((ok) => ok && getAnalytics(app)).catch(() => {});

export const db = getDatabase(app);

// Кімната: за замовчуванням "main"; ?room=test — окрема кімната для перевірок
export const ROOM =
  (new URLSearchParams(location.search).get("room") || "main").replace(/[^\w-]/g, "").slice(0, 40) || "main";

export const messagesRef = ref(db, `rooms/${ROOM}/messages`);
export const readsRef = ref(db, `rooms/${ROOM}/reads`);
export const readRefOf = (uid) => ref(db, `rooms/${ROOM}/reads/${uid}`);
