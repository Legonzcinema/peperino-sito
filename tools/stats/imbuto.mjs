// Peperino · dove si perdono le persone tra «quiz creato» e «amico che gioca».
// Stampa SOLO numeri riassuntivi (il registro è pubblico): niente nomi, niente codici dei quiz.
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = getFirestore(), now = Date.now(), DAYS = +(process.env.GIORNI || 14);
const from = Timestamp.fromMillis(now - DAYS * 864e5);
const PROVE = new Set(["giulia", "5j7m5cjn"]);
const qs = (await db.collection("quizzes").where("created", ">=", from).get()).docs.filter(d => !PROVE.has(d.id) && !/^test|claude/i.test(d.data().creator || ""));
const evs = (await db.collection("ev").where("at", ">=", from).get()).docs.map(d => d.data());
const by = {}; for (const e of evs) { (by[e.q] = by[e.q] || []).push(e); }
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "-";
const R = { quiz: qs.length, condivisi: 0, aperti: 0, iniziati: 0, finiti: 0, conPartite: 0, partite: 0 };
const canali = {}, canaliAperti = {}, os = {}, size = {}, sizeOk = {}, perOra = {}, ritardo = [], dom = {}, partiteQ = [];
for (const d of qs) {
  const v = d.data(), id = d.id, e = by[id] || [];
  const sh = e.filter(x => x.a === "share"), op = e.filter(x => x.a === "open"), st = e.filter(x => x.a === "start"), fi = e.filter(x => x.a === "finish");
  const plays = (await db.collection("quizzes/" + id + "/plays").get()).size;
  const s = v.size || "gruppo"; size[s] = (size[s] || 0) + 1;
  const o = (sh[0] && sh[0].os) || "?"; os[o] = (os[o] || 0) + 1;
  if (sh.length) { R.condivisi++; for (const c of new Set(sh.map(x => x.c || "?"))) { canali[c] = (canali[c] || 0) + 1; if (op.length) canaliAperti[c] = (canaliAperti[c] || 0) + 1; } }
  if (op.length) R.aperti++; if (st.length) R.iniziati++; if (fi.length) R.finiti++;
  if (plays) { R.conPartite++; R.partite += plays; sizeOk[s] = (sizeOk[s] || 0) + 1; partiteQ.push(plays); }
  for (const x of st) if (/^p\d+$/.test(x.c || "")) dom[x.c] = (dom[x.c] || 0) + 1;
  const c = v.created && v.created.toMillis ? v.created.toMillis() : 0;
  if (c) { const h = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }).format(c); perOra[h] = (perOra[h] || 0) + 1;
    const fo = op.map(x => x.at && x.at.toMillis()).filter(Boolean).sort()[0]; if (fo) ritardo.push(Math.round((fo - c) / 60e3)); }
}
// chi crea: inizia a creare e si ferma?
const crea = evs.filter(e => e.a === "start" && /^crea-/.test(e.q)); const passi = {}; const sess = {};
for (const e of crea) { const n = +String(e.c || "").replace("c", ""); if (n) sess[e.q] = Math.max(sess[e.q] || 0, n); }
for (const n of Object.values(sess)) { const k = n >= 13 ? "finito" : n >= 7 ? "7-12" : n >= 2 ? "2-6" : "1"; passi[k] = (passi[k] || 0) + 1; }
console.log(`=== Ultimi ${DAYS} giorni (quiz di prova esclusi) ===`);
console.log(`Quiz creati: ${R.quiz}`);
console.log(`  condivisi (almeno un tocco su manda/copia/QR...): ${R.condivisi} (${pct(R.condivisi, R.quiz)})`);
console.log(`  link aperti da almeno un amico: ${R.aperti} (${pct(R.aperti, R.quiz)}; ${pct(R.aperti, R.condivisi)} dei condivisi)`);
console.log(`  amico che inizia a rispondere: ${R.iniziati} (${pct(R.iniziati, R.aperti)} degli aperti)`);
console.log(`  quiz con almeno una partita salvata: ${R.conPartite} (${pct(R.conPartite, R.quiz)}) · partite totali ${R.partite}`);
console.log(`Per tipo: ${JSON.stringify(size)} · con partite: ${JSON.stringify(sizeOk)}`);
console.log(`Sistema di chi condivide: ${JSON.stringify(os)}`);
console.log(`Canali usati (quiz): ${JSON.stringify(canali)} · di questi aperti: ${JSON.stringify(canaliAperti)}`);
console.log(`Ora di creazione: ${JSON.stringify(Object.fromEntries(Object.entries(perOra).sort()))}`);
console.log(`Minuti tra creazione e prima apertura: ${JSON.stringify(ritardo.sort((a, b) => a - b))}`);
console.log(`Domanda a cui l'amico arriva (p = partita): ${JSON.stringify(Object.fromEntries(Object.entries(dom).sort((a, b) => +a[0].slice(1) - +b[0].slice(1))))}`);
console.log(`Chi crea, fin dove arriva (sessioni): ${JSON.stringify(passi)}`);
console.log(`Partite per quiz (solo quelli giocati): ${JSON.stringify(partiteQ.sort((a, b) => b - a))}`);

// === 1/1/2027 · rubrica (modello WhatsApp): solo conteggi, nessun numero né nome ===
const cnt = async q => (await q.count().get()).data().count;
const numeri = db.collection("numeri");
const iscritti = await cnt(numeri), iscrittiNuovi = await cnt(numeri.where("at", ">=", from));
const conQuiz = (await numeri.select("q").get()).docs.filter(d => d.data().q).length;
const pushTot = await cnt(db.collection("push")).catch(() => "?");
const st = (await db.doc("config/push_state").get()).data() || {};
const apAmici = evs.filter(e => e.a === "open" && e.c === "amici").length, invita = evs.filter(e => e.a === "share" && e.c === "invita").length;
const am = k => evs.filter(e => e.a === "open" && e.q === "amici" && e.c === k).length;
console.log(`Schermata «I quiz dei tuoi amici»: vista ${am("vista")} · «Non ora» ${am("nonora")} · iscritti ${am("iscritto")} · rubrica rifiutata ${am("rubno")}`);
const media = R.quiz ? (R.partite / R.quiz).toFixed(2) : "-";
console.log(`--- Rubrica ---`);
console.log(`Iscritti con numero (impronta): ${iscritti} · nuovi negli ultimi ${DAYS} giorni: ${iscrittiNuovi} · con un quiz: ${conQuiz}`);
console.log(`Telefoni con notifiche attive: ${pushTot}`);
console.log(`Avvisi «X è su Peperino» in coda per domani: ${(st.arrivi || []).length} · notifiche inviate nell'ultimo giro: ${st.sent ?? "?"}`);
console.log(`Quiz aperti dalla lista «I quiz dei tuoi amici»: ${apAmici} · tocchi su «Avvisa i tuoi amici»: ${invita}`);
console.log(`OBIETTIVO amici per quiz (partite / quiz creati): ${media} · meta 2 entro il 31/01, 5 entro il 14/02`);
