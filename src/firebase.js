import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, GithubAuthProvider, GoogleAuthProvider } from "firebase/auth";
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
export const auth = getAuth(app);
auth.languageCode = "uk";

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
export const githubProvider = new GithubAuthProvider();

// Кімната: за замовчуванням "main"; ?room=test — окрема кімната для перевірок
export const ROOM =
  (new URLSearchParams(location.search).get("room") || "main").replace(/[^\w-]/g, "").slice(0, 40) || "main";

const base = `rooms/${ROOM}`;
export const messagesRef = ref(db, `${base}/messages`);
export const readsRef = ref(db, `${base}/reads`);
export const reactionsRef = ref(db, `${base}/reactions`);
export const typingRef = ref(db, `${base}/typing`);
export const onlineRef = ref(db, `${base}/online`);
export const readRefOf = (uid) => ref(db, `${base}/reads/${uid}`);
export const typingRefOf = (uid) => ref(db, `${base}/typing/${uid}`);
export const onlineRefOf = (uid) => ref(db, `${base}/online/${uid}`);
export const reactionRefOf = (msgKey, emojiId, uid) => ref(db, `${base}/reactions/${msgKey}/${emojiId}/${uid}`);
export const connectedRef = ref(db, ".info/connected");
