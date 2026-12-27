(() => {
  'use strict';
  const button = document.getElementById('googleAuthButton');
  const status = document.getElementById('googleAccountStatus');
  if (!button || !status) return;
  const CLIENT_ID = (document.querySelector('meta[name="faithwords-google-client-id"]')?.content || '').trim();
  const PROGRESS_KEY = 'faithWordsProgressV3';
  const FILE_NAME = 'faithwords-progress.json';
  const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
  const OWNER_KEY = 'faithWordsCloudOwnerV43';
  const SESSION_KEY = 'faithWordsGoogleSessionV43';
  const LOGIN_KEY = 'faithWordsRememberedLoginV44';
  const META_KEY = 'faithWordsCloudMetaV43';
  const SIGNED_OUT_KEY = 'faithWordsExplicitSignOutV50';
  const SERVER = location.origin === 'https://faithcraft.agency' && location.pathname.startsWith('/sling/');
  const AUTH_ROOT = '/sling/auth/';
  let serverConfigured = false, firstPartyAvailable = false, serverSession = false, probing = false, flushPending = false;
  let resumeTimer = null;
  const PERSISTENT_KEY = 'faithWordsPersistentAccountV53';
  let ready = false, lastExitRevision = -1, lastExitAt = 0;
  const serverRequest = (operation, payload, keepalive = false) => fetch(AUTH_ROOT+operation, {
    method: payload === undefined ? 'GET' : 'POST', credentials:'same-origin', cache:'no-store',
    ...(payload === undefined ? {} : {headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive})
  });
  const SPECIAL_KEY = 'faithWordsSpecialBackupV32';
  const accountKey = id => 'faithWordsCloudLocalV43:' + id;
  const read = (storage, key, fallback = null) => {
    try { return JSON.parse(storage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const put = (storage, key, value) => {
    try { storage.setItem(key, JSON.stringify(value)); } catch {}
  };
  const remove = (storage, key) => { try { storage.removeItem(key); } catch {} };
  const now = () => Date.now();
  const clone = value => JSON.parse(JSON.stringify(value));
  const normal = () => !['daily', 'mini', 'challenge'].includes(window.FaithWordsSessionMode) &&
    !read(localStorage, SPECIAL_KEY)?.progress;
  const current = () => read(localStorage, SPECIAL_KEY)?.progress ||
    window.FaithWordsGame?.exportProgress?.() || read(localStorage, PROGRESS_KEY, {});
  const fingerprint = p => JSON.stringify(p || {});
  const score = p => (Number(p?.unlocked) || 1) * 100000 +
    Object.values(p?.completed || {}).filter(Boolean).length * 1000 +
    Object.values(p?.foundWords || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0);
  const initial = () => ({unlocked:1,lastLevel:0,hintPoints:0,completed:{},bonusWords:{},foundWords:{},hintedByLevel:{},hardRewards:{}});
  let meta = read(localStorage, META_KEY, {});
  let owner = read(localStorage, OWNER_KEY, '');
  // Remember the locally signed-in account, never a bearer token in localStorage.
  let remembered = read(localStorage, LOGIN_KEY, '') || '';
  let lastFingerprint = fingerprint(current());
  let editedAt = Number(meta.editedAt) || 0;
  let dirty = false;
  let revision = 0;
  let accessToken = '';
  let expiresAt = 0;
  let account = '';
  let fileId = '';
  let generation = 0;
  let controller = new AbortController();
  let connected = false;
  let needsReconnect = !!remembered;
  let busy = false;
  let applying = false;
  let timer = null;
  let expiryTimer = null;
  let retryDelay = 1500;
  let identityPromise;
  let initialSync = true;
  let pendingAccountSwitch = false;

  const renew = document.createElement('button');
  renew.type = 'button';
  renew.id = 'googleRenewButton';
  renew.className = 'google-auth-button';
  renew.textContent = 'Sign in again';
  renew.hidden = true;
  status.insertAdjacentElement('afterend', renew);
  function setStatus(message) {
    status.textContent = connected ? 'Google connected · ' + message : remembered ? 'Signed in on this device · ' + message : message;
  }
  function renderButton() {
    button.textContent = remembered || connected ? 'Sign out' : 'Sign in';
    button.classList.toggle('connected', !!remembered || connected);
    button.disabled = busy && !remembered && !connected;
    renew.textContent = 'Sign in again';
    renew.hidden = !remembered || connected || !needsReconnect || probing;
    renew.disabled = busy;
  }
  function persistLocal() {
    if (!normal() || pendingAccountSwitch) return;
    put(localStorage, META_KEY, {editedAt});
    if (owner) put(localStorage, accountKey(owner), {progress:current(),editedAt});
  }
  function observeProgress() {
    if (applying || !normal()) return;
    const p = current(), f = fingerprint(p);
    if (f === lastFingerprint) {
      if (connected && (dirty || initialSync)) queue(250);
      return;
    }
    lastFingerprint = f;
    editedAt = now();
    revision++;
    dirty = true;
    if (!pendingAccountSwitch) persistLocal();
    if (connected) {
      setStatus('Saving progress…');
      queue(120);
    }
  }
  function mergeMaps(a,b) {
    const out = {...(a || {})};
    for (const [k,v] of Object.entries(b || {})) if (v) out[k] = true;
    return out;
  }
  function mergeLists(a,b) {
    const out = {};
    for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
      out[k] = [...new Set([...(Array.isArray(a?.[k]) ? a[k] : []), ...(Array.isArray(b?.[k]) ? b[k] : [])])];
    }
    return out;
  }
function mergeSpecialBoards(a,b){
  const result={};
  for(const key of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){
    if(!/^(?:(?:daily|mini):\d{4}-\d{2}-\d{2}|challenge):\d{1,4}$/.test(key))continue;
    const left=a?.[key]||{},right=b?.[key]||{};
    const clearLeft=Math.max(0,Number(left.g)||0),clearRight=Math.max(0,Number(right.g)||0);
    const g=Math.max(clearLeft,clearRight),c=!!(left.c||right.c);
    const x=clearLeft===g?left:{},y=clearRight===g?right:{};
    const f=[...new Set([...(Array.isArray(x.f)?x.f:[]),...(Array.isArray(y.f)?y.f:[])])].filter(n=>Number.isInteger(n)&&n>=0&&n<100).sort((m,n)=>m-n);
    const h=[...new Set([...(Array.isArray(x.h)?x.h:[]),...(Array.isArray(y.h)?y.h:[])])].filter(k=>typeof k==='string'&&/^-?\d{1,4},-?\d{1,4}$/.test(k)).sort();
    const out={f,h,c};if(g)out.g=g;
    if(!c){
      const p=(Number(x.a?.t)||0)>=(Number(y.a?.t)||0)?x.a:y.a;
      if(p)out.a={t:Number(p.t)||0,h:Math.max(Number(x.a?.h)||0,Number(y.a?.h)||0),e:Math.max(Number(x.a?.e)||0,Number(y.a?.e)||0),c:Number(p.c)||0,best:Math.max(Number(x.a?.best)||0,Number(y.a?.best)||0),b:Math.max(Number(x.a?.b)||0,Number(y.a?.b)||0)};
    }
    result[key]=out;
  }
  return result;
}
  function mergeProgress(local, remote, preferLocal) {
    if (!remote) return clone(local || initial());
    if (!local) return clone(remote);
    const preferred = preferLocal ? local : remote;
    const result = {...initial(),...clone(preferred)};
    result.completed = mergeMaps(local.completed,remote.completed);
    result.hardRewards = mergeMaps(local.hardRewards,remote.hardRewards);
    result.bonusWords = mergeLists(local.bonusWords,remote.bonusWords);
    result.foundWords = mergeLists(local.foundWords,remote.foundWords);
    result.hintedByLevel = mergeLists(local.hintedByLevel,remote.hintedByLevel);
    // Each explicit clear starts a new board generation. Older devices must
    // not union pre-clear tiles into the new attempt; equal generations union.
    result.boardClearedAt={};
    const boardKeys=new Set([...Object.keys(local.boardClearedAt||{}),...Object.keys(remote.boardClearedAt||{}),...Object.keys(result.foundWords),...Object.keys(result.hintedByLevel)]);
    for(const k of boardKeys){
      const a=Number(local.boardClearedAt?.[k])||0,b=Number(remote.boardClearedAt?.[k])||0;
      if(Math.max(a,b)>0)result.boardClearedAt[k]=Math.max(a,b);
      if(a!==b){
        const newer=a>b?local:remote;
        result.foundWords[k]=Array.isArray(newer.foundWords?.[k])?[...newer.foundWords[k]]:[];
        result.hintedByLevel[k]=Array.isArray(newer.hintedByLevel?.[k])?[...newer.hintedByLevel[k]]:[];
      }
    }
    result.specialBoards=mergeSpecialBoards(local.specialBoards,remote.specialBoards);
    result.unlocked = Math.max(Number(local.unlocked)||1,Number(remote.unlocked)||1);
    result.hintPoints = Math.max(0,Math.min(200,Number(preferred.hintPoints)||0));
    if(window.FaithWordsRewardsCore)result.rewards=window.FaithWordsRewardsCore.merge(local.rewards,remote.rewards,preferLocal);
    return result;
  }
  function applyProgress(progress) {
    if (fingerprint(current()) === fingerprint(progress)) return;
    applying = true;
    try {
      if (window.FaithWordsGame?.importProgress) window.FaithWordsGame.importProgress(progress);
      else put(localStorage, PROGRESS_KEY, progress);
      lastFingerprint = fingerprint(current());
    } finally { applying = false; }
  }
  function rememberSession() {
    put(sessionStorage, SESSION_KEY, {token:accessToken,expiresAt,account});
  }
  function expire() {
    generation++;
    controller.abort();
    clearTimeout(timer); clearTimeout(expiryTimer);
    accessToken = ''; expiresAt = 0; fileId = '';
    connected = false; needsReconnect = true; busy = false;
    remove(sessionStorage, SESSION_KEY);
    setStatus('Progress saved locally · checking your session…');
    if (serverSession) {
      serverSession = false;
      if (SERVER) void resume();
    }
    renderButton();
  }
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    expiryTimer = setTimeout(expire,Math.max(0,expiresAt-now()-15000));
  }
  function loadGoogleIdentity() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (identityPromise) return identityPromise;
    identityPromise = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.id = 'googleIdentityScript';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true; script.defer = true;
      script.onload = resolve;
      script.onerror = () => {script.remove(); reject(new Error('Google sign-in could not load.'));};
      document.head.append(script);
    }).catch(e => {identityPromise = null; throw e;});
    return identityPromise;
  }
  async function api(url, options = {}, g = generation) {
    if (g !== generation || !accessToken) throw new Error('Session changed');
    const response = await fetch(url,{...options,cache:'no-store',headers:{...(options.headers||{}),Authorization:'Bearer '+accessToken},
      signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
    if (g !== generation) throw new Error('Session changed');
    if (response.status === 401) {expire(); throw new Error('Google permission expired');}
    if (!response.ok) throw new Error('Google request failed ('+response.status+')');
    return response;
  }
  async function identify(g) {
    const profile = await (await api('https://openidconnect.googleapis.com/v1/userinfo',{},g)).json();
    if (g !== generation || !profile.sub) throw new Error('Google account could not be verified');
    return String(profile.sub);
  }
  async function readRemote(g) {
    const params = new URLSearchParams({spaces:'appDataFolder',q:"name='"+FILE_NAME+"' and trashed=false",fields:'files(id,modifiedTime)',orderBy:'modifiedTime desc',pageSize:'1'});
    const data = await (await api('https://www.googleapis.com/drive/v3/files?'+params,{},g)).json();
    if (g !== generation) throw new Error('Session changed');
    fileId = data.files?.[0]?.id || '';
    if (!fileId) return null;
    return (await api('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(fileId)+'?alt=media',{},g)).json();
  }
  async function writeRemote(progress, g, modified) {
    const snapshot = {version:1,savedAt:now(),editedAt:modified||now(),progress};
    if (fileId) {
      await api('https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(fileId)+'?uploadType=media',
        {method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)},g);
    } else {
      const boundary = 'faithwords_'+Math.random().toString(36).slice(2);
      const body = ['--'+boundary,'Content-Type: application/json; charset=UTF-8','',JSON.stringify({name:FILE_NAME,parents:['appDataFolder']}),'--'+boundary,'Content-Type: application/json','',JSON.stringify(snapshot),'--'+boundary+'--',''].join('\r\n');
      const data = await (await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
        {method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},g)).json();
      if (g !== generation) throw new Error('Session changed');
      fileId = data.id || '';
    }
  }
  function queue(delay = 250) {
    clearTimeout(timer);
    if (!connected || !normal()) return;
    timer = setTimeout(sync,delay);
  }
  async function sync() {
    if (busy || !connected || !normal()) return;
    if (!serverSession && expiresAt <= now()+15000) {expire(); return;}
    const g = generation;
    busy = true;
    let failed = false;
    try {
      if (serverSession) {
        const switching = !!owner && owner !== account;
        const cached = switching ? read(localStorage,accountKey(account)) : null;
        const local = switching ? (cached?.progress || initial()) : current();
        const stamp = switching ? Number(cached?.editedAt)||0 : editedAt;
        const rev = revision;
        const response = await serverRequest('sync',{account,progress:local,editedAt:stamp});
        if (g !== generation) return;
        if (response.status===401) {expire();return;}
        if (!response.ok) throw new Error('Cloud sync unavailable');
        const result=await response.json();
        if (g!==generation || !normal()) return;
        if (result.account!==account || !result.progress) throw new Error('Account mismatch');
        const shouldRestore=initialSync || switching;
        owner=account;put(localStorage,OWNER_KEY,owner);pendingAccountSwitch=false;
        if (revision===rev || switching) {
          if(shouldRestore) applyProgress(result.progress);
          editedAt=Number(result.editedAt)||stamp||now();
          dirty=false;persistLocal();
          setStatus(shouldRestore?'Progress restored and saved':'Progress saved ✓');
        }
        initialSync=revision!==rev&&!switching&&shouldRestore;retryDelay=1500;return;
      }
      const remote = await readRemote(g);
      if (g !== generation || !normal()) return;
      if (pendingAccountSwitch) {
        const cached = read(localStorage,accountKey(account));
        const cloud = remote?.progress;
        const cachedAt = Number(cached?.editedAt)||0;
        const remoteAt = Number(remote?.editedAt||remote?.savedAt)||0;
        if (owner) persistLocal();
        const next = mergeProgress(cached?.progress || initial(),cloud,cachedAt>remoteAt);
        owner = account;
        put(localStorage,OWNER_KEY,owner);
        pendingAccountSwitch = false;
        editedAt = Math.max(cachedAt,remoteAt);
        applyProgress(next);
        dirty = true;
      } else if (!owner) {
        owner = account;
        put(localStorage,OWNER_KEY,owner);
      }
      const rev = revision;
      const local = current();
      const remoteAt = Number(remote?.editedAt||remote?.savedAt)||0;
      // On a legacy device with no timestamp, prefer the more advanced journey.
      const preferLocal = editedAt ? editedAt >= remoteAt : score(local) > score(remote?.progress);
      const merged = mergeProgress(local,remote?.progress,preferLocal);
      const modified = Math.max(editedAt,remoteAt) || now();
      const shouldRestore = initialSync;
      if (shouldRestore) applyProgress(merged);
      // Never reload an active board during routine autosaves; keep the union in Drive.
      if (!remote?.progress || fingerprint(merged) !== fingerprint(remote.progress)) {
        await writeRemote(merged,g,modified);
      }
      if (g !== generation) return;
      initialSync = false;
      retryDelay = 1500;
      if (revision === rev) {
        dirty = false;
        editedAt = modified;
        if (normal()) persistLocal();
        setStatus(shouldRestore && remote?.progress ? 'Progress restored and saved' : 'Progress saved ✓');
      }
    } catch (error) {
      if (g !== generation) return;
      failed = true;
      dirty = true;
      setStatus('Saved on this device · Google sync will retry');
      retryDelay = Math.min(retryDelay*2,60000);
    } finally {
      if (g === generation) {
        busy = false;
        renderButton();
        if (connected && (dirty || initialSync || flushPending)) {
          flushPending=false;queue(failed ? retryDelay : 120);
        }
      }
    }
  }
  async function connect(token, expiry, expectedAccount = '') {
    const g = ++generation;
    controller.abort(); controller = new AbortController();
    serverSession = false;
    accessToken = token; expiresAt = expiry; fileId = '';
    connected = false; busy = true; renderButton();
    try {
      account = await identify(g);
      if (g !== generation) return;
      if (expectedAccount && expectedAccount !== account) throw new Error('Google account changed');
      if (remembered && remembered !== account) throw new Error('Select your original Google account or sign out first.');
      remembered = account;
      remove(localStorage,SIGNED_OUT_KEY);
      put(localStorage, LOGIN_KEY, remembered);
      pendingAccountSwitch = !!owner && owner !== account;
      connected = true; needsReconnect = false; initialSync = true; dirty = true;
      if (SERVER && firstPartyAvailable) {
        try {
          const response=await serverRequest('exchange',{token:accessToken,account});
          if(g!==generation) {
            if(read(localStorage,SIGNED_OUT_KEY,false))serverRequest('logout',{},true).catch(()=>{});
            return;
          }
          if(!response.ok)throw Error('Persistent sign-in unavailable');
          const data=await response.json();
          if(g!==generation)return;
          if(data.account!==account)throw Error('Account mismatch');
          serverSession=true;
          put(localStorage,PERSISTENT_KEY,account);
          accessToken='';expiresAt=0;remove(sessionStorage,SESSION_KEY);
          clearTimeout(expiryTimer);
        }catch {
          // Preserve the existing Google save path while a temporary cloud error is retried.
          if(g!==generation)return;
          rememberSession();scheduleExpiry();
        }
      } else {rememberSession(); scheduleExpiry();}
      setStatus('Checking saved progress…');
      busy = false; renderButton(); queue(0);
    } catch (e) {
      if (g !== generation) return;
      if (expectedAccount && expiry>now()+15000 && remembered === expectedAccount) {
        // A temporary network failure should not discard a still-valid saved session.
        busy = false; needsReconnect = true; renderButton();
        setStatus('Saved on this device · reconnecting when online');
      } else {
        accessToken = ''; connected = false; busy = false; needsReconnect = true;
        remove(sessionStorage,SESSION_KEY);
        renderButton(); setStatus(e.message === 'Google account changed' || e.message.startsWith('Select your original') ? 'Select your original Google account to resume sync.' : 'Google sign-in unavailable. Progress is saved on this device.');
      }
    }
  }
  function signIn() {
    if (busy || probing) return;
    if (SERVER && serverConfigured && !firstPartyAvailable) {
      remove(localStorage,SIGNED_OUT_KEY);
      const hint=remembered?'?account='+encodeURIComponent(remembered):'';
      location.assign(AUTH_ROOT+'login'+hint);return;
    }
    if (!CLIENT_ID) {setStatus('Google sign-in needs OAuth setup'); return;}
    if (!window.google?.accounts?.oauth2) {
      setStatus('Loading Google sign-in…');
      loadGoogleIdentity().then(()=>setStatus(remembered?'Google is ready. Tap Sign in again.':'Google is ready. Tap Sign in.')).catch(()=>setStatus('Google could not load. Try again.'));
      return;
    }
    busy = true; renderButton();
    const g = ++generation;
    const failure = () => {
      if (g !== generation) return;
      busy = false; renderButton(); setStatus('Google connection not completed. Progress is saved on this device.');
    };
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id:CLIENT_ID,scope:SCOPE,prompt:remembered?'':'select_account',
        ...(remembered ? {login_hint:remembered} : {}),
        error_callback:failure,
        callback:response => {
          if (g !== generation) return;
          if (response.error || !response.access_token ||
              !window.google.accounts.oauth2.hasGrantedAllScopes(response,'https://www.googleapis.com/auth/drive.appdata','openid')) {failure(); return;}
          connect(response.access_token,now()+(Number(response.expires_in)||3600)*1000,remembered);
        }
      });
      client.requestAccessToken();
    } catch {failure();}
  }
  function signOut() {
    observeProgress(); persistLocal();
    // Flush first when possible; locally pending data survives offline or browser termination.
    flushOnExit();
    put(localStorage,SIGNED_OUT_KEY,true);
    if (SERVER) serverRequest('logout',{},true).catch(()=>{});
    serverSession=false;
    generation++; controller.abort();
    clearTimeout(timer); clearTimeout(expiryTimer);
    accessToken=''; expiresAt=0; fileId=''; account='';
    connected=false; needsReconnect=false; busy=false; pendingAccountSwitch=false;
    remembered='';
    remove(localStorage,LOGIN_KEY);
    remove(localStorage,PERSISTENT_KEY);
    clearTimeout(resumeTimer);
    remove(sessionStorage,SESSION_KEY);
    renderButton(); setStatus('Save progress across devices');
  }
  function resumeLegacy() {
    if(read(localStorage,SIGNED_OUT_KEY,false)) {renderButton();return;}
    const saved = read(sessionStorage,SESSION_KEY);
    if (saved?.token && saved.account && saved.expiresAt > now()+15000 && (!remembered || remembered===saved.account)) {
      remembered = saved.account;
      put(localStorage,LOGIN_KEY,remembered);
      connect(saved.token,saved.expiresAt,saved.account);
    } else {
      remove(sessionStorage,SESSION_KEY);
      needsReconnect = !!remembered; renderButton();
      if (needsReconnect) setStatus((firstPartyAvailable||serverConfigured)?'Sign in once to enable automatic cloud saves.':'Progress saved locally. Google sign-in is required.');
    }
  }
  async function resume() {
    if (probing || busy || !ready) return;
    clearTimeout(resumeTimer);
    if(connected&&serverSession)return;
    if (!SERVER) {resumeLegacy();return;}
    probing=true;renderButton();
    const g=generation;
    try {
      if(read(localStorage,SIGNED_OUT_KEY,false)) {
        await serverRequest('logout',{},true).catch(()=>{});
        // Probe availability even after explicit logout, but never recover the old login.
      }
      const response=await serverRequest('session');
      if(g!==generation)return;
      if(!response.ok)throw new Error('Cloud session unavailable');
      const data=await response.json();
      if(g!==generation)return;
      serverConfigured=!!data.configured;
      firstPartyAvailable=!!data.persistent;
      if(data.account && (serverConfigured||firstPartyAvailable) && !read(localStorage,SIGNED_OUT_KEY,false) &&
         (!remembered || remembered===data.account)) {
        generation++;controller.abort();controller=new AbortController();
        clearTimeout(expiryTimer);
        account=remembered=data.account;put(localStorage,LOGIN_KEY,remembered);
        put(localStorage,PERSISTENT_KEY,account);
        remove(sessionStorage,SESSION_KEY);
        accessToken='';expiresAt=0;fileId='';
        serverSession=connected=true;needsReconnect=false;initialSync=true;dirty=true;
        pendingAccountSwitch=!!owner&&owner!==account;
        setStatus('Checking saved progress…');queue(0);return;
      }
      if(!connected) {
        remove(localStorage,PERSISTENT_KEY);
        resumeLegacy();
      } else if(firstPartyAvailable&&accessToken&&expiresAt>now()+15000) {
        // Upgrade a valid browser-only Google session automatically.
        void connect(accessToken,expiresAt,account);
      }
    } catch {
      if(g===generation && !connected) {
        if(remembered && read(localStorage,PERSISTENT_KEY,'')===remembered) {
          needsReconnect=false;
          setStatus('Saved locally · cloud will reconnect automatically');
          resumeTimer=setTimeout(resume,15000);
        } else resumeLegacy();
      }
    } finally {probing=false;renderButton();}
  }
  function foreground() {
    if(!ready)return;
    observeProgress();
    if(connected) {
      // Pull changes from other devices only when entering/resuming, not after each word.
      if(!busy)initialSync=true;
      if(SERVER&&!serverSession&&!busy)void resume();
      queue(0);
    } else if(remembered || SERVER) void resume();
  }
  function flushOnExit() {
    if(!ready || !normal())return;
    observeProgress();persistLocal();
    if(!remembered || !connected || pendingAccountSwitch || !dirty)return;
    if(busy){flushPending=true;return;}
    if(lastExitRevision===revision && now()-lastExitAt<1500)return;
    lastExitRevision=revision;lastExitAt=now();
    if(serverSession){
      const payload={account,progress:current(),editedAt};
      const size=new TextEncoder().encode(JSON.stringify(payload)).length;
      if(size>60000){queue(0);return;}
      // A single request lets the server merge and save even as this page closes.
      serverRequest('sync',payload,true).then(response=>{
        if(response.status===401 && serverSession)expire();
        else if(!response.ok && connected)queue(1000);
      }).catch(()=>{if(connected)queue(1000);});
    }else{
      // Legacy access tokens can save immediately while the page is still active.
      clearTimeout(timer);void sync();
    }
  }
  button.addEventListener('click',()=>remembered||connected?signOut():signIn());
  renew.addEventListener('click',signIn);
  window.addEventListener('storage',event=>{
    if(event.key===LOGIN_KEY && event.newValue===null && remembered) signOut();
  });
  renderButton();
  window.addEventListener('faithwords-progress-changed',observeProgress);
  window.addEventListener('online',foreground);
  window.addEventListener('focus',foreground);
  window.addEventListener('pageshow',foreground);
  window.addEventListener('pagehide',flushOnExit);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')foreground();else flushOnExit();});
  loadGoogleIdentity().catch(()=>{});
  function boot(attempt=0) {
    if(!window.FaithWordsGame?.exportProgress && attempt<120){setTimeout(()=>boot(attempt+1),50);return;}
    // The direct-origin migration can finish after this script initially loads.
    owner = read(localStorage, OWNER_KEY, '');
    remembered = read(localStorage, LOGIN_KEY, '') || '';
    editedAt = Number(read(localStorage, META_KEY, {})?.editedAt) || 0;
    lastFingerprint=fingerprint(current());
    ready=true;resume();
  }
  boot();
})();
