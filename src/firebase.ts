import { initializeApp } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyA46mtyJPiUJ5YXECGvsQGh3EVe4-Epn8s",
  authDomain: "hydration-app-5fbf2.firebaseapp.com",
  projectId: "hydration-app-5fbf2",
  storageBucket: "hydration-app-5fbf2.appspot.com",
  messagingSenderId: "278084192890",
  appId: "1:278084192890:web:90cd5a65b633f21a4609c3",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

setPersistence(auth, browserLocalPersistence);
