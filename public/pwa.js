/* PWA Relai Santé : enregistrement du service worker, bouton « Installer », bannière hors ligne. */
(function () {
  'use strict';

  // 1) Service worker (fonctionne en HTTPS ou sur localhost)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function (e) {
        console.warn('Service worker non enregistré :', e);
      });
    });
  }

  // Dans un <iframe> (pages centres.html, services.html… qui affichent index.html), on n'affiche aucune interface.
  if (window.top !== window.self) return;

  var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }
  function stored(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) {}
  }

  // 2) Bannière « hors ligne »
  var offlineBar = null;
  function updateOnline() {
    if (!navigator.onLine) {
      if (offlineBar) return;
      offlineBar = el('div',
        'position:fixed;top:0;left:0;right:0;z-index:99999;background:#c92c3b;color:#fff;font:600 13px/1.35 system-ui,sans-serif;' +
        'text-align:center;padding:calc(8px + env(safe-area-inset-top)) 12px 8px',
        'Hors ligne — l’assistant IA local reste disponible si Ollama et le serveur Relai Santé sont lancés. Les alertes SMS et la connexion nécessitent internet.');
      offlineBar.setAttribute('role', 'status');
      document.body.appendChild(offlineBar);
    } else if (offlineBar) {
      offlineBar.remove(); offlineBar = null;
    }
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  document.addEventListener('DOMContentLoaded', updateOnline);

  // 3) Invitation à installer (page d'accueil uniquement, jamais si déjà installée)
  var isHome = location.pathname === '/' || location.pathname === '/index.html';
  if (!isHome || standalone || stored('relai-install-dismissed') === '1') return;

  function showCard(message, actionLabel, onAction) {
    var card = el('div',
      'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99998;max-width:420px;margin:0 auto;' +
      'background:#075b3d;color:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 8px 28px rgba(0,0,0,.28);' +
      'font:500 14px/1.4 system-ui,sans-serif;display:flex;gap:12px;align-items:center');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Installer Relai Santé');
    var txt = el('div', 'flex:1', message);
    card.appendChild(txt);
    if (actionLabel) {
      var go = el('button', 'background:#fff;color:#075b3d;border:0;border-radius:10px;padding:10px 14px;font:700 14px system-ui,sans-serif;cursor:pointer', actionLabel);
      go.addEventListener('click', function () { onAction(card); });
      card.appendChild(go);
    }
    var close = el('button', 'background:transparent;color:#fff;border:0;font-size:22px;line-height:1;cursor:pointer;padding:4px 6px', '×');
    close.setAttribute('aria-label', 'Fermer');
    close.addEventListener('click', function () { card.remove(); stored('relai-install-dismissed', '1'); });
    card.appendChild(close);
    document.body.appendChild(card);
  }

  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {   // Android / Chrome / Edge
    e.preventDefault();
    deferred = e;
    showCard('Installez Relai Santé sur votre téléphone pour l’ouvrir en un geste.', 'Installer', function (card) {
      card.remove();
      deferred.prompt();
      deferred.userChoice.finally(function () { deferred = null; });
    });
  });
  window.addEventListener('appinstalled', function () { deferred = null; });

  var ua = navigator.userAgent;
  var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  if (iOS && safari) {                                             // iPhone : pas de bouton automatique, on explique
    document.addEventListener('DOMContentLoaded', function () {
      showCard('Pour installer : touchez Partager, puis « Sur l’écran d’accueil ».');
    });
  }
})();
