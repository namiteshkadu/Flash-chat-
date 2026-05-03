import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDmLVCVUqiOBj8DHCyx8tbTWlUawQDsQ2Q",
  authDomain: "chat-app-54ff7.firebaseapp.com",
  projectId: "chat-app-54ff7",
  storageBucket: "chat-app-54ff7.firebasestorage.app",
  messagingSenderId: "544933293637",
  appId: "1:544933293637:web:6dc469a9b04a32361d3d2c",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;