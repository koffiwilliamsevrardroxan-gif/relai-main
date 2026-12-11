/* Enregistrement PWA et invitation a installer apres la premiere action utile. */
(function () {
  'use strict';

  // Les pages fonctionnelles sont dans un iframe : signale les actions a la page parente.
  if (window.top !== window.self) {
    function notifyParent() { window.parent.postMessage('relai-user-action', location.origin); }
    document.addEventListener('click', function (event) {
      if (event.target.closest('button,a,[role="button"],input[type="submit"]') && !event.target.closest('[data-install-card]')) notifyParent();
    });
    document.addEventListener('submit', notifyParent);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && event.target.matches('input,textarea')) notifyParent();
    });
    return;
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function (registration) {
        function checkForUpdates() {
          if (navigator.onLine && document.visibilityState === 'visible') registration.update().catch(function () {});
        }
        checkForUpdates();
        window.setInterval(checkForUpdates, 120000);
        window.addEventListener('focus', checkForUpdates);
        document.addEventListener('visibilitychange', checkForUpdates);
      }).catch(function (error) {
        console.warn('Service worker non enregistre :', error);
      });
    });
  }

  var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function el(tag, css, text) {
    var node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (text) node.textContent = text;
    return node;
  }
  function dismissed() {
    try { return sessionStorage.getItem('relai-install-dismissed') === '1'; } catch (_) { return false; }
  }
  function dismissForSession() {
    try { sessionStorage.setItem('relai-install-dismissed', '1'); } catch (_) {}
  }

  // Bandeau hors ligne.
  var offlineBar = null;
  function updateOnline() {
    if (!navigator.onLine) {
      if (offlineBar) return;
      offlineBar = el('div', 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#c92c3b;color:#fff;font:600 13px/1.35 system-ui,sans-serif;text-align:center;padding:calc(8px + env(safe-area-inset-top)) 12px 8px', 'Hors ligne : certaines fonctions nécessitent une connexion internet.');
      offlineBar.setAttribute('role', 'status');
      document.body.appendChild(offlineBar);
    } else if (offlineBar) {
      offlineBar.remove(); offlineBar = null;
    }
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  document.addEventListener('DOMContentLoaded', updateOnline);
  if (standalone) return;

  var deferredPrompt = null;
  var hasActed = false;
  var promptAttempted = false;
  var installCard = null;
  var userAgent = navigator.userAgent;
  var isIOS = /iPad|iPhone|iPod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isSafari = /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS/.test(userAgent);

  function showCard(message, actionLabel, action, force) {
    if (force && installCard) { installCard.remove(); installCard = null; }
    if (installCard || (!force && dismissed())) return;
    // Sur mobile, la carte s'affiche au-dessus de la barre de navigation du bas.
    var bottomOffset = window.matchMedia('(max-width: 760px)').matches ? 84 : 12;
    installCard = el('div', 'position:fixed;left:12px;right:12px;bottom:calc(' + bottomOffset + 'px + env(safe-area-inset-bottom));z-index:99998;max-width:420px;margin:0 auto;background:#075b3d;color:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 8px 28px rgba(0,0,0,.28);font:500 14px/1.4 system-ui,sans-serif;display:flex;gap:12px;align-items:center');
    installCard.dataset.installCard = '1';
    installCard.setAttribute('role', 'dialog');
    installCard.setAttribute('aria-label', 'Installer Relais Santé');
    installCard.appendChild(el('div', 'flex:1', message));
    if (actionLabel && action) {
      var installButton = el('button', 'background:#fff;color:#075b3d;border:0;border-radius:10px;padding:10px 14px;font:700 14px system-ui,sans-serif;cursor:pointer', actionLabel);
      installButton.addEventListener('click', function () { action(installCard); });
      installCard.appendChild(installButton);
    }
    var closeButton = el('button', 'background:transparent;color:#fff;border:0;font-size:22px;line-height:1;cursor:pointer;padding:4px 6px', '×');
    closeButton.setAttribute('aria-label', 'Fermer');
    closeButton.addEventListener('click', function () { installCard.remove(); installCard = null; dismissForSession(); });
    installCard.appendChild(closeButton);
    document.body.appendChild(installCard);
  }
  function promptInstall(card) {
    if (!deferredPrompt || promptAttempted) return;
    var promptEvent = deferredPrompt;
    deferredPrompt = null;
    promptAttempted = true;
    if (card) { card.remove(); installCard = null; }
    try {
      promptEvent.prompt();
      promptEvent.userChoice.then(function () { deferredPrompt = null; }).catch(function () { deferredPrompt = null; });
    } catch (_) {
      deferredPrompt = promptEvent;
      promptAttempted = false;
      showCard('Touchez « Installer » pour confirmer l’installation de Relais Santé.', 'Installer', promptInstall);
    }
  }
  function handleUserAction() {
    if (promptAttempted || dismissed()) return;
    hasActed = true;
    if (deferredPrompt) { promptInstall(); return; }
    if (isIOS && isSafari) showCard('Pour installer : touchez Partager, puis « Sur l’écran d’accueil ».');
  }
  document.addEventListener('click', function (event) {
    if (event.target.closest('[data-install-card]')) return;
    if (event.target.closest('button,a,[role="button"],input[type="submit"]')) handleUserAction();
  });
  document.addEventListener('submit', handleUserAction);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && event.target.matches('input,textarea')) handleUserAction();
  });
  // Demande explicite depuis le bouton « Installer l'application » (page Profil).
  function requestInstall() {
    if (deferredPrompt) { promptAttempted = false; promptInstall(); return; }
    if (isIOS) { showCard('Pour installer : touchez Partager, puis « Sur l’écran d’accueil ».', null, null, true); return; }
    showCard('Pour installer : ouvrez le menu du navigateur (⋮), puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».', null, null, true);
  }
  window.relaiRequestInstall = requestInstall;
  window.addEventListener('message', function (event) {
    if (event.origin !== location.origin) return;
    if (event.data === 'relai-user-action') handleUserAction();
    if (event.data === 'relai-install-request') requestInstall();
  });
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    if (hasActed) showCard('Installez Relais Santé sur votre appareil pour la retrouver plus facilement.', 'Installer', promptInstall);
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    promptAttempted = true;
    if (installCard) installCard.remove();
    installCard = null;
  });
})();
