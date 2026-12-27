(() => {
  'use strict';

  const levels = window.FaithWordsLevels;
  const config = window.FaithWordsConfig;
  if (!Array.isArray(levels) || !levels.length || !config) return;

  const PREF_KEY = 'faithWordsExperiencePrefsV32';
  const DAILY_STATS_KEY = 'faithWordsDailyStatsV32';
  const SAVED_VERSES_KEY = 'faithWordsSavedVersesV32';
  const SPECIAL_BACKUP_KEY = 'faithWordsSpecialBackupV32';
  const SPECIAL_SESSION_KEY = 'faithWordsSpecialSessionV32';

  const menu = document.getElementById('audioMenu');
  const menuButton = document.getElementById('menuButton');
  const levelsButton = document.getElementById('levelsButton');
  const hintButton = document.getElementById('hintButton');
  const nextButton = document.getElementById('nextButton');
  const completeOverlay = document.getElementById('completeOverlay');
  const completeCard = document.getElementById('completeCard');
  const message = document.getElementById('message');

  let specialMode = null;
  let completionHintUses = 0;

  function parseJSON(value, fallback) {
    try { return JSON.parse(value) ?? fallback; } catch { return fallback; }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function dateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function closeMenu() {
    menu?.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
  }

  function normalProgress() {
    const backup = parseJSON(localStorage.getItem(SPECIAL_BACKUP_KEY), null);
    if (backup?.progress) return clone(backup.progress);
    return window.FaithWordsGame?.exportProgress?.() || null;
  }

  function firstUnfinished(progress) {
    const completed = progress?.completed || {};
    const index = levels.findIndex((_, i) => !completed[i]);
    return index < 0 ? levels.length : index;
  }

  function flash(text) {
    const toast = document.getElementById('experienceToast') || (() => {
      const el = document.createElement('div');
      el.id = 'experienceToast';
      el.className = 'experience-toast';
      document.body.append(el);
      return el;
    })();
    toast.textContent = text;
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3200);
  }

  /* ---------- Preferences ---------- */

  const storedPrefs = parseJSON(localStorage.getItem(PREF_KEY), {});
  const experiencePrefs = {
    textSize: storedPrefs.textSize || 'normal',
    highContrast: !!storedPrefs.highContrast,
    reducedMotion: !!storedPrefs.reducedMotion,
    hapticsEnabled: storedPrefs.hapticsEnabled !== false,
    darkMode: !!storedPrefs.darkMode,
    leftHanded: !!storedPrefs.leftHanded
  };

  window.FaithWordsPrefs ||= {};
  Object.assign(window.FaithWordsPrefs, experiencePrefs);

  function savePrefs() {
    localStorage.setItem(PREF_KEY, JSON.stringify(experiencePrefs));
    Object.assign(window.FaithWordsPrefs, experiencePrefs);
  }

  function applyPrefs() {
    document.body.classList.toggle('text-large', experiencePrefs.textSize === 'large');
    document.body.classList.toggle('text-extra-large', experiencePrefs.textSize === 'extra');
    document.body.classList.toggle('high-contrast', experiencePrefs.highContrast);
    document.body.classList.toggle('reduced-motion', experiencePrefs.reducedMotion);
    document.body.classList.toggle('dark-ui', experiencePrefs.darkMode);
    document.body.classList.toggle('left-handed', experiencePrefs.leftHanded);
    Object.assign(window.FaithWordsPrefs, experiencePrefs);
  }

  applyPrefs();
  // One direct appearance control; retain existing saved comfort preferences.
  const themeToggle=document.getElementById('darkThemeToggle');
  if(themeToggle){
    themeToggle.checked=experiencePrefs.darkMode;
    themeToggle.addEventListener('change',()=>{
      experiencePrefs.darkMode=themeToggle.checked;
      savePrefs();applyPrefs();
      window.dispatchEvent(new CustomEvent('faithwords-theme-changed'));
    });
  }

  /* ---------- Reusable experience drawer ---------- */

  const drawer = document.createElement('section');
  drawer.id = 'experienceDrawer';
  drawer.className = 'experience-drawer';
  drawer.setAttribute('aria-label', 'FaithWords experience');
  drawer.innerHTML = `
    <div class="experience-drawer-header">
      <div><small id="experienceDrawerKicker">FaithWords</small><h2 id="experienceDrawerTitle">FaithWords</h2></div>
      <button id="experienceDrawerClose" class="experience-drawer-close" type="button" aria-label="Close">×</button>
    </div>
    <div id="experienceDrawerBody" class="experience-drawer-body"></div>`;
  document.body.append(drawer);

  const drawerTitle = drawer.querySelector('#experienceDrawerTitle');
  const drawerKicker = drawer.querySelector('#experienceDrawerKicker');
  const drawerBody = drawer.querySelector('#experienceDrawerBody');
  drawer.querySelector('#experienceDrawerClose')?.addEventListener('click', () => drawer.classList.remove('open'));

  function openDrawer(title, kicker, render) {
    closeMenu();
    drawerTitle.textContent = title;
    drawerKicker.textContent = kicker || 'FaithWords';
    drawerBody.replaceChildren();
    render(drawerBody);
    drawer.classList.add('open');
  }

  function openNormalLevel(index) {
    const game = window.FaithWordsGame;
    if (!game?.openLevel || !Number.isInteger(index)||index<0||index>=levels.length)return;
    if(specialMode)finishSpecialMode({silent:true});
    game.openLevel(index);
    drawer.classList.remove('open');
  }

  function renderJourneys(host) {
    const progress = normalProgress();
    config.journeys.forEach(journey => {
      const card = document.createElement('section');
      card.className = 'journey-card';
      const heading = document.createElement('h3');
      heading.textContent = journey.title;
      const copy = document.createElement('p');
      copy.textContent = journey.subtitle;
      const levelWrap = document.createElement('div');
      levelWrap.className = 'journey-levels';

      journey.levels.forEach(levelNumber => {
        const index = levelNumber - 1;
        const level = levels[index];
        if (!level) return;
        const completed = !!progress?.completed?.[index];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `journey-level${completed?' completed':' unfinished'}${config.isHardLevel(levelNumber) ? ' hard' : ''}`;
        button.innerHTML = `<strong>${levelNumber}</strong><span>${level.theme}</span>`;
        button.setAttribute('aria-label', `Level ${levelNumber}, ${level.theme}, ${completed?'completed':'unfinished, playable'}`);
        button.addEventListener('click', () => openNormalLevel(index));
        levelWrap.append(button);
      });

      card.append(heading, copy, levelWrap);
      host.append(card);
    });
  }

  function renderJournal(host) {
    const progress = normalProgress();
    const bonusWords = progress?.bonusWords || {};
    const entries = Object.entries(bonusWords)
      .map(([index, words]) => ({ index: Number(index), words: Array.isArray(words) ? words : [] }))
      .filter(entry => entry.words.length)
      .sort((a,b) => a.index - b.index);

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'journal-empty';
      empty.textContent = 'Extra words you discover will collect here as your FaithWords Word Journal.';
      host.append(empty);
      return;
    }

    entries.forEach(entry => {
      const section = document.createElement('section');
      section.className = 'journal-level';
      const title = document.createElement('h3');
      title.textContent = `Level ${entry.index + 1} • ${levels[entry.index]?.theme || 'FaithWords'}`;
      const wrap = document.createElement('div');
      wrap.className = 'word-chip-wrap';
      [...new Set(entry.words)].sort().forEach(word => {
        const chip = document.createElement('span');
        chip.className = 'word-chip';
        chip.textContent = word;
        wrap.append(chip);
      });
      section.append(title, wrap);
      host.append(section);
    });
  }

  function readSavedVerses() {
    return parseJSON(localStorage.getItem(SAVED_VERSES_KEY), []);
  }

  function writeSavedVerses(items) {
    localStorage.setItem(SAVED_VERSES_KEY, JSON.stringify(items));
  }

  function verseKey(levelNumber, level) {
    return `${levelNumber}:${level?.verse || ''}`;
  }

  function isVerseSaved(levelNumber, level) {
    const key = verseKey(levelNumber, level);
    return readSavedVerses().some(item => item.key === key);
  }

  function toggleSavedVerse(levelNumber, level) {
    const key = verseKey(levelNumber, level);
    const items = readSavedVerses();
    const index = items.findIndex(item => item.key === key);
    if (index >= 0) {
      items.splice(index, 1);
      writeSavedVerses(items);
      return false;
    }
    items.unshift({
      key,
      levelNumber,
      theme: level.theme,
      verse: level.verse,
      verseText: window.FaithWordsKJV?.[level.verse] || '',
      reading: level.reading,
      savedAt: new Date().toISOString()
    });
    writeSavedVerses(items.slice(0, 100));
    return true;
  }

  function renderSavedVerses(host) {
    const items = readSavedVerses();
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'saved-empty';
      empty.textContent = 'Save a verse after completing a puzzle and it will appear here.';
      host.append(empty);
      return;
    }

    items.forEach(item => {
      const card = document.createElement('article');
      card.className = 'saved-verse-card';
      const title=document.createElement('strong');title.textContent=item.verse+' (KJV)';
      const verse=document.createElement('p');verse.textContent=window.FaithWordsKJV?.[item.verse]||'';
      verse.style.whiteSpace='pre-line';card.append(title,verse);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${item.verse}`);
      remove.textContent = '×';
      remove.addEventListener('click', () => {
        writeSavedVerses(readSavedVerses().filter(saved => saved.key !== item.key));
        renderSavedVersesView();
      });
      card.append(remove);
      host.append(card);
    });
  }

  function renderSavedVersesView() {
    openDrawer('Saved Verses', 'Carry Scripture with you', renderSavedVerses);
  }



  /* ---------- Daily play and private challenge sessions ---------- */

  const modeBadge = document.createElement('div');
  modeBadge.id = 'specialModeBadge';
  modeBadge.className = 'special-mode-badge';
  modeBadge.innerHTML = '<span id="specialModeLabel">Daily</span><button type="button" aria-label="Return to journey">×</button>';
  document.body.append(modeBadge);
  modeBadge.querySelector('button')?.addEventListener('click', () => finishSpecialMode());

  function applySpecialModeUI() {
    document.body.classList.toggle('special-mode', !!specialMode);
    document.body.classList.toggle('daily-mode', specialMode?.type === 'daily');
    document.body.classList.toggle('mini-mode', specialMode?.type === 'mini');
    document.body.classList.toggle('challenge-mode', specialMode?.type === 'challenge');
    const label = modeBadge.querySelector('#specialModeLabel');
    if (label) {
      label.textContent = specialMode?.type === 'daily'
        ? 'Daily FaithWords'
        : specialMode?.type === 'mini'
          ? 'Daily Mini'
          : specialMode?.type === 'challenge'
            ? 'Friend Challenge'
            : '';
    }
  }

  function mergeBonusWords(base = {}, current = {}) {
    const merged = clone(base || {});
    Object.entries(current || {}).forEach(([index, words]) => {
      merged[index] = [...new Set([...(merged[index] || []), ...(Array.isArray(words) ? words : [])])];
    });
    return merged;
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

  function specialBoardKey(mode){
    return mode.type==='challenge'?'challenge:'+mode.index:mode.type+':'+mode.date+':'+mode.index;
  }
  // Persist an isolated board into the normal save backup after every game save.
  // Never replace normal foundWords, hints, completion or unlocks with daily data.
  function captureSpecial(backup,current,mode){
    if(!backup?.progress||!current||!mode||!Number.isInteger(mode.index)||current.lastLevel!==mode.index)return backup;
    const i=mode.index, restored=backup.progress;
    const f=Array.isArray(current.foundWords?.[i])?current.foundWords[i]:[];
    const h=Array.isArray(current.hintedByLevel?.[i])?current.hintedByLevel[i]:[];
    const c=!!current.completed?.[i];
    const row={f,h,c};
    if(Number(current.boardClearedAt?.[i])>0)row.g=Number(current.boardClearedAt[i]);
    if(!c&&current.rewards?.attempts?.[i])row.a=clone(current.rewards.attempts[i]);
    const key=specialBoardKey(mode);
    restored.specialBoards=mergeSpecialBoards(restored.specialBoards,{[key]:row});
    restored.hintPoints=Math.max(0,Math.min(config.maxHintPoints,Number(current.hintPoints)||0));
    restored.bonusWords=mergeBonusWords(restored.bonusWords,current.bonusWords);
    if(window.FaithWordsRewardsCore){
      const attempts=restored.rewards?.attempts||{};
      restored.rewards=window.FaithWordsRewardsCore.merge(restored.rewards,current.rewards,true);
      restored.rewards.attempts=attempts;
    }
    backup.mode=clone(mode);
    return backup;
  }
  function saveActiveSpecial(){
    if(!specialMode)return;
    const backup=parseJSON(localStorage.getItem(SPECIAL_BACKUP_KEY),null);
    const current=window.FaithWordsGame?.exportProgress?.();
    if(backup?.progress&&current?.lastLevel===specialMode.index){
      captureSpecial(backup,current,specialMode);
      localStorage.setItem(SPECIAL_BACKUP_KEY,JSON.stringify(backup));
    }
  }
  window.addEventListener('faithwords-progress-changed',saveActiveSpecial);
  window.addEventListener('pagehide',saveActiveSpecial);

  function startSpecialMode(type, index) {
    const game = window.FaithWordsGame;
    if (!game?.exportProgress || !game?.importProgress || !['daily','mini','challenge'].includes(type) || !Number.isInteger(index) || index<0 || index>=levels.length) return false;

    if(specialMode?.type===type&&specialMode.index===index&&(type==='challenge'||specialMode.date===dateKey())){
      closeMenu();drawer.classList.remove('open');return true;
    }
    if (specialMode) finishSpecialMode({ silent: true });

    const progress = game.exportProgress();
    const backup = { progress: clone(progress), startedAt: new Date().toISOString() };
    specialMode = { type, index, date: dateKey(), normalLevel: progress.lastLevel || 0 };
    backup.mode=clone(specialMode);
    localStorage.setItem(SPECIAL_BACKUP_KEY, JSON.stringify(backup));
    sessionStorage.setItem(SPECIAL_SESSION_KEY, JSON.stringify(specialMode));
    window.FaithWordsSessionMode = type;

    const temporary = clone(progress);
    temporary.lastLevel = index;
    temporary.unlocked = Math.max(Number(temporary.unlocked) || 1, index + 1);
    temporary.foundWords ||= {};
    temporary.hintedByLevel ||= {};
    delete temporary.foundWords[index];
    delete temporary.hintedByLevel[index];
    // Daily/mini/challenge puzzles use an isolated new board, not the saved journey board.
    if(temporary.completed)delete temporary.completed[index];
    if(temporary.boardClearedAt)delete temporary.boardClearedAt[index];
    if(temporary.rewards?.attempts)delete temporary.rewards.attempts[index];
    // Restore only this date/mode's board, not the same numbered journey level.
    const record=progress.specialBoards?.[specialBoardKey(specialMode)];
    if(record){
      temporary.foundWords[index]=clone(record.f||[]);
      temporary.hintedByLevel[index]=clone(record.h||[]);
      if(record.c){temporary.completed ||= {};temporary.completed[index]=true;}
      if(record.g){temporary.boardClearedAt ||= {};temporary.boardClearedAt[index]=record.g;}
      if(record.a&&temporary.rewards){temporary.rewards.attempts ||= {};temporary.rewards.attempts[index]=clone(record.a);}
    }else if(['daily','mini'].includes(type)&&readDailyStats()[type]?.[specialMode.date]?.levelNumber===index+1){
      // Older versions tracked completion but discarded the actual board.
      temporary.completed ||= {};temporary.completed[index]=true;
    }
    if(!game.importProgress(temporary)){
      specialMode=null;window.FaithWordsSessionMode='normal';
      sessionStorage.removeItem(SPECIAL_SESSION_KEY);localStorage.removeItem(SPECIAL_BACKUP_KEY);
      game.importProgress(progress);return false;
    }
    completionHintUses = 0;
    applySpecialModeUI();
    closeMenu();
    drawer.classList.remove('open');
    window.dispatchEvent(new CustomEvent('faithwords-mode-changed'));
    return true;
  }

  window.FaithWordsDaily = Object.freeze({
    play(type){
      if(type==='daily')return startSpecialMode('daily',config.dailyIndex(dateKey(),levels.length));
      if(type==='mini')return startSpecialMode('mini',config.dailyMiniIndex(dateKey(),levels.length));
      return false;
    }
  });

  function finishSpecialMode({ silent = false } = {}) {
    const game = window.FaithWordsGame;
    const backup = parseJSON(localStorage.getItem(SPECIAL_BACKUP_KEY), null);
    if (!backup?.progress || !game?.importProgress) {
      specialMode = null;
      sessionStorage.removeItem(SPECIAL_SESSION_KEY);
      localStorage.removeItem(SPECIAL_BACKUP_KEY);
      window.FaithWordsSessionMode = 'normal';
      applySpecialModeUI();
      return;
    }

    const current = game.exportProgress?.() || {};
    captureSpecial(backup,current,specialMode||backup.mode);
    const restored = clone(backup.progress);

    specialMode = null;
    sessionStorage.removeItem(SPECIAL_SESSION_KEY);
    localStorage.removeItem(SPECIAL_BACKUP_KEY);
    window.FaithWordsSessionMode = 'normal';
    applySpecialModeUI();
    game.importProgress(restored);
    window.dispatchEvent(new CustomEvent('faithwords-mode-changed'));
    updateDailyMenuStat();
    if (!silent) flash('Back to your FaithWords journey');
  }

  window.FaithWordsReturnToJourney = () => finishSpecialMode({ silent: true });

  function recoverSpecialMode() {
    const session = parseJSON(sessionStorage.getItem(SPECIAL_SESSION_KEY), null);
    const backup = parseJSON(localStorage.getItem(SPECIAL_BACKUP_KEY), null);
    if(!backup?.progress||!window.FaithWordsGame?.importProgress)return;
    const game=window.FaithWordsGame,interrupted=game.exportProgress();
    let mode=session||backup.mode;
    // Recover old active saves when their date and index identify one unique daily mode.
    if(!mode&&backup.startedAt){
      const started=new Date(backup.startedAt),date=dateKey(started),index=interrupted.lastLevel;
      const candidates=['daily','mini'].filter(t=>(t==='daily'?config.dailyIndex(date,levels.length):config.dailyMiniIndex(date,levels.length))===index);
      if(candidates.length===1)mode={type:candidates[0],index,date,normalLevel:backup.progress.lastLevel||0};
    }
    if(mode&&['daily','mini','challenge'].includes(mode.type)&&interrupted.lastLevel===mode.index){
      captureSpecial(backup,interrupted,mode);
      if(session){
        specialMode=mode;window.FaithWordsSessionMode=mode.type;
        localStorage.setItem(SPECIAL_BACKUP_KEY,JSON.stringify(backup));
        applySpecialModeUI();return;
      }
    }
    // A fresh tab resumes the main journey, retaining the interrupted special board.
    specialMode=null;window.FaithWordsSessionMode='normal';
    localStorage.removeItem(SPECIAL_BACKUP_KEY);
    sessionStorage.removeItem(SPECIAL_SESSION_KEY);
    game.importProgress(backup.progress);
    applySpecialModeUI();
    window.dispatchEvent(new CustomEvent('faithwords-mode-changed'));
  }

  function readDailyStats() {
    return parseJSON(localStorage.getItem(DAILY_STATS_KEY), { daily: {}, mini: {} });
  }

  function recordDailyCompletion(type, levelNumber, hintsUsed) {
    if (!['daily','mini'].includes(type)) return;
    const stats = readDailyStats();
    stats.daily ||= {};
    stats.mini ||= {};
    stats[type][specialMode?.date||dateKey()] = { levelNumber, hintsUsed, completedAt: new Date().toISOString() };
    localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(stats));
    updateDailyMenuStat();
  }

  function daysPlayedThisMonth() {
    const stats = readDailyStats();
    const prefix = dateKey().slice(0,7);
    return new Set([
      ...Object.keys(stats.daily || {}),
      ...Object.keys(stats.mini || {})
    ].filter(key => key.startsWith(prefix))).size;
  }

  /* ---------- Hint choices ---------- */

  const hintChooser = document.createElement('div');
  hintChooser.id = 'hintChooser';
  hintChooser.className = 'hint-chooser';
  hintChooser.innerHTML = `
    <div class="hint-chooser-head"><strong>Choose a hint</strong><span>Use Hint Points</span></div>
    <div class="hint-options">
      <button class="hint-option" type="button" data-hint="nudge"><b>Starting Tile</b><small>Reveal where a word begins</small><em>${config.hints.nudge} points</em></button>
      <button class="hint-option default" type="button" data-hint="letter"><b>Letter</b><small>Reveal one hidden letter</small><em>${config.hints.letter} points</em></button>
      <button class="hint-option" type="button" data-hint="word"><b>Whole Word</b><small>Reveal one unsolved word</small><em>${config.hints.word} points</em></button>
    </div>`;
  document.body.append(hintChooser);

  function closeHintChooser() {
    hintChooser.classList.remove('open');
  }

  function installHintChoices() {
    if (!hintButton || !window.FaithWordsGame?.useLetterHint) return;
    hintButton.setAttribute('aria-label', 'Open hint choices');
    hintButton.addEventListener('click', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      hintChooser.classList.toggle('open');
    }, true);

    hintChooser.querySelectorAll('[data-hint]').forEach(button => {
      button.addEventListener('click', event => {
        event.stopPropagation();
        const type = button.dataset.hint;
        const game = window.FaithWordsGame;
        if (type === 'nudge') game.useNudgeHint?.();
        if (type === 'letter') game.useLetterHint?.();
        if (type === 'word') game.useWordHint?.();
        closeHintChooser();
      });
    });

    document.addEventListener('click', event => {
      if (!hintChooser.contains(event.target) && event.target !== hintButton) closeHintChooser();
    });
  }

  window.addEventListener('faithwords-hint-used', () => {
    completionHintUses += 1;
  });

  /* ---------- Verse Reveal, save, share, and friend challenges ---------- */

  function ensureCompletionExtras() {
    if (!completeCard) return null;
    completeCard.querySelector('#carryPrompt')?.remove();
    let stats = completeCard.querySelector('#completionStats');
    if (!stats) {
      stats = document.createElement('div');
      stats.id = 'completionStats';
      stats.className = 'completion-stats';
      completeCard.querySelector('.scripture-panel')?.insertAdjacentElement('afterend', stats);
    }

    let actions = completeCard.querySelector('#completionActions');
    if (!actions) {
      actions = document.createElement('div');
      actions.id = 'completionActions';
      actions.className = 'completion-actions';
      actions.innerHTML = `
        <button id="saveVerseButton" type="button">Save Verse</button>
        <button id="shareResultButton" type="button">Share</button>
        <button id="challengeShareButton" class="challenge-share" type="button">Challenge a Friend</button>`;
      const content=completeCard.querySelector('#completeContent');
      if(content)content.append(actions);
      else nextButton?.insertAdjacentElement('beforebegin', actions);
    }
    return { stats, actions };
  }

  function challengeUrl(levelNumber) {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('challenge', String(levelNumber));
    return url.toString();
  }

  async function sharePayload({ title, text, url }) {
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return true;
      }
      const full = `${text}${url ? `\n${url}` : ''}`;
      await navigator.clipboard?.writeText(full);
      flash('Copied to share');
      return true;
    } catch (error) {
      if (error?.name !== 'AbortError') flash('Sharing is not available here');
      return false;
    }
  }

  function handleCompletion(detail = {}) {
    const game = window.FaithWordsGame;
    const levelIndex = Math.max(0, Math.min(levels.length - 1, (detail.levelNumber || game?.getCurrentLevelIndex?.() + 1 || 1) - 1));
    const levelNumber = levelIndex + 1;
    const level = levels[levelIndex];
    const extras = ensureCompletionExtras();
    if (!extras || !level) return;
    completeCard.classList.toggle('fw-no-stats',!!detail.incomplete);
    if(detail.incomplete){
      extras.stats.replaceChildren();
      const note=document.createElement('span');note.className='fw-review-note';note.textContent='No stats yet — complete this level to earn your results.';
      extras.stats.append(note);return;
    }

    if(!detail.review){document.body.classList.add('level-reveal-glow');setTimeout(()=>document.body.classList.remove('level-reveal-glow'),1520);}
    const progress=game?.exportProgress?.()||{};
    const bonusCount=detail.attemptBonusWords??(progress.bonusWords?.[levelIndex]||[]).length;
    const hintsUsed=Number(detail.hintsUsed??completionHintUses)||0;
    const statParts=[];
    const stars=Math.max(0,Math.min(3,Number(detail.legacy?detail.bestStars:detail.stars)||0));
    if(stars)statParts.push('<span class="fw-review-stars" aria-label="'+stars+' out of 3 stars">'+ '★'.repeat(stars)+'☆'.repeat(3-stars)+'</span>');
    if(detail.legacy){
      statParts.push('<span class="fw-review-note">Earlier completion · detailed results were not saved</span>');
      statParts.push('<span>'+Number(detail.bonusWordsFound||0)+' lifetime extra words</span>');
      if(stars)statParts.push('<span>Best rating: '+stars+'/3</span>');
    }else{
      statParts.push('<span>'+bonusCount+' extra words</span>','<span>'+hintsUsed+' hints used</span>','<span>Best combo '+(Number(detail.longestCombo)||0)+'</span>','<span>+'+(Number(detail.xpEarned)||0)+' XP</span>','<span>'+(Number(detail.invalidGuesses)||0)+' invalid guesses</span>');
      if(detail.bestStars>stars)statParts.push('<span>Personal best: '+Number(detail.bestStars)+' stars</span>');
      if(detail.hardBonus>0)statParts.push('<span class="hard-reward">HARD +'+Number(detail.hardBonus)+' Hint Points</span>');
      if(detail.sectionDone)statParts.push('<span class="hard-reward">Journey milestone'+(detail.sectionBonus?' • +'+Number(detail.sectionBonus)+' Hint Points':'')+'</span>');
    }
    extras.stats.innerHTML=statParts.join('');
    // Exact KJV passages, bundled locally for instant offline reading.
    document.getElementById('verseText').textContent=window.FaithWordsKJV?.[level.verse]||'';


    const saveButton = extras.actions.querySelector('#saveVerseButton');
    const shareButton = extras.actions.querySelector('#shareResultButton');
    const challengeButton = extras.actions.querySelector('#challengeShareButton');

    const saved = isVerseSaved(levelNumber, level);
    saveButton.classList.toggle('saved', saved);
    saveButton.textContent = saved ? 'Verse Saved' : 'Save Verse';
    saveButton.onclick = () => {
      const nowSaved = toggleSavedVerse(levelNumber, level);
      saveButton.classList.toggle('saved', nowSaved);
      saveButton.textContent = nowSaved ? 'Verse Saved' : 'Save Verse';
      flash(nowSaved ? 'Verse saved' : 'Verse removed');
    };

    shareButton.onclick = () => sharePayload({
      title: `FaithWords Level ${levelNumber}`,
      text: `FaithWords • Level ${levelNumber} ✓\n${level.verse} (KJV)\n${detail.legacy?'Completed level':`${bonusCount} extra words • ${hintsUsed} hints`}`,
      url: new URL('.', location.href).toString()
    });

    challengeButton.onclick = () => sharePayload({
      title: 'FaithWords Friend Challenge',
      text: detail.legacy?`I finished FaithWords Level ${levelNumber}. Can you solve it?`:`I finished FaithWords Level ${levelNumber}. Can you solve it with fewer than ${hintsUsed || 1} hint${hintsUsed === 1 ? '' : 's'}?`,
      url: challengeUrl(levelNumber)
    });

    if (specialMode) {
      const completeLabel = document.getElementById('completeLevelLabel');
      if (completeLabel) {
        const prefix = specialMode.type === 'daily' ? 'DAILY' : specialMode.type === 'mini' ? 'DAILY MINI' : 'CHALLENGE';
        completeLabel.textContent = `${prefix} • LEVEL ${levelNumber}`;
      }
      nextButton.textContent = 'RETURN TO JOURNEY';
      if(!detail.review)recordDailyCompletion(specialMode.type, levelNumber, hintsUsed);
    }

    completionHintUses = 0;
  }

  window.addEventListener('faithwords-level-completed', event => handleCompletion(event.detail || {}));
  window.addEventListener('faithwords-level-reviewed', event => handleCompletion(event.detail || {}));

  nextButton?.addEventListener('click', event => {
    if (!specialMode) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    finishSpecialMode();
  }, true);

  /* ---------- Menu ---------- */

  let dailyMenuStat = null;

  function updateDailyMenuStat() {
    if (!dailyMenuStat) return;
    const stats = readDailyStats();
    const today = dateKey();
    const dailyDone = !!stats.daily?.[today];
    const miniDone = !!stats.mini?.[today];
    const played = daysPlayedThisMonth();
    dailyMenuStat.textContent = `${played} day${played === 1 ? '' : 's'} played this month • Daily ${dailyDone ? '✓' : 'open'} • Mini ${miniDone ? '✓' : 'open'}`;
  }

  function installMenuFeatures() {
    if (!menu || !levelsButton || menu.querySelector('#dailyMenuAction')) return;

    const grid = document.createElement('div');
    grid.className = 'experience-menu-grid';
    grid.innerHTML = `
      <p class="fw-menu-section-title">Play today</p>
      <button id="dailyMenuAction" class="experience-menu-action" type="button"><strong>Daily FaithWords</strong><span>Today’s puzzle</span></button>
      <button id="miniMenuAction" class="experience-menu-action" type="button"><strong>Daily Mini</strong><span>Quick puzzle</span></button>
      <p class="fw-menu-section-title">Explore &amp; collect</p>
      <button id="journeysMenuAction" class="experience-menu-action wide" type="button"><strong>Scripture Journeys</strong><span>Explore themes ›</span></button>
      <button id="journalMenuAction" class="experience-menu-action" type="button"><strong>Word Journal</strong><span>Extra words</span></button>
      <button id="savedMenuAction" class="experience-menu-action" type="button"><strong>Saved Verses</strong><span>Keep Scripture</span></button>`;

    dailyMenuStat = document.createElement('p');
    dailyMenuStat.className = 'daily-menu-stat';

    levelsButton.insertAdjacentElement('afterend', grid);
    grid.insertAdjacentElement('afterend', dailyMenuStat);

    grid.querySelector('#dailyMenuAction')?.addEventListener('click', () => window.FaithWordsDaily.play('daily'));
    grid.querySelector('#miniMenuAction')?.addEventListener('click', () => window.FaithWordsDaily.play('mini'));
    grid.querySelector('#journeysMenuAction')?.addEventListener('click', () => openDrawer('Scripture Journeys', 'Explore FaithWords by theme', renderJourneys));
    grid.querySelector('#journalMenuAction')?.addEventListener('click', () => openDrawer('Word Journal', 'Extra words you discovered', renderJournal));
    grid.querySelector('#savedMenuAction')?.addEventListener('click', renderSavedVersesView);
    updateDailyMenuStat();
  }

  /* ---------- Incoming friend challenge ---------- */

  const challengeParam = Number(new URLSearchParams(location.search).get('challenge'));
  function openIncomingChallenge() {
    if (!Number.isInteger(challengeParam) || challengeParam < 1 || challengeParam > levels.length) return;
    startSpecialMode('challenge', challengeParam - 1);
    const url = new URL(location.href);
    url.searchParams.delete('challenge');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  /* ---------- Boot when the async game runtime is ready ---------- */

  function bootWhenReady(attempt = 0) {
    if (!window.FaithWordsGame?.exportProgress) {
      if (attempt < 120) setTimeout(() => bootWhenReady(attempt + 1), 50);
      return;
    }
    recoverSpecialMode();
    installHintChoices();
    installMenuFeatures();
    ensureCompletionExtras();
    openIncomingChallenge();

    // Fallback in case an older cached runtime displays completion before the
    // custom completion event is available.
    if (completeOverlay) {
      new MutationObserver(() => {
        if (completeOverlay.classList.contains('visible')) {
          const detail = window.FaithWordsLastCompletion || {};
          if(!detail.review)handleCompletion(detail);
        }
      }).observe(completeOverlay, { attributes: true, attributeFilter: ['class'] });
    }
  }

  bootWhenReady();
})();
