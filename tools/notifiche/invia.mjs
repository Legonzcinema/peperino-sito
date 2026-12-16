// Peperino · invio notifiche (gira su GitHub Actions ogni 10 minuti, gratis per i repository pubblici)
// 1) «Sara ha giocato al tuo quiz: 7/12» per ogni partita finita (contatori «ev», a = finish)
// 2) Promemoria una sola volta: quiz creato da più di 2 ore e ancora nessuna partita
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

const sa = process.env.FIREBASE_SA;
if (!sa) { console.log("Segreto FIREBASE_SA assente: niente da fare."); process.exit(0); }
initializeApp({ credential: cert(JSON.parse(sa)) });
const db = getFirestore(), fcm = getMessaging();
const APP = "https://peperino.app/gioca/";
const stateRef = db.doc("config/push_state");
const now = Date.now();
const st = (await stateRef.get()).data() || {};
const since = st.last ? st.last.toDate() : new Date(now - 15 * 60e3);
const reminded = new Set(st.reminded || []);
// Regole per non stancare nessuno (decise il 16/12/2026):
// niente avvisi tra le 22 e le 9 (si recuperano la mattina, riuniti) · massimo 2 al giorno per persona ·
// massimo 3 per ogni quiz, a distanza di almeno 6 ore · dopo 7 giorni un quiz non manda più niente · una sfida ricevuta avvisa una volta sola
const MAX_DAY = 2, MAX_QUIZ = 3, GAP = 6 * 3600e3, LIFE = 7 * 864e5;
const rome = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" }).format(now);
const today = rome.slice(0, 10), hour = +rome.slice(11, 13);
if (hour >= 22 || hour < 9) { console.log("Ore di riposo: gli avvisi partono dopo le 9."); process.exit(0); }
const day = st.day === today ? { ...(st.perDay || {}) } : {};
const perQuiz = Object.fromEntries(Object.entries(st.perQuiz || {}).filter(([, v]) => now - v.t < LIFE));
const tokCache = new Map();
let sent = 0, dead = 0;

async function tokenOf(uid) {
  if (!uid) return null;
  if (tokCache.has(uid)) return tokCache.get(uid);
  const d = await db.doc("push/" + uid).get();
  const t = d.exists ? d.data().t : null; tokCache.set(uid, t); return t;
}
async function send(uid, title, body, url, tag) {
  if ((day[uid] || 0) >= MAX_DAY) return false;
  const token = await tokenOf(uid); if (!token) return false;
  try {
    await fcm.send({ token, data: { title, body, url, tag }, webpush: { headers: { Urgency: "high", TTL: "86400" } } });
    sent++; day[uid] = (day[uid] || 0) + 1; return true;
  } catch (e) {
    const c = e.errorInfo && e.errorInfo.code || "";
    if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(c)) { await db.doc("push/" + uid).delete().catch(() => {}); tokCache.set(uid, null); dead++; }
    else console.log("Invio non riuscito:", c || e.message);
  }
  return false;
}

// 0) quiz mandati dentro l'app a chi è nella cerchia
const invs = await db.collection("inviti").where("at", ">", Timestamp.fromDate(since)).get();
for (const d of invs.docs) {
  const v = d.data();
  await send(v.a, (v.n || "Un amico") + " ti ha sfidato 🌶️", "Ha fatto un quiz nuovo: 2 minuti e vediamo quanto vi conoscete.", APP + "#/g/" + v.q, "i-" + v.q);
}

// 1) partite finite dall'ultimo giro
const evs = await db.collection("ev").where("at", ">", Timestamp.fromDate(since)).get();
const finishes = evs.docs.map(d => d.data()).filter(e => e.a === "finish" && e.q);
const byQuiz = new Map(); finishes.forEach(e => byQuiz.set(e.q, (byQuiz.get(e.q) || 0) + 1));
for (const [qid, n] of byQuiz) {
  const q = await db.doc("quizzes/" + qid).get(); if (!q.exists) continue;
  const quiz = q.data(), pq = perQuiz[qid] || { n: 0, t: 0 };
  if (quiz.created && quiz.created.toMillis && now - quiz.created.toMillis() > LIFE) continue;
  if (pq.n >= MAX_QUIZ || now - pq.t < GAP) continue;
  const last = await db.collection("quizzes/" + qid + "/plays").orderBy("at", "desc").limit(n).get();
  const names = last.docs.map(d => d.data().name).filter(Boolean);
  let title, body;
  if (names.length === 1) { const p = last.docs[0].data(); title = names[0] + " ha giocato al tuo quiz 🌶️"; body = "Ha fatto " + p.score + "/12. Entra e scopri dove ha sbagliato."; }
  else { title = names.length + " amici hanno giocato al tuo quiz 🌶️"; body = names.slice(0, 3).join(", ") + (names.length > 3 ? " e altri" : "") + ": guarda la classifica."; }
  if (await send(quiz.owner, title, body, APP + "#/risultati/" + qid, "q-" + qid)) perQuiz[qid] = { n: pq.n + 1, t: now };
}

// 2) promemoria per i quiz ancora vuoti (creati tra 26 e 2 ore fa, una volta sola)
const recent = await db.collection("quizzes").where("created", ">=", Timestamp.fromMillis(now - 26 * 3600e3)).get();
for (const d of recent.docs) {
  const q = d.data(), created = q.created && q.created.toMillis ? q.created.toMillis() : now;
  if (now - created < 2 * 3600e3 || reminded.has(d.id)) continue;
  const any = await db.collection("quizzes/" + d.id + "/plays").limit(1).get();
  reminded.add(d.id);
  if (!any.empty) continue;
  const here = await db.collection("ev").where("q", "==", d.id).get();   // «Passa il telefono»: hanno giocato sul suo telefono
  if (here.docs.some(e => e.data().c === "passa")) continue;
  await send(q.owner, "Il tuo quiz è ancora vuoto 👀", "Nessuno ha ancora giocato: mandalo nel gruppo WhatsApp, bastano 2 minuti a testa.", APP + "#/condividi/" + d.id, "r-" + d.id);
}

await stateRef.set({ last: Timestamp.fromMillis(now), reminded: [...reminded].slice(-500), day: today, perDay: day, perQuiz, runAt: FieldValue.serverTimestamp(), sent, dead }, { mergeFields: ["last", "reminded", "day", "perDay", "perQuiz", "runAt", "sent", "dead"] });
console.log("Partite:", finishes.length, "· notifiche inviate:", sent, "· token scaduti tolti:", dead);
