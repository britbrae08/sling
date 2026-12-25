(() => {
  'use strict';
  const button = document.getElementById('installGameButton');
  const dialog = document.getElementById('installGameDialog');
  const nativeButton = document.getElementById('installNativeButton');
  const steps = document.getElementById('installSteps');
  const status = document.getElementById('installGameStatus');
  const openLink = document.getElementById('installOpenGame');
  const close = document.getElementById('installCloseButton');
  if (!button || !dialog || !nativeButton || !steps || !status || !openLink || !close) return;
  const framed = window.self !== window.top;
  const standalone = window.matchMedia('(display-mode: standalone)');
  const isInstalled = () => standalone.matches || navigator.standalone === true;
  const apple = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);
  const gameURL = new URL('./', location.href);
  gameURL.searchParams.set('install', '1');
  openLink.href = gameURL.href;
  let pendingPrompt = null;
  let installed = isInstalled();

  const deviceSteps = apple
    ? ['Open the game in Safari.', 'Tap Share (or Page Menu, then Share).', 'Choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.']
    : android
      ? ['Open the game in Chrome, not an in-app browser.', 'Tap Chrome’s three-dot menu (⋮).', 'Choose Install app, Install and create shortcut, or Add to Home screen.', 'Tap Install (or Add) to confirm.']
      : ['Open the game in Chrome or Edge.', 'Use the install icon in the address bar, or open the browser menu and find Install this page as an app.', 'On Mac Safari, choose File → Add to Dock.'];
  function refresh() {
    button.textContent = installed ? '✓ Game installed' : '↓ Install Game';
    button.disabled = installed;
    status.textContent = installed ? 'Installed! Open FaithWords from your device.' : '';
    nativeButton.hidden = installed || framed || !pendingPrompt;
    openLink.hidden = installed || !framed;
    steps.replaceChildren();
    if (!installed) {
      for (const text of (framed ? ['First, open the game in its own browser tab using the button below.', ...deviceSteps.slice(1)] : deviceSteps)) {
        const item = document.createElement('li');
        item.textContent = text;
        steps.appendChild(item);
      }
    }
  }
  function showHelp() {
    refresh();
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }
  function hideHelp() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
  async function install() {
    if (installed || isInstalled()) { installed = true; refresh(); return; }
    if (framed || !pendingPrompt) { showHelp(); return; }
    const prompt = pendingPrompt;
    pendingPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === 'accepted') { installed = true; refresh(); hideHelp(); }
      else showHelp();
    } catch { showHelp(); }
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    if (!framed) pendingPrompt = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    pendingPrompt = null;
    installed = true;
    refresh();
    hideHelp();
  });
  standalone.addEventListener?.('change', () => {
    if (isInstalled()) { installed = true; refresh(); }
  });
  button.addEventListener('click', install);
  nativeButton.addEventListener('click', install);
  close.addEventListener('click', hideHelp);
  refresh();
  const currentURL = new URL(location.href);
  if (!framed && currentURL.searchParams.get('install') === '1') {
    currentURL.searchParams.delete('install');
    history.replaceState(history.state, '', currentURL.href);
    if (!installed) showHelp();
  }
})();
