import { getWebViewBridge } from './lib/settingsBridge';
import { t } from './lib/i18n';

/**
 * Enregistrement du service worker, fait a la main (pas de module virtuel) pour ne
 * pas peser sur le build HTML autonome, qui utilise sa propre configuration Vite.
 *
 * Trois cas ou on n'enregistre rien :
 * - build HTML autonome (`__OFFLINE_BUILD__`) : un seul fichier, aucun cache a gerer ;
 * - application de bureau (WebView2) : le cache figerait une version dans l'exe ;
 * - contexte non securise : un service worker exige HTTPS ou localhost.
 */

const SW_URL = '/sw.js';
const VERIF_MAJ_MS = 60 * 60 * 1000;

const STYLE_BARRE = [
  'position:fixed',
  'left:50%',
  'bottom:20px',
  'transform:translateX(-50%)',
  'z-index:9999',
  'display:flex',
  'align-items:center',
  'gap:14px',
  'padding:12px 16px',
  'border-radius:12px',
  'background:#111827',
  'color:#e5e7eb',
  'border:1px solid #263248',
  'box-shadow:0 8px 24px rgba(0,0,0,.45)',
  'font:14px/1.4 system-ui,sans-serif',
].join(';');

function activerNouvelleVersion(registration: ServiceWorkerRegistration) {
  registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
    once: true,
  });
}

function afficherBandeauMaj(registration: ServiceWorkerRegistration) {
  if (document.getElementById('pwa-maj')) return;

  const barre = document.createElement('div');
  barre.id = 'pwa-maj';
  barre.setAttribute('role', 'status');
  barre.style.cssText = STYLE_BARRE;

  const texte = document.createElement('span');
  texte.textContent = t('lib.pwa.update');

  const recharger = document.createElement('button');
  recharger.type = 'button';
  recharger.textContent = t('lib.pwa.reload');
  recharger.style.cssText = [
    'padding:6px 14px',
    'border-radius:8px',
    'border:0',
    'cursor:pointer',
    'background:#FA6831',
    'color:#0b0f17',
    'font:inherit',
    'font-weight:600',
  ].join(';');
  recharger.addEventListener('click', () => activerNouvelleVersion(registration));

  const ignorer = document.createElement('button');
  ignorer.type = 'button';
  ignorer.textContent = '×';
  ignorer.setAttribute('aria-label', t('lib.pwa.dismiss'));
  ignorer.style.cssText = [
    'background:none',
    'border:0',
    'color:#6b7280',
    'font-size:18px',
    'line-height:1',
    'cursor:pointer',
    'padding:0 2px',
  ].join(';');
  ignorer.addEventListener('click', () => barre.remove());

  barre.append(texte, recharger, ignorer);
  document.body.appendChild(barre);
}

export function enregistrerServiceWorker() {
  if (__OFFLINE_BUILD__) return;
  if (getWebViewBridge()) return;
  if (!('serviceWorker' in navigator)) return;

  const { protocol, hostname } = window.location;
  const contexteSecurise =
    protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
  if (!contexteSecurise) return;

  void navigator.serviceWorker
    .register(SW_URL)
    .then((registration) => {
      // Une version attend deja d'etre activee (cas d'un onglet rouvert).
      if (registration.waiting) afficherBandeauMaj(registration);

      registration.addEventListener('updatefound', () => {
        const nouveau = registration.installing;
        if (!nouveau) return;
        nouveau.addEventListener('statechange', () => {
          // `controller` non nul = une ancienne version est en place : c'est une mise a jour.
          if (nouveau.state === 'installed' && navigator.serviceWorker.controller) {
            afficherBandeauMaj(registration);
          }
        });
      });

      window.setInterval(() => void registration.update(), VERIF_MAJ_MS);
    })
    .catch((erreur) => {
      console.warn('[pwa] service worker non enregistre', erreur);
    });
}
