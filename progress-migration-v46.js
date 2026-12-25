(() => {
  'use strict';
  const oldOrigin = 'https://britbrae08.github.io';
  const flag = 'faithWordsDirectMigrationV46';
  const progressKey = 'faithWordsProgressV3';
  window.FaithWordsMigrationReady = Promise.resolve();
  if (location.origin !== 'https://faithcraft.agency' || !location.pathname.startsWith('/sling/')) return;
  try {
    if (localStorage.getItem(flag) || localStorage.getItem(progressKey)) return;
  } catch { return; }
  window.FaithWordsMigrationReady = new Promise(resolve => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Transfer existing game progress';
    frame.setAttribute('aria-hidden','true');
    frame.src = oldOrigin + '/sling/progress-transfer-v46.html';
    let finished = false;
    const finish = success => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
      frame.remove();
      if (success) { try { localStorage.setItem(flag,'1'); } catch {} }
      resolve();
    };
    function receive(event) {
      if (event.origin !== oldOrigin || event.source !== frame.contentWindow || event.data?.type !== 'faithwords-legacy-progress-v46') return;
      try {
        if (!localStorage.getItem(progressKey)) {
          const p = event.data.progress;
          if (p && typeof p === 'object' && !Array.isArray(p) &&
              Number.isInteger(p.unlocked) && p.unlocked >= 1 && p.unlocked <= 10000) {
            localStorage.setItem(progressKey, JSON.stringify(p));
            const owner = event.data.owner;
            if (typeof owner === 'string' && /^\d{1,40}$/.test(owner)) {
              localStorage.setItem('faithWordsCloudOwnerV43', JSON.stringify(owner));
              if (event.data.remembered === owner) localStorage.setItem('faithWordsRememberedLoginV44', JSON.stringify(owner));
              const editedAt = Number(event.data.editedAt) || 0;
              localStorage.setItem('faithWordsCloudMetaV43', JSON.stringify({editedAt}));
              localStorage.setItem('faithWordsCloudLocalV43:'+owner, JSON.stringify({progress:p,editedAt}));
            }
          }
        }
        finish(true);
      } catch { finish(false); }
    }
    window.addEventListener('message', receive);
    const timeout = setTimeout(() => finish(false), 2200);
    document.body.appendChild(frame);
  });
})();
