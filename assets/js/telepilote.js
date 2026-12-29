/* Espace Télépilote : connexion, droits d'accès et lecture du contenu protégé.
   Le contenu (manuel, questions, schémas) est dans Firestore, jamais dans ce dépôt public.
   La protection réelle est faite par les règles de sécurité Firestore. */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot, serverTimestamp, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAV5NQWfp8n9RkTrHSwqssBJ4R9lNAuYK8",
  authDomain: "aph-drone.firebaseapp.com",
  projectId: "aph-drone",
  storageBucket: "aph-drone.firebasestorage.app",
  messagingSenderId: "316810168380",
  appId: "1:316810168380:web:66cb916cec4fdc00b9db39"
};
export const ADMIN_EMAIL = 'aph.moreau@gmail.com';
const LOCAL = location.hostname === 'localhost';
const neuf = !getApps().length;
export const app = neuf ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
export function brancherTest(a, d){
  if(!LOCAL) return;
  if(a) connectAuthEmulator(a, 'http://localhost:9099', { disableWarnings: true });
  if(d) connectFirestoreEmulator(d, 'localhost', 8080);
}
if(neuf) brancherTest(auth, db);

const $ = i => document.getElementById(i);
const cleAppareil = () => {
  try{
    let k = localStorage.getItem('aph-tp-appareil');
    if(!k){ k = crypto.randomUUID(); localStorage.setItem('aph-tp-appareil', k); }
    return k;
  }catch{ return crypto.randomUUID(); }
};

/* Lit un document du contenu protégé. Rend l'objet, ou lève une erreur. */
export async function contenu(id){
  const s = await getDoc(doc(db, 'telepilote_contenu', id));
  if(!s.exists()) throw new Error('absent');
  return s.data();
}
/* Lit une image protégée et rend une adresse utilisable seulement dans cette page. */
const images = new Map();
export function image(id){
  if(!images.has(id)) images.set(id, contenu(id).then(d => URL.createObjectURL(new Blob([d.b.toUint8Array()], { type: 'image/webp' }))).catch(e => { images.delete(id); throw e; }));
  return images.get(id);
}

function porte(html){
  let p = $('tp-porte');
  if(!p){ p = document.createElement('div'); p.id = 'tp-porte'; document.body.appendChild(p); }
  p.innerHTML = `<div class="tp-boite" role="status">${html}</div>`;
  p.hidden = false; document.body.classList.add('tp-ferme');
  return p;
}
function ouvrir(){ const p = $('tp-porte'); if(p) p.hidden = true; document.body.classList.remove('tp-ferme'); }

const css = document.createElement('style');
css.textContent = `#tp-porte{position:fixed;inset:0;z-index:9999;background:#F5F7FA;display:grid;place-items:center;padding:20px;font:16px/1.55 Inter,system-ui,sans-serif;color:#0B1F3A}
#tp-porte[hidden]{display:none}.tp-boite{background:#fff;border:1px solid #dde3ec;border-radius:14px;padding:30px 26px;max-width:460px;width:100%}
.tp-boite h1{font-size:23px;line-height:1.25;margin:0 0 10px;font-weight:700;letter-spacing:-.01em}.tp-boite p{margin:0 0 14px}
.tp-boite a.tp-b,.tp-boite button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 22px;border-radius:10px;border:0;background:#1F5FAF;color:#fff;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
.tp-boite button:disabled{opacity:.4}.tp-boite label{display:flex;gap:12px;align-items:flex-start;margin:0 0 18px}.tp-boite input{width:22px;height:22px;flex:none;margin:2px 0 0}
body.tp-ferme{overflow:hidden}
@media print{.tp-protege body *{display:none!important}}
.tp-lecture{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}`;
document.head.appendChild(css);

/* Vérifie la connexion et le droit d'accès, puis appelle demarrer({nom,email,admin}). */
export function garde(demarrer){
  document.documentElement.classList.add("tp-protege");
  porte('<h1>Espace Télépilote</h1><p>Vérification de votre accès…</p>');
  let lance = false;
  onAuthStateChanged(auth, async user => {
    if(lance){ if(!user) location.reload(); return; }
    if(!user){
      porte(`<h1>Espace Télépilote</h1><p>Connectez-vous avec le compte reçu d'APH Drone pour ouvrir votre manuel et votre entraînement.</p><p><a class="tp-b" href="/pages/connexion.html?next=${encodeURIComponent(location.pathname)}">Se connecter</a></p>`);
      return;
    }
    const email = (user.email || '').toLowerCase(), admin = email === ADMIN_EMAIL;
    try{
      let nom = 'APH Drone';
      if(!admin){
        const a = await getDoc(doc(db, 'telepilote_acces', email));
        const d = a.data(), fini = d?.fin && d.fin.toMillis() < Date.now();
        if(!d || !d.actif || fini){
          porte(`<h1>${fini ? 'Votre accès est terminé' : "Vous n'avez pas encore accès"}</h1><p>${fini ? 'La durée prévue est écoulée.' : 'Ce compte n\'est pas ouvert à l\'espace Télépilote.'} Contactez APH Drone pour l'activer.</p><p><a class="tp-b" href="/pages/contact.html?sujet=telepilote">Contacter APH Drone</a></p>`);
          return;
        }
        nom = d.nom || email;
        await conditions(email);
        await appareilUnique(email);
      }
      lance = true; ouvrir();
      await demarrer({ nom, email, admin });
    }catch(e){
      console.error(e);
      porte('<h1>Connexion interrompue</h1><p>Votre espace n\'a pas pu s\'ouvrir. Vérifiez votre connexion internet, puis réessayez.</p><p><button onclick="location.reload()">Réessayer</button></p>');
    }
  });
}

async function conditions(email){
  const r = doc(db, 'telepilote_sessions', email), s = await getDoc(r);
  if(s.data()?.accepte) return;
  await new Promise(ok => {
    const p = porte(`<h1>Avant de commencer</h1><p>Le manuel et l'entraînement sont réservés à votre usage personnel. Votre nom figure sur chaque page.</p><label><input type="checkbox" id="tp-ok"><span>Je m'engage à ne pas copier, diffuser ni prêter ces contenus ou mon accès.</span></label><p><button id="tp-go" disabled>Ouvrir mon espace</button></p>`);
    p.querySelector('#tp-ok').onchange = e => p.querySelector('#tp-go').disabled = !e.target.checked;
    p.querySelector('#tp-go').onclick = ok;
  });
  await setDoc(r, { accepte: serverTimestamp() }, { merge: true });
}

/* Un seul appareil ouvert à la fois : le dernier ouvert prend la main. */
async function appareilUnique(email){
  const r = doc(db, 'telepilote_sessions', email), moi = cleAppareil();
  const prendre = () => setDoc(r, { appareil: moi, ouvert: serverTimestamp() }, { merge: true });
  await prendre();
  onSnapshot(r, s => {
    const a = s.data()?.appareil;
    if(a && a !== moi){
      porte('<h1>Ouvert sur un autre appareil</h1><p>Votre espace ne peut être ouvert que sur un appareil à la fois.</p><p><button id="tp-ici">Continuer ici</button></p>').querySelector('#tp-ici').onclick = async () => { await prendre(); ouvrir(); };
    }
  }, () => porte('<h1>Votre accès a changé</h1><p>Votre accès vient d\'être modifié. Contactez APH Drone si besoin.</p><p><a class="tp-b" href="/pages/contact.html?sujet=telepilote">Contacter APH Drone</a></p>'));
}

export const quitter = () => signOut(auth).then(() => location.href = '/pages/connexion.html');

/* Freins à la copie : ils découragent, ils ne rendent pas la capture impossible. */
export function freins(zone){
  zone.classList.add('tp-lecture');
  for(const t of ['contextmenu', 'copy', 'cut', 'dragstart']) zone.addEventListener(t, e => e.preventDefault());
  const cacher = v => zone.style.filter = v ? 'blur(18px)' : '';
  addEventListener('blur', () => cacher(true));
  addEventListener('focus', () => cacher(false));
  document.addEventListener('visibilitychange', () => cacher(document.hidden));
  zone.addEventListener('pointerdown', () => cacher(false));
  addEventListener('keyup', e => { if(e.key === 'PrintScreen'){ cacher(true); setTimeout(() => cacher(false), 1500); } });
}
