/* ------------------------------------------------------------------
   FIREBASE WEB CONFIG
   ------------------------------------------------------------------
   1. console.firebase.google.com  ->  new project
   2. Project settings -> Your apps -> Web  ->  copy the config object
   3. Paste it below (this file is NOT a secret: Firebase web keys are
      public by design — your data is protected by Firestore rules,
      see docs/firestore.rules)
   4. python3 build.py   (rebuilds docs/index.html with the config baked in)
   ------------------------------------------------------------------ */
window.FIREBASE_CONFIG = null;
/*  Example — replace the null above with your own object:

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSy....",
  authDomain: "neon-arena.firebaseapp.com",
  projectId: "neon-arena",
  storageBucket: "neon-arena.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef123456"
};
*/
