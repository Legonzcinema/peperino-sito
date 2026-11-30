/* ===== PEPERINO · impostazioni comuni (sito, app e admin) =====
   Compila questi campi una volta sola: li leggono il sito, l'app in /gioca/ e l'area admin. */
window.PEP_CONFIG = {
  FIREBASE: { apiKey: "AIzaSyD5rfH-y5u0FIUtQUNDSByfjCVAL2VesuY", authDomain: "peperino-gioco.firebaseapp.com", projectId: "peperino-gioco", appId: "1:52426121837:web:e18ccc3a37214399751564" },  /* Firebase > Impostazioni progetto > App web */
  APP_URL: "https://peperino.app/gioca/",          /* es. https://peperino.app/gioca/ */
  PLAY_URL: "",         /* link alla scheda Google Play, quando esiste */
  SUPPORT_EMAIL: "ciao@peperino.app",    /* es. ciao@peperino.app */
  ADMINS: ["dottorfalsetta@gmail.com", "peperinoapp@gmail.com"]   /* account Google che possono entrare nell'area admin */
};
