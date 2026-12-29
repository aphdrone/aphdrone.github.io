/* Ajoute la carte « Télépilote » dans l'espace client ou stagiaire, seulement si l'accès est ouvert. */
import { auth, db } from "/assets/js/telepilote.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
onAuthStateChanged(auth, async u => {
  if(!u?.email) return;
  try{
    const d = (await getDoc(doc(db, 'telepilote_acces', u.email.toLowerCase()))).data();
    if(!d?.actif || (d.fin && d.fin.toMillis() < Date.now())) return;
    const hero = document.querySelector('.client-hero,.stag-hero'); if(!hero || document.getElementById('tp-carte')) return;
    const s = document.createElement('section'); s.id = 'tp-carte';
    s.style.cssText = 'max-width:1100px;margin:0 auto;padding:36px 5% 0;font-family:Inter,sans-serif';
    s.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;justify-content:space-between;background:#fff;border:1.5px solid #1F5FAF;border-radius:14px;padding:22px 24px"><div style="flex:1 1 260px"><h2 style="margin:0 0 4px;font-size:1.2rem;color:#0B1F3A">Télépilote</h2><p style="margin:0;color:#4a5d75">Votre manuel et votre entraînement à l'examen théorique.</p></div><div style="display:flex;flex-wrap:wrap;gap:10px"><a href="/pages/telepilote.html" style="background:#1F5FAF;color:#fff;border-radius:10px;padding:12px 20px;font-weight:600;text-decoration:none">Ouvrir le manuel</a><a href="/pages/telepilote-entrainement.html" style="border:1.5px solid #1F5FAF;color:#1F5FAF;border-radius:10px;padding:11px 20px;font-weight:600;text-decoration:none">M'entraîner</a></div></div>`;
    hero.after(s);
  }catch(e){ /* pas d'accès : rien à afficher */ }
});
