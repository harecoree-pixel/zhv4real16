// Paste your Firebase web app configuration here (Firebase Console → Project settings → Your apps).
// Keep this file private if you add any non-public secrets. Firebase web config itself is not a password.
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Replace with the UID of the admin account created in Firebase Authentication.
// The same UID must be used in firestore.rules and storage.rules.
export const ADMIN_UID = "PASTE_ADMIN_USER_UID_HERE";
