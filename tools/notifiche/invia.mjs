// Peperino · invio notifiche (gira su GitHub Actions ogni 10 minuti, gratis per i repository pubblici)
// 1) «Sara ha giocato al tuo quiz: 7/12» per ogni partita finita (contatori «ev», a = finish)
// 2) Promemoria una sola volta: quiz creato da più di 2 ore e ancora nessuna partita
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { testoPartite } from "./testi.mjs";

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
const MAX_DAY = 3, MAX_QUIZ = 3, GAP = 6 * 3600e3, LIFE = 7 * 864e5;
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
const invs = await db.collection("inviti").where("at", ">", Timestamp.fromDate(since)).where("at", "<=", Timestamp.fromMillis(now)).get();
const sfide = [...(st.sfide || []), ...invs.docs.map(d => { const v = d.data(); return { a: v.a, n: v.n || "", q: v.q, t: now }; })].filter(v => now - v.t < LIFE), sfideDopo = [];
for (const v of sfide) {
  if ((day[v.a] || 0) >= MAX_DAY) { sfideDopo.push(v); continue; }   // limite del giorno raggiunto: domani
  if (v.t !== now && !(await db.doc("inviti/" + v.q + "_" + v.a).get()).exists) continue;   // intanto ha già giocato o detto no
  await send(v.a, (v.n || "Un amico") + " ti ha sfidato 🌶️", "Ha fatto un quiz nuovo: 2 minuti e vediamo quanto vi conoscete.", APP + "#/g/" + v.q, "i-" + v.q);
}

// 0b) RUBRICA (capodanno): «X è su Peperino» a chi X ha in rubrica e usa già Peperino. Il foglio «arrivi» si cancella appena letto.
const arr = await db.collection("arrivi").limit(200).get();
const arrivi = [...(st.arrivi || [])].filter(v => now - v.t < 3 * 864e5), arriviDopo = [];
for (const d of arr.docs) { const v = d.data(); (v.a || []).slice(0, 200).forEach(a => { if (a && a !== d.id) arrivi.push({ a, da: d.id, n: String(v.n || "").slice(0, 24), q: String(v.q || "").slice(0, 40), t: now }); }); await d.ref.delete().catch(() => {}); }
const giaArr = new Set();
for (const v of arrivi) {
  const k = v.a + "_" + v.da; if (giaArr.has(k)) continue; giaArr.add(k);
  if ((day[v.a] || 0) >= MAX_DAY) { arriviDopo.push(v); continue; }
  await send(v.a, (v.n || "Un tuo amico") + " è su Peperino 🌶️", v.q ? "Ti ha preparato un quiz: quanto lo conosci? 2 minuti e lo scopri." : "Scopri quanto ti conosce: apri Peperino e trovi i quiz dei tuoi amici.", APP + (v.q ? "#/g/" + v.q : "#/amici"), "a-" + v.da);
}

// 1) partite finite dall'ultimo giro
// le partite arrivate quando non si può ancora avvisare (limite del giorno, 6 ore tra un avviso e l'altro) restano in attesa e si uniscono al prossimo avviso
const attesa = Object.fromEntries(Object.entries(st.attesa || {}).filter(([, v]) => now - v.t < LIFE));
const evs = await db.collection("ev").where("at", ">", Timestamp.fromDate(since)).where("at", "<=", Timestamp.fromMillis(now)).get();
const finishes = evs.docs.map(d => d.data()).filter(e => e.a === "finish" && e.q);
const byQuiz = new Map(Object.entries(attesa).map(([k, v]) => [k, v.n])); finishes.forEach(e => byQuiz.set(e.q, (byQuiz.get(e.q) || 0) + 1));
for (const [qid, n] of byQuiz) {
  const t0 = (attesa[qid] || {}).t || now; delete attesa[qid]; const aspetta = () => { attesa[qid] = { n, t: t0 }; };
  const q = await db.doc("quizzes/" + qid).get(); if (!q.exists) continue;
  const quiz = q.data(), pq = perQuiz[qid] || { n: 0, t: 0 };
  if (quiz.created && quiz.created.toMillis && now - quiz.created.toMillis() > LIFE) continue;
  if (pq.n >= MAX_QUIZ) continue;
  if (now - pq.t < GAP || (day[quiz.owner] || 0) >= MAX_DAY) { aspetta(); continue; }
  const last = await db.collection("quizzes/" + qid + "/plays").orderBy("at", "desc").limit(n).get();
  const names = last.docs.map(d => d.data().name).filter(Boolean);
  let title, body;
  if (!names.length) { aspetta(); continue; }   // il conteggio è arrivato prima della partita
  ({ title, body } = testoPartite(last.docs.map(d => d.data()).filter(p => p.name), quiz.q ? quiz.q.length : 12));
  if (await send(quiz.owner, title, body, APP + "#/risultati/" + qid, "q-" + qid)) perQuiz[qid] = { n: pq.n + 1, t: now };
}

// 1b) «Ora tocca a te»: un'ora dopo la partita, a chi ha giocato e non ha ancora creato un quiz (una volta sola; il foglio si cancella)
const tocca = await db.collection("tocca").where("at", "<=", Timestamp.fromMillis(now - 3600e3)).limit(200).get();
for (const d of tocca.docs) {
  const at = d.data().at && d.data().at.toMillis ? d.data().at.toMillis() : now;
  if ((day[d.id] || 0) >= MAX_DAY && now - at < 2 * 864e5) continue;   // limite del giorno: ci riprova al prossimo giro
  const mine = await db.collection("quizzes").where("owner", "==", d.id).limit(1).get();
  if (mine.empty) await send(d.id, "Ora tocca a te 🌶️", "Crea il tuo quiz e scopri chi ti conosce meglio: 12 domande, 2 minuti.", APP + "#/", "t-" + d.id);
  await d.ref.delete().catch(() => {});
}

// 1c) privacy: impronte dei numeri non usate da 12 mesi si cancellano (promesso nella pagina privacy)
const vecchie = await db.collection("numeri").where("at", "<", Timestamp.fromMillis(now - 365 * 864e5)).limit(200).get();
for (const d of vecchie.docs) await d.ref.delete().catch(() => {});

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

await stateRef.set({ last: Timestamp.fromMillis(now), reminded: [...reminded].slice(-500), day: today, perDay: day, perQuiz, attesa, sfide: sfideDopo, arrivi: arriviDopo.slice(-2000), runAt: FieldValue.serverTimestamp(), sent, dead }, { mergeFields: ["last", "reminded", "day", "perDay", "perQuiz", "attesa", "sfide", "arrivi", "runAt", "sent", "dead"] });
console.log("Tocca a te:", tocca.size, "· impronte scadute tolte:", vecchie.size);
console.log("Partite:", finishes.length, "· notifiche inviate:", sent, "· token scaduti tolti:", dead);
