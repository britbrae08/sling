import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(path, 'utf8');
const failures = [];
const passes = [];

function check(condition, message) {
  if (condition) passes.push(message);
  else failures.push(message);
}

function canSpell(word, rack) {
  const counts = Object.create(null);
  for (const ch of rack) counts[ch] = (counts[ch] || 0) + 1;
  for (const ch of word) {
    if (!counts[ch]) return false;
    counts[ch] -= 1;
  }
  return true;
}

const sessionMap = new Map();
const sandbox = {
  console,
  sessionStorage: {
    getItem: key => sessionMap.has(key) ? sessionMap.get(key) : null,
    setItem: (key, value) => sessionMap.set(key, String(value)),
    removeItem: key => sessionMap.delete(key)
  }
};
sandbox.window = sandbox;
vm.createContext(sandbox);

for (const file of [
  'levels-v12.js',
  'levels-tuning-v13.js',
  'levels-extra-v37.js',
  'levels-extra-v41.js',
  'levels-extra-v56.js',
  'level-quality-v32.js',
  'faithwords-config-v32.js',
  'lexicon-v32.js'
]) {
  vm.runInContext(read(file), sandbox, { filename: file });
}

const levels = sandbox.FaithWordsLevels;
const quality = sandbox.FaithWordsLevelQuality;
const config = sandbox.FaithWordsConfig;
const lexicon = sandbox.FaithWordsLexicon;

check(Array.isArray(levels) && levels.length === 300, '300 level definitions load');
check(quality?.version === 32, 'v32 puzzle-quality layer loads');
check(quality?.summary?.errorCount === 0, 'puzzle-quality audit has zero errors');
check(config?.version === 32, 'v32 central configuration loads');
check(lexicon?.version === 32, 'v32 local lexicon loads');

const expansion=levels.slice(200);
check(expansion.length===100,'100 additional puzzles');
check(expansion.every((level,i)=>level.letters.length===(i<50?8:9)),'Eight-letter and nine-letter progression');
check(expansion.every((level,i)=>level.words.length===20+Math.floor(i*6/99)),'Gradual answer-count progression from 20 to 26');
check(new Set(expansion.map(l=>[...l.letters].sort().join(''))).size===100,'New racks have distinct letter combinations');
const allowedTiers = new Set(['gentle','steady','challenging','advanced','hard']);
levels.forEach((level, index) => {
  const number = index + 1;
  const words = level.words || [];
  check(words.length > 0, `Level ${number} has required words`);
  check(new Set(words).size === words.length, `Level ${number} has no duplicate required words`);
  check(words.every(word => word.length >= 3), `Level ${number} enforces minimum required-word length`);
  check(words.every(word => canSpell(word, level.letters)), `Level ${number} required words can be made from wheel`);
  check(Number.isFinite(level.difficulty?.score) && level.difficulty.score > 0, `Level ${number} has difficulty score`);
  check(allowedTiers.has(level.difficulty?.tier), `Level ${number} has difficulty tier`);
  check((level.bonusOnlyWords || []).every(word => !words.includes(word)), `Level ${number} keeps bonus-only words off board`);
});

const addedLevels = levels.slice(50,100);
check(addedLevels.length === 50, '50 new levels extend the original journey');
check(addedLevels.every(level => level.letters.length <= 5), 'Levels 51–100 never use more than five wheel letters');
check(levels[99]?.letters?.length === 5, 'Level 100 uses exactly five wheel letters');
check(addedLevels.every((level, index) => index === 0 || level.words.length >= addedLevels[index - 1].words.length), 'Levels 51–100 increase required-answer load without stepping backward');

check(quality.rules.minimumRequiredWordLength === 3, 'minimum required-word length is centralized');
check(quality.rules.bonusOnlyWords.includes('PEE'), 'questionable word PEE is classified bonus-only');
check(lexicon.isBonusOnly('PEE') && lexicon.isAccepted('PEE'), 'bonus-only words validate locally without becoming board answers');
check(lexicon.excluded.every(word => !lexicon.isAccepted(word)), 'excluded lexicon words cannot be locally accepted');

const expectedHard = Array.from({length:57},(_,i)=>20+i*5);
check(JSON.stringify([...config.hardLevels]) === JSON.stringify(expectedHard), 'HARD cadence continues every five levels through 300');
check(config.hardCompletionBonus === 2, 'HARD first-completion reward is +2 Hint Points');
check(config.maxHintPoints === 200, 'Hint Points are capped at 200');
check(config.hints.nudge === 5 && config.hints.letter === 3 && config.hints.word === 15, 'three hint costs are 5/3/15');

const date = '2026-09-01';
const dailyA = config.dailyIndex(date, levels.length);
const dailyB = config.dailyIndex(date, levels.length);
const miniA = config.dailyMiniIndex(date, levels.length);
const miniB = config.dailyMiniIndex(date, levels.length);
check(dailyA === dailyB && dailyA >= 0 && dailyA < levels.length, 'Daily FaithWords selection is deterministic and in range');
check(miniA === miniB && miniA >= 0 && miniA < Math.min(12, levels.length), 'Daily Mini selection is deterministic and short-puzzle scoped');

const journeyTitles = [...config.journeys].map(journey => journey.title);
for (const title of ['Jesus & Grace','Faith & Courage','Word & Wisdom','Creation & Wonder','Service & Community','Worship & Trust']) {
  check(journeyTitles.includes(title), `Scripture Journey exists: ${title}`);
}
check([...config.journeys].every(journey => [...journey.levels].every(number => number >= 1 && number <= levels.length)), 'Scripture Journey level references are valid');

for (const theme of ['Faith','Grace','Peace','Light','Mercy','Heart','Giant','Table','Cedar']) {
  const prompt = config.carryPrompt({ theme });
  check(prompt && !prompt.startsWith('What truth from this Scripture'), `Theme-specific Carry prompt exists: ${theme}`);
}
check(config.carryPrompt({ theme: 'Faith' }) === 'What next step can you take before the whole path is clear?', 'Faith reflection prompt matches product requirement');

// Special-mode startup guard must run before the game engine.
sessionMap.set(config.specialSessionKey, JSON.stringify({ type: 'daily', index: 19 }));
const guardSandbox = { console, sessionStorage: sandbox.sessionStorage };
guardSandbox.window = guardSandbox;
vm.createContext(guardSandbox);
vm.runInContext(read('faithwords-config-v32.js'), guardSandbox, { filename: 'faithwords-config-v32.js' });
check(guardSandbox.FaithWordsSessionMode === 'daily', 'startup guard restores Daily mode before game initialization');
sessionMap.clear();

const index = read('index.html');
const experience = read('experience-v32.js');
const experienceCss = read('experience-v32.css');
const runtimePatcher = read('game-runtime-v3.js');
const baseRuntime = read('game-v3.js');
const serviceWorker = read('service-worker.js');
const accountSync = read('account-sync-v13.js');

const sequence = [
  'level-quality-v32.js',
  'faithwords-config-v32.js',
  'lexicon-v32.js',
  'game-runtime-v3.js',
  'experience-v32.js'
].map(name => index.indexOf(name));
check(sequence.every(position => position >= 0) && sequence.every((position, i) => i === 0 || position > sequence[i - 1]), 'index loads quality → config → lexicon → runtime → premium experience in order');
check(index.includes('levels-extra-v37.js') && index.indexOf('levels-extra-v37.js') < index.indexOf('level-quality-v32.js'), 'new levels load before puzzle-quality auditing');
check(!index.includes('hud-layout-v18.js'), 'legacy HUD relocator script is not loaded');
check(!index.includes('hud-layout-v18.css'), 'legacy HUD relocator stylesheet is not loaded');
check(index.includes('id="levelPickerButton"'), 'current-level pill is the level-picker entry point');
check(index.includes('aria-hidden="true" tabindex="-1">Levels</button>'), 'legacy Levels hook is hidden from the 3-bar menu');

for (const text of ['Daily FaithWords','Daily Mini','Scripture Journeys','Word Journal','Saved Verses']) {
  check(experience.includes(text), `premium menu includes ${text}`);
}
for (const text of ['Starting Tile','Whole Word','faithWordsSpecialBackupV32','faithWordsSpecialSessionV32','Challenge a Friend','Save Verse']) {
  check(experience.includes(text), `premium experience contains ${text}`);
}
check(experienceCss.includes('.confetti{display:none!important;}'), 'confetti is disabled in the calm Verse Reveal');
check(experienceCss.includes('left-handed'), 'left-handed presentation rules exist');
check(experienceCss.includes('reduced-motion'), 'reduced-motion presentation rules exist');
check(experienceCss.includes('dark-ui'), 'dark interface presentation rules exist');
check(experienceCss.includes('high-contrast'), 'higher-contrast presentation rules exist');

// Execute the runtime transformation without executing the resulting game. This catches
// fragile source-replacement failures before deployment.
const generatedScripts = [];
const patchSandbox = {
  console,
  fetch: async () => ({ ok: true, status: 200, text: async () => baseRuntime }),
  document: {
    createElement: () => ({ textContent: '' }),
    head: { appendChild: node => generatedScripts.push(node.textContent) },
    getElementById: () => null
  },
  setTimeout,
  clearTimeout
};
patchSandbox.window = patchSandbox;
vm.createContext(patchSandbox);
vm.runInContext(runtimePatcher, patchSandbox, { filename: 'game-runtime-v3.js' });
await new Promise(resolve => setTimeout(resolve, 20));
const generatedRuntime = generatedScripts.join('\n');
check(generatedRuntime.includes('window.FaithWordsGame = {'), 'upgraded runtime API is generated successfully');
check(generatedRuntime.includes('MAX_HINT_POINTS'), 'generated runtime enforces Hint Point maximum');
check(generatedRuntime.includes("!['daily','mini','challenge'].includes(specialMode)"), 'generated runtime blocks HARD rewards in special modes');
check(generatedRuntime.includes('foundWords') && generatedRuntime.includes('hintedByLevel'), 'generated runtime persists mid-level solved words and hint reveals');
check(generatedRuntime.includes("ui.wheel.addEventListener('pointercancel', event =>"), 'generated runtime cancels Android swipe without submitting');
check(generatedRuntime.includes('faithwords-level-completed'), 'generated runtime emits Verse Reveal completion event');
check(!generatedRuntime.includes("ui.wheel.addEventListener('pointercancel', endSelection"), 'legacy pointer-cancel submission path is removed');

check(serviceWorker.includes('levels-extra-v37.js') && serviceWorker.includes('level-quality-v32.js') && serviceWorker.includes('faithwords-config-v32.js') && serviceWorker.includes('lexicon-v32.js') && serviceWorker.includes('experience-v32.js'), 'offline shell caches the 100-level data and all v32 architecture layers');
check(!serviceWorker.includes('hud-layout-v18.js') && !serviceWorker.includes('hud-layout-v18.css'), 'offline shell no longer caches legacy HUD relocator');
check(index.includes('.apps.googleusercontent.com'), 'Google OAuth Client ID is configured');
check(accountSync.includes("if (!CLIENT_ID)"), 'Google sync framework safely handles missing OAuth Client ID');


// Regression: a board with all visible tiles must never be stuck at n-1 words.
const builderStart = generatedRuntime.indexOf('  function buildCrossword(');
const revealStart = generatedRuntime.indexOf('  function cellIsRevealed(');
const renderStart = generatedRuntime.indexOf('  function renderCrossword(');
const builderCode = generatedRuntime.slice(builderStart,revealStart);
const revealCode = generatedRuntime.slice(revealStart,renderStart);
const verifyReveals = new Function(builderCode + 
  'return (words,missing)=>{const currentLevel=()=>({words});const gridData=buildCrossword(words);' +
  'const found=new Set(words.map((_,i)=>i).filter(i=>i!==missing));const hintedCells=new Set();' +
  'let completions=0;const updateProgress=()=>{};const scheduleCompletion=()=>completions++;' +
  revealCode +
  'const hidden=gridData.placements.get(missing).filter(key=>!cellIsRevealed(key));' +
  'reconcileRevealedWords();const before=found.size;for(const key of hidden)hintedCells.add(key);' +
  'reconcileRevealedWords();return {before,after:found.size,hidden: hidden.length,completions};};')();
const stuck78=verifyReveals(levels[77].words,levels[77].words.indexOf('HUE'));
check(stuck78.before===8 && stuck78.hidden===1 && stuck78.after===9 && stuck78.completions===1,
  'Level 78 HUE final letter hint completes previously stuck crossword');
let revealCases=0;
for(const level of levels) {
  for(let missing=0;missing<level.words.length;missing++){
    const result=verifyReveals(level.words,missing);
    check(result.after===level.words.length && result.completions>0,
      'All visible tiles count as complete: '+level.theme+' / '+level.words[missing]);
    revealCases++;
  }
}
check(revealCases>0,'All 300 levels checked for fully revealed final answers');


vm.runInContext(read('reward-core-v60.js'),sandbox,{filename:'reward-core-v60.js'});
const rewardsCore=sandbox.FaithWordsRewardsCore;
const rewardLevels=[{letters:'GRACE',words:['GRACE','CARE','RACE']},{letters:'RIGHTEOUS',words:['RIGHTEOUS','RIGHT','HOUSE']}];
const rewardFixture={completed:{},bonusWords:{},foundWords:{}};
rewardsCore.start(rewardFixture,0);
rewardsCore.note(rewardFixture,0,{type:'word',word:'GRACE'},rewardLevels);
const firstXP=rewardsCore.stats(rewardFixture,rewardLevels).xp;
rewardsCore.note(rewardFixture,0,{type:'word',word:'GRACE'},rewardLevels);
check(rewardsCore.stats(rewardFixture,rewardLevels).xp===firstXP,'Permanent word XP does not duplicate');
rewardsCore.note(rewardFixture,0,{type:'invalid'},rewardLevels);
check(rewardFixture.rewards.attempts[0].c===0,'Confirmed invalid word resets combo');
rewardFixture.completed[0]=true;
rewardsCore.note(rewardFixture,0,{type:'complete'},rewardLevels);
check(rewardFixture.rewards.stars[0]===2,'No-hint level with an invalid guess earns two stars');
rewardsCore.start(rewardFixture,0,false,true);
rewardsCore.note(rewardFixture,0,{type:'complete'},rewardLevels);
check(rewardFixture.rewards.stars[0]===3,'Perfect replay improves level rating');
rewardsCore.start(rewardFixture,0,false,true);
rewardsCore.note(rewardFixture,0,{type:'hint'},rewardLevels);
rewardsCore.note(rewardFixture,0,{type:'complete'},rewardLevels);
check(rewardFixture.rewards.stars[0]===3,'Worse replay never removes stars');
const unionRewards=rewardsCore.merge({solved:{1:1},stars:{0:3},rush:{'3':8},days:{'2026-12-25':{l:[0],w:['GRACE'],b:[]}}},{solved:{1:2},stars:{0:1},rush:{'3':9},days:{'2026-12-25':{l:[1],w:['FAITH'],b:['HOPES']}}});
check(unionRewards.solved[1]===3&&unionRewards.stars[0]===3&&unionRewards.rush['3']===9&&unionRewards.days['2026-12-25'].w.length===2,'Cross-device reward merge unions discoveries and preserves bests');
check(rewardsCore.trophies.length>=50&&rewardsCore.ranks.length===9,'Expanded achievements and ranks load');
check(rewardsCore.classify('RIGHTEOUS',rewardLevels)==='Brilliant'&&rewardsCore.classify('GRACE',rewardLevels)==='Excellent','Long-word classification differentiates uncommon words');
check(index.includes('reward-core-v60.js')&&index.indexOf('reward-core-v60.js')<index.indexOf('game-runtime-v3.js'),'Reward core loads before game');
check(serviceWorker.includes('reward-core-v60.js')&&serviceWorker.includes('rewards-ui-v60.js'),'Reward experience works offline');
const collectionSource=read('rewards-ui-v60.js');
const collectionScope={window:{}};
vm.runInNewContext(read('reward-core-v60.js'),collectionScope);
const collectionCore=collectionScope.window.FaithWordsRewardsCore;
const collectionPicker=vm.runInNewContext(collectionSource.slice(collectionSource.indexOf('function collectionItems('),collectionSource.indexOf('function stylesPage('))+';collectionItems',{R:collectionCore});
for(const type of ['wheel','landscape','sound','verse']){
 const all=collectionCore.cosmetics.filter(c=>c.type===type);
 check(all.length>=15&&all.some(c=>c.level===300),'Expanded collection spans the journey: '+type);
 for(let completed=0;completed<=300;completed++){
  const status={completed,rank:0};
  const items=collectionPicker(type,status);
  const locked=items.filter(c=>!collectionCore.cosmeticUnlocked(c,status));
  const next=all.filter(c=>!collectionCore.cosmeticUnlocked(c,status)).sort((a,b)=>a.level-b.level)[0];
  check(items.filter(c=>collectionCore.cosmeticUnlocked(c,status)).length===all.filter(c=>collectionCore.cosmeticUnlocked(c,status)).length&&locked.length===(next?1:0)&&(!next||locked[0].id===next.id),'Collection '+type+' completion '+completed+' next reward');
 }
 for(const item of all.filter(c=>Number.isInteger(c.rank)))check(collectionCore.cosmeticUnlocked(item,{completed:0,rank:item.rank}),'Legacy earned reward retained: '+item.id);
}
check(collectionSource.includes('item.level-s.completed')&&collectionSource.includes('tile.disabled=!unlocked'),'Locked rewards show actual journey requirements and cannot equip');



check(generatedRuntime.includes('boardClearedAt: raw.boardClearedAt') && generatedRuntime.includes('clearLevel()'), 'Explicit board clear is separate from completion history');
check(generatedRuntime.includes('const restoreFull = !!save.completed[levelIndex]') && generatedRuntime.includes('currentLevel().words.map((_,i)=>i)'), 'Legacy completed boards restore every answer');
check(generatedRuntime.includes('if (found.size || save.boardClearedAt[levelIndex]) save.foundWords[levelIndex]'), 'Solved tiles remain saved even after completion');
check(generatedRuntime.includes('completionNext.disabled = false;')&&!generatedRuntime.includes('if(target>=save.unlocked)')&&!generatedRuntime.includes('if(direction>0&&!save.completed[levelIndex])'),'Next always allows adjacent levels without completion gates');
check(index.includes('id="previousLevelButton"')&&index.includes('id="completionNextButton"')&&index.includes('aria-label="Next level">Next</button>'),'Navigation controls start enabled');
check(generatedRuntime.includes('previousLevel.addEventListener("click",()=>navigateLevel(-1))')&&generatedRuntime.includes('completionNext.addEventListener("click",()=>navigateLevel(1))'),'Both navigation buttons use adjacent level navigation');
check(generatedRuntime.includes("if(!wasCompleted)openCompletionVerse();"),'Only first completion opens results automatically');
check(generatedRuntime.includes('statsButton.disabled = false')&&generatedRuntime.includes('statsButton.addEventListener("click"')&&experience.includes('No stats yet'),'Stats available with honest empty state');
check(!generatedRuntime.includes('loadLevel(target);showSavedReview();'),'Navigation never opens results automatically');
check(index.includes('id="clearLevelButton"') && index.includes('aria-controls="clearLevelDialog">Clear</button>'), 'Clear is always visible and enabled');
check(index.includes('Would you like to erase all the words in this puzzle?')&&index.includes('id="clearLevelYes"')&&index.includes('id="clearLevelClose"'),'Clear confirmation offers Yes and Close');
check(read('rewards-ui-v60.js').includes('clear.hidden=false;clear.disabled=false;'),'Clear remains enabled at all levels');
check(serviceWorker.includes('clear-level-v66.css'),'Clear dialog styling cached offline');

check(index.includes('id="completeContent"')&&index.includes('class="fw-complete-footer"'),'Completion reading scrolls separately from persistent controls');
check(read('completion-fit-v69.css').includes('height:100dvh!important')&&read('completion-fit-v69.css').includes('overflow-y:auto!important'),'Completion card fits the current viewport');
check(experience.includes('if(content)content.append(actions)'),'Share and save remain inside the reading scroll area');
check(serviceWorker.includes('completion-fit-v69.css'),'Responsive completion styling cached offline');
check(generatedRuntime.includes('recordReview(save,levelIndex')&&generatedRuntime.includes('faithwords-level-reviewed'),'Last completion stored and read-only revisit event');
check(!experience.includes('Carry this with you')&&index.includes('Scripture · KJV')&&!index.includes('fwNivLink'),'Completion shows KJV text without an external link');
const kjvContext=vm.createContext({window:{}});
for(const asset of ["kjv-passages-a-v78.js","kjv-passages-b-v78.js","kjv-passages-c-v78.js"]){vm.runInContext(read(asset),kjvContext);check(index.includes(asset)&&serviceWorker.includes(asset),'KJV bundle available offline: '+asset);}
check(levels.every(level=>typeof kjvContext.window.FaithWordsKJV[level.verse]==='string'&&kjvContext.window.FaithWordsKJV[level.verse].length>0),'All 300 levels have actual KJV passages');
check(kjvContext.window.FaithWordsKJV['Exodus 20'].split('\n\n').length===26&&kjvContext.window.FaithWordsKJV['Genesis 7'].split('\n\n').length===24,'Full chapter references are complete');
const firstReview={at:1000,stars:3,hintsUsed:0,attemptBonusWords:8};
const lastReview={at:2000,stars:1,hintsUsed:2,attemptBonusWords:1};
check(sandbox.FaithWordsRewardsCore.mergeReviews({0:firstReview},{0:lastReview})[0].stars===1,'Newest completion wins even when rating is lower');
const mapBadgeScope={window:{}};
vm.runInNewContext(read('journey-map-v48.js'),mapBadgeScope);
const sectionComplete=mapBadgeScope.window.FaithWordsJourneyMap.sectionComplete;
const badgeProgress={completed:Object.fromEntries(Array.from({length:9},(_,i)=>[i,true]))};
check(!sectionComplete(badgeProgress,levels,0),'Map badge stays hidden at 9 of 10');
badgeProgress.completed[9]=true;
check(sectionComplete(badgeProgress,levels,0)&&!sectionComplete(badgeProgress,levels,1),'Map badge requires each section to be complete');
badgeProgress.boardClearedAt={0:1};
check(sectionComplete(badgeProgress,levels,0),'Map badge persists after clearing a completed board');
const badgeMapSource=read('journey-map-v48.js');
const badgeMapCSS=read('journey-map-v48.css');
for(let n=0;n<300;n++)check(mapBadgeScope.window.FaithWordsJourneyMap.progressState({completed:{}},levels,n)==='unfinished','Unfinished level '+(n+1)+' shown gray and playable');
check(badgeMapSource.includes("button.type='button';button.disabled=false;")&&!badgeMapSource.includes("if(state!=='locked')")&&badgeMapSource.includes('Tap any stop to play.'),'All 300 map stops accept selection');
check(badgeMapCSS.includes('.journey-stop.unfinished')&&experience.includes('unfinished, playable'),'Both journey selectors distinguish incomplete from completed');
for(let section=0;section<30;section++)check(mapBadgeScope.window.FaithWordsJourneyMap.mapMaxWordLength(levels,section)===Math.max(...levels.slice(section*10,section*10+10).flatMap(l=>l.words.map(w=>w.length))),'Accurate longest answer on map '+(section+1));
check(badgeMapSource.includes('if(finished)map.append(completedBadge(group,end-first));')&&badgeMapSource.includes('heading.append(title,detail);'),'Completed medal belongs inside the map');
check(badgeMapCSS.includes('aspect-ratio:1;border-radius:50%')&&badgeMapCSS.includes('pointer-events:none'),'Medal is circular and does not intercept map gestures');
for(let section=0;section<30;section++)check(['tl','tr','bl','br'].includes(mapBadgeScope.window.FaithWordsJourneyMap.badgeCorner(section)),'Valid medal corner for section '+(section+1));

const monetizationSurface = `${index}\n${experience}`;
for (const forbidden of ['loot box','loot boxes','diamond currency','energy currency']) {
  check(!monetizationSurface.toLowerCase().includes(forbidden), `no disruptive monetization mechanic: ${forbidden}`);
}

console.log(`FaithWords v32 QA: ${passes.length} checks passed.`);
if (failures.length) {
  console.error(`FaithWords v32 QA: ${failures.length} checks failed:`);
  failures.forEach(item => console.error(` - ${item}`));
  process.exit(1);
}

// Sunday week boundary and simplified appearance controls.
if(sandbox.FaithWordsRewardsCore.weekKey('2026-12-27')!=='2026-12-27'||sandbox.FaithWordsRewardsCore.weekKey('2027-01-02')!=='2026-12-27')throw Error('Sunday week boundary');
if(!index.includes('id="darkThemeToggle"')||experience.includes('accessibilityMenuAction')||!index.includes('https://theFFB.com/'))throw Error('Menu simplification');
