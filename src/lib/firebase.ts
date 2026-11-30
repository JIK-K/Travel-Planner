import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

// 웹 앱용 Firebase 설정은 공개되는 값이다. 접근 제어는 firestore.rules가 맡는다.
const firebaseConfig = {
  apiKey: "AIzaSyCrToKcrS6UfXUjuevEZqYQuLMUqAS03zI",
  authDomain: "travelplanner-c0924.firebaseapp.com",
  projectId: "travelplanner-c0924",
  storageBucket: "travelplanner-c0924.firebasestorage.app",
  messagingSenderId: "1054044038223",
  appId: "1:1054044038223:web:22f2c036434dbfd091363a",
};

const app = initializeApp(firebaseConfig);

// 기기에 캐시해 두면 다시 열 때 빠르고, 잠깐 오프라인이어도 수정이 쌓였다가 올라간다.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export const TRIPS = "trips";
