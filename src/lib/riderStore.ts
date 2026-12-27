import { initializeFirestore, getFirestore, setLogLevel, Firestore } from 'firebase/firestore';
import { getApp } from 'firebase/app';
export { collection, doc, getDocs, setDoc, deleteDoc, query, where, onSnapshot } from 'firebase/firestore';

const app = getApp();
// Silence benign internal WebChannel streaming reconnection warnings
try {
  setLogLevel('error');
} catch {
  // Ignore if already configured
}

const DB_NAME = "ai-studio-localeatsvendord-a61b068b-3029-4d93-ba41-626b03a23bbe";

let firestoreDb: Firestore;
try {
  firestoreDb = initializeFirestore(app, {
    experimentalAutoDetectLongPolling: true,
  }, DB_NAME);
} catch {
  firestoreDb = getFirestore(app, DB_NAME);
}

export const db = firestoreDb;
