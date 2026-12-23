// assets/js/firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCJCEyr30OpZoKPbP6SPvNTJ_dRJHXIZGs",
    authDomain: "index-pages-2495e.firebaseapp.com",
    projectId: "index-pages-2495e",
    storageBucket: "index-pages-2495e.firebasestorage.app",
    messagingSenderId: "289175514877",
    appId: "1:289175514877:web:0526e0afab486425b75894",
    measurementId: "G-D3HCT1EV08"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export {
  auth,
  db,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
};