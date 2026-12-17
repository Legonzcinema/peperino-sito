// Testi degli avvisi: incuriosiscono, ma dicono solo cose vere (decisione di Massimo, 17/12/2026)
export function testoPartite(plays, tot = 12) {
  const nomi = plays.map(p => p.name);
  if (plays.length === 1) {
    const s = plays[0].score, err = tot - s, title = nomi[0] + " ha giocato al tuo quiz 🌶️";
    if (!Number.isFinite(s)) return { title, body: "Quanto ti conosce davvero? Entra e guarda 👀" };
    if (err <= 0) return { title, body: s + " su " + tot + ": sa proprio tutto di te. Te l'aspettavi? 👀" };
    if (err === 1) return { title, body: "Ha sbagliato una sola risposta su di te. Indovina quale 👀" };
    return { title, body: "Ha fatto " + s + "/" + tot + ": " + err + " risposte sbagliate su di te. Indovina quali 👀" };
  }
  const voti = plays.map(p => p.score).filter(Number.isFinite), title = plays.length + " amici hanno giocato al tuo quiz 🌶️";
  const chi = nomi.length === 2 ? nomi.join(" o ") : nomi.slice(0, 3).join(", ") + (nomi.length > 3 ? " e altri" : "");
  if (voti.length > 1 && Math.max(...voti) > Math.min(...voti)) return { title, body: chi + ": chi ti conosce meglio? E chi ti conosce meno? 👀" };
  return { title, body: chi + ": chi ti conosce davvero? Entra e guarda 👀" };
}
