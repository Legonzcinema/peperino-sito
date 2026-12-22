/* Peperino: funziona anche con connessione debole */
var CACHE = "pc-v6";
var SHELL = ["./", "index.html", "qrcode.js", "manifest.webmanifest", "../config.js", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); })); self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); })); })); self.clients.claim(); });
self.addEventListener("fetch", function(e){
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  var page = e.request.mode === "navigate", core = page || /\/config\.js$/.test(u.pathname);
  var saved = function(){ return caches.match(e.request).then(function(m){ return m || (page ? caches.match("index.html") : (core ? caches.match("../config.js") : undefined)); }); };
  var net = fetch(e.request).then(function(r){
    /* si tengono solo le risposte buone e intere (non gli errori, non i pezzi di video) */
    if (r.status === 200) { var copy = r.clone(); caches.open(CACHE).then(function(c){ return c.put(e.request, copy); }).catch(function(){}); }
    return r;
  });
  var fall = net.catch(function(){ return saved().then(function(m){ return m || Response.error(); }); });
  if (!core) return e.respondWith(fall);
  /* rete lentissima: dopo 5 secondi si apre la copia salvata, se c'è */
  e.respondWith(Promise.race([fall, new Promise(function(ok){ setTimeout(function(){ saved().then(function(m){ if (m) ok(m); }); }, 5000); })]));
});

/* Notifiche push (messaggi «data» di Firebase Cloud Messaging: title, body, url) */
self.addEventListener("push", function(e){
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch(x){ d = {}; }
  var m = d.data || d.notification || d;
  e.waitUntil(self.registration.showNotification(m.title || "Peperino", {body:m.body || "", icon:"icons/icon-192.png", badge:"icons/icon-192.png", tag:m.tag || undefined, data:{url:m.url || "./"}}));
});
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:"window", includeUncontrolled:true}).then(function(list){
    for (var i=0;i<list.length;i++){ if (list[i].url.indexOf(self.registration.scope) === 0 && "focus" in list[i]) { list[i].navigate(url); return list[i].focus(); } }
    return clients.openWindow(url);
  }));
});
