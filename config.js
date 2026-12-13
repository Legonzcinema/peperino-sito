/* ===== PEPERINO · impostazioni comuni (sito, app e admin) =====
   Compila questi campi una volta sola: li leggono il sito, l'app in /gioca/ e l'area admin. */
window.PEP_CONFIG = {
  FIREBASE: { apiKey: "AIzaSyD5rfH-y5u0FIUtQUNDSByfjCVAL2VesuY", authDomain: "peperino-gioco.firebaseapp.com", projectId: "peperino-gioco", messagingSenderId: "52426121837", appId: "1:52426121837:web:e18ccc3a37214399751564" },  /* Firebase > Impostazioni progetto > App web */
  APP_URL: "https://peperino.app/gioca/",          /* es. https://peperino.app/gioca/ */
  PLAY_URL: "https://play.google.com/store/apps/details?id=app.peperino.gioco",         /* link alla scheda Google Play, quando esiste */
  SUPPORT_EMAIL: "ciao@peperino.app",
  VAPID_KEY: "BJUV24zvhCrSy813en7MIHZO2Z-4BuTza_a3p4KRfTrHL4Q_L3qskjoKjmpx6LBRFAik9rsMCde2hLVUzAEO1O4",   /* Firebase > Impostazioni progetto > Cloud Messaging > Certificati push web (chiave PUBBLICA). Vuota = notifiche spente */    /* es. ciao@peperino.app */
  /* Spazio pubblicitario (video prima di uno sblocco gratis). Per cambiare sponsor basta cambiare qui. */
  SPONSOR: { title: "StrongHer · il docufilm", sub: "Con Alessia D'Andrea · regia di Massimo Ivan Falsetta", cta: "Scopri", url: "https://strongher.it", video: "/ads/strongher_15s_v.mp4", poster: "/ads/strongher_poster_v.jpg", seconds: 13 },
  ADMINS: ["dottorfalsetta@gmail.com", "peperinoapp@gmail.com"]   /* account Google che possono entrare nell'area admin */
};

/* Codici influencer: ?ref=CODICE nel link. Vale il primo codice visto, per 60 giorni, su questo telefono. */
(function(){
  var K = "pc_ref", MAX = 60*864e5;
  try {
    var m = (location.search+"&"+location.hash).match(/[?&#]ref=([a-z0-9_-]{2,24})/i), now = Date.now();
    var cur = JSON.parse(localStorage.getItem(K) || "null");
    if (m && (!cur || now - cur.t > MAX)) localStorage.setItem(K, JSON.stringify({c:m[1].toLowerCase(), t:now}));
  } catch(e) {}
  window.pepRef = function(){ try { var c = JSON.parse(localStorage.getItem(K) || "null"); return c && Date.now() - c.t < MAX ? c.c : ""; } catch(e) { return ""; } };
})();
