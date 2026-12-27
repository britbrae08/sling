(() => {
  'use strict';

  async function boot() {
    await window.FaithWordsMigrationReady;
    const response = await fetch('./game-v3.js?build=faithwords-v52', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Unable to load FaithWords (${response.status})`);
    let source = (await response.text()).replace(/\r\n/g, '\n');

    source = source.replace(
      "const DICTIONARY_API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';",
      "const DICTIONARY_API = 'https://freedictionaryapi.com/api/v1/entries/en/';"
    );
    source = source.replace('  const levels = [','  const levels = window.FaithWordsLevels || [');
    source = source.replace(
      '  const BONUS_WORD_POINTS = 1;',
      `  const BONUS_WORD_POINTS = 1;
  const MAX_HINT_POINTS = window.FaithWordsConfig?.maxHintPoints || 200;
  const HINT_NUDGE_COST = window.FaithWordsConfig?.hints?.nudge || 5;
  const HINT_WORD_COST = window.FaithWordsConfig?.hints?.word || 15;`
    );

    source = source.replace('  const HINT_COST = 5;', '  const HINT_COST = window.FaithWordsConfig?.hints?.letter || 3;');

    // Every curated board word and approved bonus word validates instantly.
    source = source.replace(
      '  const localDictionary = new Set([',
      `  const localDictionary = new Set([
    ...(window.FaithWordsLevels || []).flatMap(level => level.words || []),
    ...(window.FaithWordsLexicon?.accepted || []),`
    );
    source = source.replace(
      '    if (localDictionary.has(word)) return true;',
      `    if (window.FaithWordsLexicon?.excluded?.includes(word)) return false;
    if (localDictionary.has(word)) return true;`
    );

    source = source.replace(
      "      const valid = response.ok;\n      dictionaryCache.set(word, valid);\n      return valid;",
      "      let valid = false;\n      if (response.ok) {\n        const data = await response.json();\n        valid = !!data && Array.isArray(data.entries) && data.entries.length > 0;\n      }\n      dictionaryCache.set(word, valid);\n      return valid;"
    );
    source = source.replace(
      "        let nextRow = Math.max(...rows) + 2;\n        while (!canPlace(item.word, nextRow, 0, 'h')) nextRow += 2;\n        place(item, nextRow, 0, 'h');",
      "        const nextRow = Math.max(...rows) + 2;\n        place(item, nextRow, 0, 'h');"
    );

    // Preserve safe migration fields and resumable mid-level state.
    source = source.replace(
      `        bonusWords: raw.bonusWords || old.bonusWords || {}
      };
    } catch {
      return { unlocked: 1, lastLevel: 0, hintPoints: 0, completed: {}, bonusWords: {} };`,
      `        bonusWords: raw.bonusWords || old.bonusWords || {},
        foundWords: raw.foundWords || {},
        hintedByLevel: raw.hintedByLevel || {},
        hardRewards: raw.hardRewards || {}
      };
    } catch {
      return { unlocked: 1, lastLevel: 0, hintPoints: 0, completed: {}, bonusWords: {}, foundWords: {}, hintedByLevel: {}, hardRewards: {} };`
    );
    source = source.replace(
      '  let save = loadSave();',
      '  let save = loadSave();\n  save.hintPoints = Math.min(MAX_HINT_POINTS, Math.max(0, Number(save.hintPoints) || 0));'
    );
    source = source.replace(
      '  let validating = false;',
      '  let validating = false;\n  let hintUseCount = 0;'
    );

    source = source.replace(
      `  function persist() {
    save.lastLevel = levelIndex;
    localStorage.setItem(saveKey, JSON.stringify(save));
  }`,
      `  function persist() {
    save.lastLevel = levelIndex;
    save.hintPoints = Math.min(MAX_HINT_POINTS, Math.max(0, Number(save.hintPoints) || 0));
    save.foundWords ||= {};
    save.hintedByLevel ||= {};
    if (!save.completed[levelIndex] && found.size) save.foundWords[levelIndex] = [...found];
    else delete save.foundWords[levelIndex];
    if (!save.completed[levelIndex] && hintedCells.size) save.hintedByLevel[levelIndex] = [...hintedCells];
    else delete save.hintedByLevel[levelIndex];
    localStorage.setItem(saveKey, JSON.stringify(save));
    window.dispatchEvent(new CustomEvent('faithwords-progress-changed'));
  }`
    );

    source = source.replace(
      "  function loadLevel(index) {",
      `  function randomizeWheelOrder(sourceLetters, previousOrder = '') {
    const base = [...sourceLetters];
    if (base.length < 2) return base;
    const canonical = currentLevel().letters;
    const previous = Array.isArray(previousOrder) ? previousOrder.join('') : previousOrder;
    for (let attempt = 0; attempt < 30; attempt++) {
      const mixed = [...base];
      for (let i = mixed.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
      }
      const key = mixed.join('');
      if (key !== canonical && key !== previous) return mixed;
    }
    const fallback = [...base];
    fallback.push(fallback.shift());
    return fallback;
  }

  function loadLevel(index) {`
    );
    source = source.replace(
      `    found = new Set();
    hintedCells = new Set();`,
      `    found = save.completed[levelIndex] ? new Set() : new Set(save.foundWords?.[levelIndex] || []);
    hintedCells = save.completed[levelIndex] ? new Set() : new Set(save.hintedByLevel?.[levelIndex] || []);
    hintUseCount = 0;`
    );
    source = source.replace("    wheelOrder = currentLevel().letters.split('');","    wheelOrder = randomizeWheelOrder(currentLevel().letters.split(''));");

    source = source.replace(
      `    ui.levelLabel.textContent = \`LEVEL \${levelIndex + 1}\`;
    ui.themeLabel.textContent = currentLevel().theme;
    const wheelSize = expectedWheelSize(levelIndex + 1);
    ui.themePrompt.textContent = levelIndex < 4
      ? \`\${wheelSize} letters • only 3-letter words\`
      : \`\${wheelSize} letters • find every word\`;`,
      `    const levelNumber = levelIndex + 1;
    const hardLevel = window.FaithWordsConfig?.isHardLevel?.(levelNumber) ?? (levelNumber >= 20 && levelNumber % 5 === 0);
    const worldNumber = Math.min(5, Math.floor((levelNumber - 1) / 10) + 1);
    document.body.classList.remove('world-1','world-2','world-3','world-4','world-5');
    document.body.classList.add(\`world-\${worldNumber}\`);
    document.querySelector('.game-card')?.classList.toggle('hard-level', hardLevel);
    ui.levelLabel.textContent = \`LEVEL \${levelNumber}\`;
    const hardBadge = document.getElementById('hardBadge');
    if (hardBadge) hardBadge.hidden = !hardLevel;
    ui.themeLabel.textContent = '';
    const wheelSize = currentLevel().letters.length;
    ui.themePrompt.textContent = hardLevel
      ? \`\${wheelSize} letters • tougher board\`
      : levelIndex < 4
        ? \`\${wheelSize} letters • only 3-letter words\`
        : \`\${wheelSize} letters • find every word\`;`
    );

    // Keep normalized placements so richer hints can reveal a useful starting tile.
    source = source.replace(
      `    return { cells: normalized, rows: maxR + 1, cols: maxC + 1 };`,
      `    const normalizedPlacements = new Map();
    for (const [wordIndex, wordCoords] of placements.entries()) {
      normalizedPlacements.set(wordIndex, wordCoords.map(coord => {
        const [r,c] = coord.split(',').map(Number);
        return \`\${r-minR},\${c-minC}\`;
      }));
    }
    return { cells: normalized, rows: maxR + 1, cols: maxC + 1, placements: normalizedPlacements };`
    );

    source = source.replace(
      "    ui.wordReadout.textContent = word || 'Swipe through letters';",
      "    ui.wordReadout.textContent = word || '';"
    );
    source = source.replace(
      `  function setIdleReadout() {
    ui.wordReadout.textContent = 'Swipe through letters';
    ui.wordReadout.classList.add('idle');`,
      `  function setIdleReadout() {
    ui.wordReadout.textContent = '';
    ui.wordReadout.classList.add('idle');`
    );

    source = source.replace(
      `  function addSelected(index) {
    if (selected.includes(index)) return;
    selected.push(index);
    updateSelectionVisuals();
    tone(350 + selected.length * 38, .035, .025);
  }`,
      `  function addSelected(index) {
    const previousIndex = selected.length > 1 ? selected[selected.length - 2] : null;
    if (selected.includes(index)) {
      if (index === previousIndex) {
        selected.pop();
        updateSelectionVisuals();
        tone(Math.max(280, 350 + selected.length * 30), .028, .018);
        vibrate(3);
      }
      return;
    }
    selected.push(index);
    updateSelectionVisuals();
    tone(350 + selected.length * 38, .035, .025);
    vibrate(5);
  }`
    );

    source = source.replace(
      `      save.hintPoints += BONUS_WORD_POINTS;
      ui.bonusCount.textContent = save.hintPoints;
      flashMessage(\`\${word}  +\${BONUS_WORD_POINTS} HINT POINT\`, false, 1500);
      animateBonusPoint();`,
      `      const previousHintPoints = save.hintPoints;
      save.hintPoints = Math.min(MAX_HINT_POINTS, save.hintPoints + BONUS_WORD_POINTS);
      const earnedHintPoints = save.hintPoints - previousHintPoints;
      ui.bonusCount.textContent = save.hintPoints;
      if (earnedHintPoints > 0) {
        flashMessage(\`\${word}  +\${earnedHintPoints} HINT POINT\`, false, 1500);
        animateBonusPoint();
      } else {
        flashMessage(word, false, 1500);
      }`
    );

    // Three calm hint choices: nudge, letter, or whole word.
    source = source.replace(
      `  function useHint() {
    if (save.hintPoints < HINT_COST) {
      flashMessage(\`Need \${HINT_COST} hint points\`, true);
      return;
    }

    const candidates = [...gridData.cells.entries()].filter(([k, cell]) => {
      const revealed = [...cell.words].some(wordIndex => found.has(wordIndex)) || hintedCells.has(k);
      return !revealed;
    });
    if (!candidates.length) return;

    const [k] = candidates[Math.floor(Math.random() * candidates.length)];
    hintedCells.add(k);
    save.hintPoints -= HINT_COST;
    ui.bonusCount.textContent = save.hintPoints;
    renderCrossword();
    flashMessage(\`Hint used • -\${HINT_COST} points\`, false);
    tone(610, .09, .035, 800);
    persist();
  }`,
      `  function spendHint(cost, type) {
    if (save.hintPoints < cost) {
      flashMessage(\`Need \${cost} hint points\`, true);
      return false;
    }
    save.hintPoints -= cost;
    ui.bonusCount.textContent = save.hintPoints;
    hintUseCount += 1;
    window.dispatchEvent(new CustomEvent('faithwords-hint-used', { detail: { type, cost, levelNumber: levelIndex + 1 } }));
    return true;
  }

  function useHint() {
    const candidates = [...gridData.cells.entries()].filter(([k, cell]) => {
      const revealed = [...cell.words].some(wordIndex => found.has(wordIndex)) || hintedCells.has(k);
      return !revealed;
    });
    if (!candidates.length || !spendHint(HINT_COST, 'letter')) return false;

    const [k] = candidates[Math.floor(Math.random() * candidates.length)];
    hintedCells.add(k);
    renderCrossword();
    flashMessage(\`Letter hint • -\${HINT_COST}\`, false);
    tone(610, .09, .035, 800);
    vibrate(10);
    persist();
    return true;
  }

  function useNudgeHint() {
    const unsolved = currentLevel().words.map((_, index) => index).filter(index => !found.has(index));
    if (!unsolved.length) return false;
    const wordIndex = unsolved[Math.floor(Math.random() * unsolved.length)];
    const coords = gridData.placements?.get(wordIndex) || [];
    const k = coords.find(coord => !hintedCells.has(coord));
    if (!k) return useHint();
    if (!spendHint(HINT_NUDGE_COST, 'nudge')) return false;

    hintedCells.add(k);
    renderCrossword();
    flashMessage(\`Starting tile • -\${HINT_NUDGE_COST}\`, false);
    tone(560, .08, .03, 720);
    vibrate(8);
    persist();
    return true;
  }

  function useWordHint() {
    const unsolved = currentLevel().words.map((_, index) => index).filter(index => !found.has(index));
    if (!unsolved.length || !spendHint(HINT_WORD_COST, 'word')) return false;
    const wordIndex = unsolved[Math.floor(Math.random() * unsolved.length)];
    found.add(wordIndex);
    renderCrossword(wordIndex);
    updateProgress();
    flashMessage(\`Word revealed • -\${HINT_WORD_COST}\`, false, 1300);
    tone(640, .1, .035, 840);
    vibrate(14);
    if (found.size === currentLevel().words.length) setTimeout(completeLevel, 720);
    persist();
    return true;
  }`
    );

    // Reward the first normal completion of each hard level without adding a new currency.
    source = source.replace(
      `  function completeLevel() {
    const level = currentLevel();
    save.completed[levelIndex] = true;`,
      `  function completeLevel() {
    const level = currentLevel();
    const levelNumber = levelIndex + 1;
    const wasCompleted = !!save.completed[levelIndex];
    const hardLevel = window.FaithWordsConfig?.isHardLevel?.(levelNumber) ?? (levelNumber >= 20 && levelNumber % 5 === 0);
    const specialMode = window.FaithWordsSessionMode || 'normal';
    const hardEligible = !['daily','mini','challenge'].includes(specialMode);
    let hardBonus = 0;
    save.hardRewards ||= {};
    if (!wasCompleted && hardLevel && hardEligible && !save.hardRewards[levelIndex]) {
      hardBonus = window.FaithWordsConfig?.hardCompletionBonus || 2;
      const before = save.hintPoints;
      save.hintPoints = Math.min(MAX_HINT_POINTS, save.hintPoints + hardBonus);
      hardBonus = save.hintPoints - before;
      save.hardRewards[levelIndex] = true;
      ui.bonusCount.textContent = save.hintPoints;
    }
    save.completed[levelIndex] = true;
    delete save.foundWords?.[levelIndex];
    delete save.hintedByLevel?.[levelIndex];
    window.FaithWordsLastCompletion = {
      levelNumber,
      hardLevel,
      hardBonus,
      hintsUsed: hintUseCount,
      bonusWordsFound: levelBonusSet().size,
      mode: specialMode
    };`
    );

    source = source.replace(
      "    ui.completeTitle.textContent = level.theme;",
      "    const completedLabel = document.getElementById('completeLevelLabel');\n    if (completedLabel) completedLabel.textContent = `LEVEL ${levelIndex + 1}`;\n    ui.completeTitle.textContent = '';"
    );
    source = source.replace(
      '    launchConfetti();',
      `    window.dispatchEvent(new CustomEvent('faithwords-level-completed', { detail: window.FaithWordsLastCompletion }));`
    );

    source = source.replace(
      `  function renderLevelGrid() {
    ui.levelGrid.replaceChildren();
    levels.forEach((level, index) => {
      const unlocked = index < save.unlocked;
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = !unlocked;
      button.className = \`level-button\${unlocked ? '' : ' locked'}\${index === levelIndex ? ' current' : ''}\`;
      button.innerHTML = \`<strong>\${unlocked ? index + 1 : '🔒'}</strong><span>\${unlocked ? level.theme : 'Locked'}</span><small>\${unlocked ? level.letters.length + ' letters' : ''}</small>\`;
      if (unlocked) button.addEventListener('click', () => loadLevel(index));
      ui.levelGrid.append(button);
    });
  }`,
      `  function renderLevelGrid() {
    ui.levelGrid.replaceChildren();
    for (let groupStart = 0; groupStart < levels.length; groupStart += 10) {
      const groupNumber = Math.floor(groupStart / 10) + 1;
      const groupEnd = Math.min(levels.length, groupStart + 10);
      const section = document.createElement('section');
      section.className = \`level-group level-group-\${groupNumber}\`;
      const heading = document.createElement('h3');
      heading.textContent = \`Levels \${groupStart + 1}–\${groupEnd}\`;
      const grid = document.createElement('div');
      grid.className = 'level-group-grid';

      for (let index = groupStart; index < groupEnd; index++) {
        const level = levels[index];
        const unlocked = index < save.unlocked;
        const button = document.createElement('button');
        button.type = 'button';
        button.disabled = !unlocked;
        button.className = \`level-button\${unlocked ? '' : ' locked'}\${index === levelIndex ? ' current' : ''}\`;
        button.setAttribute('aria-label', unlocked ? \`Level \${index + 1}, \${level.theme}\` : \`Level \${index + 1}, locked\`);
        button.innerHTML = unlocked
          ? \`<strong>\${index + 1}</strong><span>\${level.theme}</span>\`
          : \`<strong>🔒</strong><span>Level \${index + 1}</span>\`;
        if (unlocked) button.addEventListener('click', () => loadLevel(index));
        grid.append(button);
      }

      section.append(heading, grid);
      ui.levelGrid.append(section);
    }
  }`
    );

    source = source.replace(
      `  function shuffleLetters() {
    for (let i = wheelOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wheelOrder[i], wheelOrder[j]] = [wheelOrder[j], wheelOrder[i]];
    }
    selected = [];
    ui.wheel.classList.remove('shuffle-spin');
    void ui.wheel.offsetWidth;
    ui.wheel.classList.add('shuffle-spin');
    renderWheel();
    setIdleReadout();
    tone(300, .04, .02, 420);
  }`,
      `  function shuffleLetters() {
    const previousOrder = wheelOrder.join('');
    wheelOrder = randomizeWheelOrder(wheelOrder, previousOrder);
    selected = [];
    renderWheel();
    setIdleReadout();
    tone(300, .04, .02, 420);
    vibrate(7);
  }`
    );

    // A cancelled gesture should never accidentally submit a partial word.
    source = source.replace(
      "  ui.wheel.addEventListener('pointercancel', endSelection, { passive: false });",
      `  ui.wheel.addEventListener('pointercancel', event => {
    if (!selecting) return;
    selecting = false;
    lastSwipeEvent = null;
    selected = [];
    updateSelectionVisuals();
    event?.preventDefault?.();
  }, { passive: false });`
    );

    source = source.replace(
      "  function vibrate(pattern) {\n    if ('vibrate' in navigator) navigator.vibrate(pattern);\n  }",
      "  function vibrate(pattern) {\n    if (window.FaithWordsPrefs && window.FaithWordsPrefs.hapticsEnabled === false) return;\n    if ('vibrate' in navigator) navigator.vibrate(pattern);\n  }"
    );
    source = source.replace(
      "  function tone(startFreq, duration=.06, volume=.03, endFreq=null) {\n    if (!soundEnabled) return;",
      "  function tone(startFreq, duration=.06, volume=.03, endFreq=null) {\n    if (window.FaithWordsPrefs && window.FaithWordsPrefs.sfxEnabled === false) return;\n    if (!soundEnabled) return;"
    );
    source = source.replace("      osc.type = 'sine';","      osc.type = startFreq >= 500 ? 'triangle' : 'sine';");

    source = source.replace("      tone(520, .08, .045, 760);", "      // reward chime handled by word-feedback-v10.js");
    source = source.replace("      tone(260, .05, .02);", "      // duplicate-word sound handled by word-feedback-v10.js");
    source = source.replace("      tone(280, .05, .02);", "      // duplicate bonus-word sound handled by word-feedback-v10.js");
    source = source.replace("      tone(660, .1, .045, 960);", "      // bonus-word reward chime handled by word-feedback-v10.js");
    source = source.replace("    tone(160, .06, .02);", "    // invalid-word sound handled by word-feedback-v10.js");

    source = source.replace(
      "  loadLevel(levelIndex);\n})();",
      `  window.FaithWordsGame = {
    exportProgress() {
      return JSON.parse(JSON.stringify(save));
    },
    importProgress(progress) {
      if (!progress || typeof progress !== 'object') return false;
      localStorage.setItem(saveKey, JSON.stringify(progress));
      save = loadSave();
      save.hintPoints = Math.min(MAX_HINT_POINTS, Math.max(0, Number(save.hintPoints) || 0));
      levelIndex = Math.min(save.lastLevel || 0, levels.length - 1);
      loadLevel(levelIndex);
      return true;
    },
    getCurrentLevelIndex() { return levelIndex; },
    getCurrentState() {
      return {
        levelIndex,
        found: [...found],
        hintedCells: [...hintedCells],
        hintsUsed: hintUseCount,
        bonusWords: [...levelBonusSet()],
        wordCount: currentLevel().words.length
      };
    },
    useNudgeHint() { return useNudgeHint(); },
    useLetterHint() { return useHint(); },
    useWordHint() { return useWordHint(); },
    openLevel(index) {
      loadLevel(index);
      return true;
    }
  };

  window.FaithWordsSessionMode ||= 'normal';
  loadLevel(levelIndex);
})();`
    );

    // Completion is recorded immediately, but the verse is opened only on demand.
    function completionReplace(from, to) {
      if (!source.includes(from)) throw new Error('Completion patch anchor missing: ' + from);
      source = source.replace(from, to);
    }

    completionReplace(
      '  let validating = false;',
      '  let validating = false;\n  let completionPending = false;\n  let completionTimer = null;'
    );
    completionReplace(
      '    levelIndex = Math.max(0, Math.min(index, levels.length - 1));',
      '    clearTimeout(completionTimer);\n    completionTimer = null;\n    completionPending = false;\n    completionNext.hidden = true;\n    levelIndex = Math.max(0, Math.min(index, levels.length - 1));'
    );
    // Cancel the delayed completion when the player leaves a level.
    const completionTrigger = 'setTimeout(completeLevel, 720)';
    if (source.split(completionTrigger).length !== 3) throw new Error('Unexpected completion trigger count');
    source = source.split(completionTrigger).join('scheduleCompletion()');

    completionReplace(
      '  function completeLevel() {',
      `  function scheduleCompletion() {
    if (completionPending || completionTimer !== null) return;
    const completedIndex = levelIndex;
    completionTimer = setTimeout(() => {
      completionTimer = null;
      if (levelIndex === completedIndex && found.size === currentLevel().words.length) completeLevel();
    }, 720);
  }

  function openCompletionVerse() {
    if (!completionPending) return;
    ui.rewardAmount.textContent = save.hintPoints;
    completionNext.hidden = true;
    ui.completeOverlay.classList.add('visible');
    ui.completeOverlay.classList.remove('celebrate');
    void ui.completeOverlay.offsetWidth;
    ui.completeOverlay.classList.add('celebrate');
    closeVerseButton.focus();
  }

  function closeCompletionVerse() {
    if (!completionPending) return;
    ui.completeOverlay.classList.remove('visible', 'celebrate');
    completionNext.hidden = false;
    completionNext.focus();
  }

  function completeLevel() {
    if (completionPending || found.size !== currentLevel().words.length) return;
    completionPending = true;`
    );

    completionReplace(
      "    ui.completeOverlay.classList.add('visible');\n    ui.completeOverlay.classList.remove('celebrate');\n    void ui.completeOverlay.offsetWidth;\n    ui.completeOverlay.classList.add('celebrate');\n    window.dispatchEvent(new CustomEvent('faithwords-level-completed'",
      "    completionNext.hidden = false;\n    window.dispatchEvent(new CustomEvent('faithwords-level-completed'"
    );

    completionReplace(
      "  ui.nextButton.addEventListener('click',",
      `  const completionControlsStyle = document.createElement('style');
  completionControlsStyle.textContent = '#completionNextButton{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:25;width:auto!important;min-width:72px;min-height:44px;padding:10px 14px!important;margin:0!important;font-size:14px!important;line-height:1.15!important;box-shadow:0 4px 16px #0004}#completionNextButton[hidden]{display:none!important}#closeVerseButton{display:block;width:100%;min-height:44px;margin:8px 0 0;border:1px solid currentColor;border-radius:12px;background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer}';
  document.head.appendChild(completionControlsStyle);

  const completionNext = document.createElement('button');
  completionNext.id = 'completionNextButton';
  completionNext.className = 'primary-button';
  completionNext.type = 'button';
  completionNext.textContent = 'NEXT';
  completionNext.setAttribute('aria-label', 'Next: read the verse');
  completionNext.setAttribute('aria-controls', 'completeOverlay');
  completionNext.hidden = true;
  document.body.appendChild(completionNext);
  completionNext.addEventListener('click', openCompletionVerse);

  const closeVerseButton = document.createElement('button');
  closeVerseButton.id = 'closeVerseButton';
  closeVerseButton.type = 'button';
  closeVerseButton.textContent = 'Close';
  ui.nextButton.insertAdjacentElement('afterend', closeVerseButton);
  closeVerseButton.addEventListener('click', closeCompletionVerse);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && ui.completeOverlay.classList.contains('visible')) {
      event.preventDefault();
      closeCompletionVerse();
    }
  });

  ui.nextButton.addEventListener('click',`
    );

    // Only charge for confirmed invalid dictionary words; outages are not guesses.
    completionReplace(
      "      let valid = false;\n      if (response.ok) {\n        const data = await response.json();\n        valid = !!data && Array.isArray(data.entries) && data.entries.length > 0;\n      }\n      dictionaryCache.set(word, valid);\n      return valid;",
      "      if (response.status === 404) { dictionaryCache.set(word, false); return false; }\n      if (!response.ok) return null;\n      const data = await response.json();\n      if (!Array.isArray(data?.entries)) return null;\n      const valid = data.entries.length > 0;\n      dictionaryCache.set(word, valid);\n      return valid;"
    );
    completionReplace(
      "    } catch {\n      dictionaryCache.set(word, false);\n      return false;\n    }",
      "    } catch {\n      return null;\n    }"
    );
    completionReplace(
      "  async function submitSelection() {",
      "  let wordCheckGeneration = 0;\n  async function submitSelection() {"
    );
    completionReplace(
      "    clearTimeout(completionTimer);",
      "    wordCheckGeneration++;\n    clearTimeout(completionTimer);"
    );
    completionReplace(
      "    const valid = await isDictionaryWord(word);\n    validating = false;",
      "    const checkGeneration = wordCheckGeneration;\n    const valid = await isDictionaryWord(word);\n    if (checkGeneration !== wordCheckGeneration) return;\n    validating = false;\n    if (valid === null) {\n      flashMessage('Dictionary unavailable • no points lost', true, 1600);\n      return;\n    }"
    );
    completionReplace(
      "    flashMessage('Not in the dictionary', true);",
      "    const penalty = Math.min(1, Math.max(0, Number(save.hintPoints) || 0));\n    save.hintPoints = Math.max(0, (Number(save.hintPoints) || 0) - penalty);\n    ui.bonusCount.textContent = save.hintPoints;\n    flashMessage(penalty ? 'Not in the dictionary • -1 HINT POINT' : 'Not in the dictionary', true, 1600);\n    persist();"
    );

    // Keep the result visible until the next submitted word, even when shuffling.
    completionReplace(
      "  function setIdleReadout() {\n    ui.wordReadout.textContent = '';\n    ui.wordReadout.classList.add('idle');\n    ui.message.textContent = '';\n    ui.message.classList.remove('bad');\n  }",
      "  function setIdleReadout() {\n    ui.wordReadout.textContent = '';\n    ui.wordReadout.classList.add('idle');\n  }\n\n  function clearGameplayFeedback() {\n    ui.message.textContent = '';\n    ui.message.classList.remove('bad');\n  }"
    );
    completionReplace(
      "    wordCheckGeneration++;\n    clearTimeout(completionTimer);",
      "    wordCheckGeneration++;\n    clearGameplayFeedback();\n    clearTimeout(completionTimer);"
    );
    completionReplace(
      "    const word = selected.map(i => wheelOrder[i]).join('');\n    selected = [];\n    updateSelectionVisuals();",
      "    const word = selected.map(i => wheelOrder[i]).join('');\n    selected = [];\n    updateSelectionVisuals();\n    if (!word) return;\n    clearGameplayFeedback();"
    );
    completionReplace(
      "  function flashMessage(text, bad, duration = 1100) {\n    clearTimeout(messageTimer);\n    ui.message.textContent = text;\n    ui.message.classList.toggle('bad', !!bad);\n    messageTimer = setTimeout(() => {\n      ui.message.textContent = '';\n      ui.message.classList.remove('bad');\n      if (!selecting && selected.length === 0) setIdleReadout();\n    }, duration);\n  }",
      "  function flashMessage(text, bad, duration = 1100) {\n    ui.message.textContent = text;\n    ui.message.classList.toggle('bad', !!bad);\n  }"
    );

    // Replace the legacy grid renderer with a ten-stop journey map.
    const pickerStart = source.indexOf('  function renderLevelGrid() {');
    const pickerEnd = source.indexOf('\n  }', pickerStart) + 4;
    if (pickerStart < 0 || pickerEnd < 4) throw new Error('Level picker renderer missing');
    source = source.slice(0,pickerStart) +
      "  function renderLevelGrid() {\n    window.FaithWordsJourneyMap.render({host:ui.levelGrid,levels,progress:save,index:levelIndex});\n  }" +
      source.slice(pickerEnd);

    // A crossword word is solved once every one of its tiles is revealed,
    // including letters revealed by crossing words or purchased hints.
    completionReplace(
      '  function renderCrossword(newWordIndex = null) {',
      `  function cellIsRevealed(key) {
    const cell = gridData.cells.get(key);
    return !!cell && (hintedCells.has(key) || [...cell.words].some(index => found.has(index)));
  }

  function reconcileRevealedWords() {
    // Completing an already-visible word cannot expose additional letters,
    // so a single pass suffices. Never count an absent placement as solved.
    let changed = false;
    for (let index = 0; index < currentLevel().words.length; index++) {
      const coords = gridData.placements?.get(index);
      if (!found.has(index) && coords?.length === currentLevel().words[index].length &&
          coords.every(cellIsRevealed)) {
        found.add(index);
        changed = true;
      }
    }
    if (changed) updateProgress();
    if (found.size === currentLevel().words.length) scheduleCompletion();
    return changed;
  }

  function renderCrossword(newWordIndex = null) {
    reconcileRevealedWords();`
    );
    completionReplace(
      '    const k = coords.find(coord => !hintedCells.has(coord));',
      '    const k = coords.find(coord => !cellIsRevealed(coord));'
    );

    // Larger racks keep distinct hit regions on small touchscreens.
    completionReplace(
      '    const count = wheelOrder.length;\n    const radius = count <= 3 ? 104 : count === 4 ? 108 : 112;',
      '    const count = wheelOrder.length;\n    ui.wheel.dataset.rackSize = String(count);\n    ui.wheel.classList.toggle("dense-rack", count >= 8);\n    const radius = count >= 8 ? 116 : count <= 3 ? 104 : count === 4 ? 108 : 112;'
    );
    completionReplace(
      '    return bestDistance <= maxDistance ? best : null;',
      '    const hitRadius = wheelOrder.length >= 8 ? Math.min(maxDistance, 33) : maxDistance;\n    return bestDistance <= hitRadius ? best : null;'
    );
    // Route all audible gameplay feedback through the shared plucked-string engine.
    completionReplace(
      'tone(Math.max(280, 350 + selected.length * 30), .028, .018);',
      "window.FaithWordsHarp?.play('backtrack', Math.max(1, selected.length));"
    );
    completionReplace(
      'tone(350 + selected.length * 38, .035, .025);',
      "window.FaithWordsHarp?.play('select', selected.length);"
    );
    for (const call of ['tone(610, .09, .035, 800);','tone(560, .08, .03, 720);','tone(640, .1, .035, 840);']) {
      completionReplace(call, "window.FaithWordsHarp?.play('hint');");
    }
    completionReplace(
      'tone(300, .04, .02, 420);',
      "window.FaithWordsHarp?.play('shuffle');"
    );
    completionReplace(
      'tone(520, .18, .05, 880);\n    setTimeout(() => tone(660, .18, .04, 990), 130);',
      "window.FaithWordsHarp?.play('complete');"
    );
    completionReplace(
      "  function flashMessage(text, bad, duration = 1100) {\n    ui.message.textContent = text;\n    ui.message.classList.toggle('bad', !!bad);\n  }",
      "  function flashMessage(text, bad, duration = 1100) {\n    ui.message.textContent = text;\n    ui.message.classList.toggle('bad', !!bad);\n    window.dispatchEvent(new CustomEvent('faithwords-word-feedback', {detail:{text,bad}}));\n  }"
    );
    const toneStart=source.indexOf('  function tone(startFreq,');
    const toneEnd=source.indexOf('\n  }',toneStart)+4;
    if(toneStart<0||toneEnd<4)throw new Error('Tone renderer missing');
    source=source.slice(0,toneStart)+"  function tone() {\n    if (soundEnabled) window.FaithWordsHarp?.play('gentle');\n  }"+source.slice(toneEnd);

    // Reward state is part of normal progress, not a separate local account.
    completionReplace('        hardRewards: raw.hardRewards || {}','        hardRewards: raw.hardRewards || {},\n        rewards: raw.rewards || null');
    completionReplace(
      '  function currentLevel() { return levels[levelIndex]; }',
      `  function rewardNote(type,word='') {
    const result=window.FaithWordsRewardsCore?.note(save,levelIndex,{type,word,mode:window.FaithWordsSessionMode||'normal'},levels);
    if(result)window.dispatchEvent(new CustomEvent('faithwords-reward-event',{detail:{type,word,index:levelIndex,attempt:result,mode:window.FaithWordsSessionMode||'normal'}}));
    return result;
  }
  function currentLevel() { return levels[levelIndex]; }`
    );
    completionReplace(
      '    hintUseCount = 0;\n    selected = [];',
      '    hintUseCount = 0;\n    window.FaithWordsRewardsCore?.start(save,levelIndex,!!(found.size||hintedCells.size),!!save.completed[levelIndex]);\n    selected = [];'
    );
    completionReplace('      found.add(index);\n      flashMessage(word, false);',
      "      found.add(index);\n      rewardNote('word',word);\n      flashMessage(word, false);");
    completionReplace('      save.bonusWords[levelIndex] = [...bonusWords];',
      "      save.bonusWords[levelIndex] = [...bonusWords];\n      rewardNote('bonus',word);");
    completionReplace("    flashMessage(penalty ? 'Not in the dictionary • -1 HINT POINT' : 'Not in the dictionary', true, 1600);",
      "    rewardNote('invalid');\n    flashMessage(penalty ? 'Not in the dictionary • -1 HINT POINT' : 'Not in the dictionary', true, 1600);");
    completionReplace('    hintUseCount += 1;',
      "    hintUseCount += 1;\n    rewardNote('hint');");
    completionReplace('    save.completed[levelIndex] = true;\n    delete save.foundWords?.[levelIndex];',
      `    save.completed[levelIndex] = true;
    if((window.FaithWordsSessionMode||'normal')==='normal')window.FaithWordsRewardsCore?.awardGrandPrize(save);
    const rewardAttempt=rewardNote('complete');
    let sectionBonus=0;
    const sectionFirst=Math.floor(levelIndex/10)*10;
    const sectionEnd=Math.min(levels.length,sectionFirst+10);
    const sectionDone=hardEligible&&!wasCompleted&&Array.from({length:sectionEnd-sectionFirst},(_,i)=>save.completed[sectionFirst+i]).every(Boolean);
    if(sectionDone){
      const previous=save.hintPoints;
      save.hintPoints=Math.min(MAX_HINT_POINTS,previous+(sectionEnd%50===0?15:5));
      sectionBonus=save.hintPoints-previous;
      ui.bonusCount.textContent=save.hintPoints;
    }
    delete save.foundWords?.[levelIndex];`
    );
    completionReplace('      hintsUsed: hintUseCount,\n      bonusWordsFound: levelBonusSet().size,',
      '      hintsUsed: rewardAttempt?.h ?? hintUseCount,\n      invalidGuesses: rewardAttempt?.e || 0,\n      longestCombo: rewardAttempt?.best || 0,\n      attemptBonusWords: rewardAttempt?.b || 0,\n      stars: hardEligible ? Math.max(1,save.rewards?.stars?.[levelIndex]||1) : 0,\n      sectionDone,sectionBonus,\n      bonusWordsFound: levelBonusSet().size,');
    completionReplace('    exportProgress() {',
      '    updateRewards(change) {\n      if ((window.FaithWordsSessionMode||"normal")!=="normal" || typeof change!=="function" || !window.FaithWordsRewardsCore)return false;\n      change(window.FaithWordsRewardsCore.ensure(save));\n      persist();return true;\n    },\n    applyCloudRewards(rewards) {\n      if ((window.FaithWordsSessionMode||"normal")!=="normal" || !window.FaithWordsRewardsCore)return false;\n      const merged=window.FaithWordsRewardsCore.merge(save.rewards,rewards,true);\n      if(JSON.stringify(save.rewards)===JSON.stringify(merged))return false;\n      save.rewards=merged;persist();return true;\n    },\n    exportProgress() {');

    completionReplace('    const wasCompleted = !!save.completed[levelIndex];',
      '    const xpBeforeCompletion=window.FaithWordsRewardsCore?.stats(save,levels).xp||0;\n    const wasCompleted = !!save.completed[levelIndex];');
    completionReplace('      stars: hardEligible ? Math.max(1,save.rewards?.stars?.[levelIndex]||1) : 0,',
      '      stars: hardEligible ? (rewardAttempt?.h?1:rewardAttempt?.e?2:3) : 0,\n      bestStars: hardEligible?Math.max(1,save.rewards?.stars?.[levelIndex]||1):0,\n      xpEarned: hardEligible?Math.max(0,(window.FaithWordsRewardsCore?.stats(save,levels).xp||0)-xpBeforeCompletion):0,');

    // A board's visible state is independent of its permanent completion record.
    completionReplace('        rewards: raw.rewards || null',
      '        rewards: raw.rewards || null,\n        boardClearedAt: raw.boardClearedAt || {},\n        specialBoards: raw.specialBoards || {}');
    completionReplace('    if (!save.completed[levelIndex] && found.size) save.foundWords[levelIndex] = [...found];\n    else delete save.foundWords[levelIndex];\n    if (!save.completed[levelIndex] && hintedCells.size) save.hintedByLevel[levelIndex] = [...hintedCells];\n    else delete save.hintedByLevel[levelIndex];',
      '    save.boardClearedAt ||= {};\n    if (found.size || save.boardClearedAt[levelIndex]) save.foundWords[levelIndex] = [...found];\n    else delete save.foundWords[levelIndex];\n    if (hintedCells.size || save.boardClearedAt[levelIndex]) save.hintedByLevel[levelIndex] = [...hintedCells];\n    else delete save.hintedByLevel[levelIndex];');
    completionReplace('  function loadLevel(index) {',
      '  let restoringBoard = false;\n  function loadLevel(index) {');
    completionReplace('    found = save.completed[levelIndex] ? new Set() : new Set(save.foundWords?.[levelIndex] || []);\n    hintedCells = save.completed[levelIndex] ? new Set() : new Set(save.hintedByLevel?.[levelIndex] || []);',
      '    // Older saves omitted completed boards. Reconstruct those boards unless explicitly cleared.\n    const restoreFull = !!save.completed[levelIndex] && !save.boardClearedAt?.[levelIndex];\n    found = new Set(restoreFull ? currentLevel().words.map((_,i)=>i) : (save.foundWords?.[levelIndex] || []));\n    hintedCells = new Set(save.hintedByLevel?.[levelIndex] || []);');
    completionReplace('    window.FaithWordsRewardsCore?.start(save,levelIndex,!!(found.size||hintedCells.size),!!save.completed[levelIndex]);',
      '    if(found.size !== currentLevel().words.length) window.FaithWordsRewardsCore?.start(save,levelIndex,!!(found.size||hintedCells.size),false);');
    completionReplace('    setIdleReadout();\n    renderCrossword();\n    renderWheel();\n    updateProgress();\n    renderLevelGrid();\n    persist();',
      '    setIdleReadout();\n    restoringBoard = !!save.completed[levelIndex];\n    try { renderCrossword(); } finally { restoringBoard = false; }\n    renderWheel();\n    updateProgress();\n    refreshAdvanceControl();\n    renderLevelGrid();\n    persist();');
    completionReplace('    if (completionPending || completionTimer !== null) return;',
      '    if (restoringBoard || completionPending || completionTimer !== null) return;');
    completionReplace('    delete save.foundWords?.[levelIndex];\n    delete save.hintedByLevel?.[levelIndex];',
      '    // Keep all solved words and hint tiles in persist(), including finished boards.');
    completionReplace('    completionNext.hidden = false;\n    window.dispatchEvent(new CustomEvent(\'faithwords-level-completed\'',
      '    refreshAdvanceControl();\n    window.dispatchEvent(new CustomEvent(\'faithwords-level-completed\'');
    completionReplace('  function openCompletionVerse() {\n    if (!completionPending) return;',
      '  function refreshAdvanceControl() {\n    const clearedOrRestored = !!save.completed[levelIndex] && !completionPending;\n    completionNext.hidden = !(completionPending || clearedOrRestored);\n    completionNext.textContent = clearedOrRestored ? "NEXT LEVEL" : "NEXT";\n    completionNext.setAttribute("aria-label",clearedOrRestored?"Continue to the next level":"Next: read the verse");\n  }\n\n  function openCompletionVerse() {\n    if (!completionPending) {\n      if (!save.completed[levelIndex]) return;\n      if (["daily","mini","challenge"].includes(window.FaithWordsSessionMode)) { window.FaithWordsReturnToJourney?.(); return; }\n      loadLevel(levelIndex === levels.length-1 ? 0 : levelIndex+1);\n      return;\n    }');
    completionReplace('    completionNext.hidden = false;\n    completionNext.focus();',
      '    refreshAdvanceControl();\n    completionNext.focus();');
    completionReplace('    updateRewards(change) {',
      '    clearLevel() {\n      // Commit a just-finished board before clearing, even during its celebration delay.\n      if(found.size===currentLevel().words.length&&!completionPending&&!save.completed[levelIndex])completeLevel();\n      save.boardClearedAt ||= {};\n      save.boardClearedAt[levelIndex]=Math.max(Date.now(),(Number(save.boardClearedAt[levelIndex])||0)+1);\n      save.foundWords ||= {};save.hintedByLevel ||= {};\n      save.foundWords[levelIndex]=[];save.hintedByLevel[levelIndex]=[];\n      if(save.rewards?.attempts)delete save.rewards.attempts[levelIndex];\n      loadLevel(levelIndex);\n      return true;\n    },\n    updateRewards(change) {');

    completionReplace(
      '    closeVerseButton.focus();',
      '    const content = document.getElementById("completeContent");\n    if (content) content.scrollTop = 0;\n    closeVerseButton.focus({preventScroll:true});'
    );
    // A review is read-only, not another completion or reward.
    completionReplace('    save.unlocked = Math.max(save.unlocked, Math.min(levels.length, levelIndex + 2));',
      '    if(hardEligible)window.FaithWordsRewardsCore?.recordReview(save,levelIndex,window.FaithWordsLastCompletion);\n    save.unlocked = Math.max(save.unlocked, Math.min(levels.length, levelIndex + 2));');
    completionReplace('    ui.readingText.textContent = level.reading;\n    ui.verseText.textContent = level.verseText;',
      '    ui.readingText.textContent = "";\n    ui.verseText.textContent = "";');
    completionReplace('  function closeCompletionVerse() {\n    if (!completionPending) return;',
      '  function closeCompletionVerse() {\n    if (!completionPending && !ui.completeOverlay.classList.contains("visible")) return;');
    completionReplace('    openLevel(index) {\n      loadLevel(index);\n      return true;',
      '    openLevel(index) {\n      loadLevel(index);\n      showSavedReview();\n      return true;');
    completionReplace('  ui.nextButton.addEventListener(\'click\', () => loadLevel(levelIndex === levels.length - 1 ? 0 : levelIndex + 1));',
      '  ui.nextButton.addEventListener("click", () => {loadLevel(levelIndex === levels.length - 1 ? 0 : levelIndex + 1);showSavedReview();});');
    completionReplace('      loadLevel(levelIndex === levels.length-1 ? 0 : levelIndex+1);\n      return;',
      '      loadLevel(levelIndex === levels.length-1 ? 0 : levelIndex+1);\n      showSavedReview();\n      return;');
    completionReplace('  function refreshAdvanceControl() {',
      '  function showSavedReview(){\n    if(!save.completed[levelIndex]||(window.FaithWordsSessionMode||"normal")!=="normal")return;\n    const level=currentLevel(),record=save.rewards?.latestCompletion?.[levelIndex];\n    window.FaithWordsLastCompletion={...(record||{}),levelNumber:levelIndex+1,mode:"normal",review:true,legacy:!record,bestStars:save.rewards?.stars?.[levelIndex]||0,bonusWordsFound:record?.bonusWordsFound??levelBonusSet().size};\n    document.getElementById("completeLevelLabel").textContent="LEVEL "+(levelIndex+1);\n    ui.readingText.textContent="";ui.verseText.textContent="";ui.verseRef.textContent=level.verse;\n    ui.rewardAmount.textContent=save.hintPoints;ui.nextButton.textContent=levelIndex===levels.length-1?"START AGAIN":"NEXT";\n    window.dispatchEvent(new CustomEvent("faithwords-level-reviewed",{detail:window.FaithWordsLastCompletion}));\n    ui.completeOverlay.classList.remove("celebrate");ui.completeOverlay.classList.add("visible");\n    const content=document.getElementById("completeContent");if(content)content.scrollTop=0;\n    closeVerseButton.focus({preventScroll:true});\n  }\n  function refreshAdvanceControl() {');

    // Keep the existing Next-to-read flow for newly completed levels.

    // Persistent journey navigation replaces the old conditional reveal button.
    completionReplace('    completionNext.hidden = true;\n    levelIndex = Math.max(0, Math.min(index, levels.length - 1));','    completionNext.disabled = true;\n    levelIndex = Math.max(0, Math.min(index, levels.length - 1));');
    completionReplace('    const clearedOrRestored = !!save.completed[levelIndex] && !completionPending;\n    completionNext.hidden = !(completionPending || clearedOrRestored);\n    completionNext.textContent = clearedOrRestored ? "NEXT LEVEL" : "NEXT";\n    completionNext.setAttribute("aria-label",clearedOrRestored?"Continue to the next level":"Next: read the verse");',
      '    completionNext.disabled = !save.completed[levelIndex];\n    completionNext.setAttribute("aria-label",completionNext.disabled?"Next level (complete this level first)":"Next level");');
    completionReplace('    if (!completionPending) {\n      if (!save.completed[levelIndex]) return;\n      if (["daily","mini","challenge"].includes(window.FaithWordsSessionMode)) { window.FaithWordsReturnToJourney?.(); return; }\n      loadLevel(levelIndex === levels.length-1 ? 0 : levelIndex+1);\n      showSavedReview();\n      return;\n    }','    if (!completionPending) return;');
    completionReplace('    completionNext.hidden = true;\n    ui.completeOverlay.classList.add(\'visible\');','    ui.completeOverlay.classList.add(\'visible\');');
    completionReplace("    window.FaithWordsHarp?.play('complete');","    window.FaithWordsHarp?.play('complete');\n    openCompletionVerse();");
    completionReplace('    completionNext.focus();','    completionNext.focus({preventScroll:true});');
    completionReplace('  const completionNext = document.createElement(\'button\');\n  completionNext.id = \'completionNextButton\';\n  completionNext.className = \'primary-button\';\n  completionNext.type = \'button\';\n  completionNext.textContent = \'NEXT\';\n  completionNext.setAttribute(\'aria-label\', \'Next: read the verse\');\n  completionNext.setAttribute(\'aria-controls\', \'completeOverlay\');\n  completionNext.hidden = true;\n  document.body.appendChild(completionNext);\n  completionNext.addEventListener(\'click\', openCompletionVerse);',
      '  const completionNext=document.getElementById("completionNextButton");\n  const previousLevel=document.getElementById("previousLevelButton");\n  function navigateLevel(direction){\n    if(direction>0&&!save.completed[levelIndex])return false;\n    // Finish a pending final-word celebration before departing the puzzle.\n    if(completionTimer!==null&&!completionPending&&found.size===currentLevel().words.length){clearTimeout(completionTimer);completionTimer=null;completeLevel();}\n    if(["daily","mini","challenge"].includes(window.FaithWordsSessionMode)){window.FaithWordsReturnToJourney?.();return true;}\n    if(direction<0&&levelIndex===0){flashMessage("First level",false);return false;}\n    const target=direction<0?levelIndex-1:levelIndex===levels.length-1?0:levelIndex+1;\n    if(target>=save.unlocked)return false;\n    loadLevel(target);showSavedReview();return true;\n  }\n  previousLevel.addEventListener("click",()=>navigateLevel(-1));\n  completionNext.addEventListener("click",()=>navigateLevel(1));');
    completionReplace('  ui.nextButton.addEventListener("click", () => {loadLevel(levelIndex === levels.length - 1 ? 0 : levelIndex + 1);showSavedReview();});','  ui.nextButton.addEventListener("click", () => navigateLevel(1));');
    // The legacy generated style applies only to the former standalone button.
    completionReplace('#completionNextButton{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:25;width:auto!important;min-width:72px;min-height:44px;padding:10px 14px!important;margin:0!important;font-size:14px!important;line-height:1.15!important;box-shadow:0 4px 16px #0004}#completionNextButton[hidden]{display:none!important}','');

    // First completion opens automatically; replay and navigation never open it.
    completionReplace("    window.FaithWordsHarp?.play('complete');\n    openCompletionVerse();","    window.FaithWordsHarp?.play('complete');\n    if(!wasCompleted)openCompletionVerse();");
    completionReplace('      loadLevel(index);\n      showSavedReview();\n      return true;','      loadLevel(index);\n      return true;');
    completionReplace('    loadLevel(target);showSavedReview();return true;','    loadLevel(target);return true;');
    completionReplace('    completionNext.disabled = !save.completed[levelIndex];','    completionNext.disabled = !save.completed[levelIndex];\n    statsButton.disabled = !save.completed[levelIndex];');
    completionReplace('  const previousLevel=document.getElementById("previousLevelButton");','  const previousLevel=document.getElementById("previousLevelButton");\n  const statsButton=document.getElementById("statsButton");\n  statsButton.addEventListener("click",()=>{if(!save.completed[levelIndex])return;if(ui.completeOverlay.classList.contains("visible"))closeCompletionVerse();else showSavedReview();});');
    completionReplace('    if(!save.completed[levelIndex]||(window.FaithWordsSessionMode||"normal")!=="normal")return;\n    const level=currentLevel(),record=save.rewards?.latestCompletion?.[levelIndex];','    if(!save.completed[levelIndex])return;\n    const mode=window.FaithWordsSessionMode||"normal",level=currentLevel(),record=mode==="normal"?save.rewards?.latestCompletion?.[levelIndex]:null;');
    completionReplace('mode:"normal",review:true,legacy:!record,bestStars:save.rewards?.stars?.[levelIndex]||0','mode,review:true,legacy:!record,bestStars:mode==="normal"?(save.rewards?.stars?.[levelIndex]||0):0');
    completionReplace("  closeVerseButton.textContent = 'Close';","  closeVerseButton.textContent = 'Close Stats';");
    completionReplace('    completionNext.focus({preventScroll:true});','    statsButton.focus({preventScroll:true});');

    // Open journey: map access is independent of permanent completion history.
    completionReplace('    completionNext.disabled = true;\n    levelIndex = Math.max(0, Math.min(index, levels.length - 1));','    levelIndex = Math.max(0, Math.min(index, levels.length - 1));');
    completionReplace('    completionNext.disabled = !save.completed[levelIndex];\n    statsButton.disabled = !save.completed[levelIndex];\n    completionNext.setAttribute("aria-label",completionNext.disabled?"Next level (complete this level first)":"Next level");','    completionNext.disabled = false;\n    statsButton.disabled = false;\n    completionNext.setAttribute("aria-label","Next level");');
    completionReplace('    if(direction>0&&!save.completed[levelIndex])return false;\n','');
    completionReplace('    if(target>=save.unlocked)return false;\n','');
    completionReplace('    if(!save.completed[levelIndex])return;\n    const mode=window.FaithWordsSessionMode||"normal",level=currentLevel(),record=mode==="normal"?save.rewards?.latestCompletion?.[levelIndex]:null;','    const incomplete=!save.completed[levelIndex];\n    const mode=window.FaithWordsSessionMode||"normal",level=currentLevel(),record=!incomplete&&mode==="normal"?save.rewards?.latestCompletion?.[levelIndex]:null;');
    completionReplace('mode,review:true,legacy:!record,bestStars:mode==="normal"?(save.rewards?.stars?.[levelIndex]||0):0','mode,review:true,incomplete,legacy:!record,bestStars:!incomplete&&mode==="normal"?(save.rewards?.stars?.[levelIndex]||0):0');
    completionReplace('statsButton.addEventListener("click",()=>{if(!save.completed[levelIndex])return;if(ui.completeOverlay.classList.contains("visible"))closeCompletionVerse();else showSavedReview();});','statsButton.addEventListener("click",()=>{if(ui.completeOverlay.classList.contains("visible"))closeCompletionVerse();else showSavedReview();});');

    const script = document.createElement('script');
    script.textContent = `${source}\n//# sourceURL=faithwords-runtime-v32.js`;
    document.head.appendChild(script);
  }

  boot().catch(error => {
    console.error(error);
    const message = document.getElementById('message');
    if (message) {
      message.textContent = 'Reload FaithWords to continue.';
      message.classList.add('bad');
    }
  });
})();
