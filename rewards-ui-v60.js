/* FaithWords Rewards, collection, challenges and optional Word Rush. */
(()=>{
'use strict';
const R=window.FaithWordsRewardsCore,levels=window.FaithWordsLevels||[];
if(!R||!levels.length)return;
const $=id=>document.getElementById(id),game=()=>window.FaithWordsGame;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(label,fn,cls='fw-reward-button')=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}};
const normal=()=>!['daily','mini','challenge'].includes(window.FaithWordsSessionMode);
function progress(){
 const p=game()?.exportProgress?.()||{};
 if(normal())return p;
 const backup=read('faithWordsSpecialBackupV32',null)?.progress;
 if(!backup)return p;
 return {...backup,rewards:R.merge(backup.rewards,p.rewards,true)};
}
let last=null,seenTrophies=new Set(),lastLevel=null,tab='overview',dialog,body,heading,chip,comboChip,toast,timer,rush=null,rushTimer=null,review=null;
const owned=s=>R.trophies.filter(t=>Number(s[t.metric])>=t.n);
const status=()=>{const p=progress();return {p,r:R.ensure(p),s:R.stats(p,levels)}};
function bar(v,max){const n=el('div','fw-reward-bar');const fill=el('i');fill.style.width=Math.min(100,Math.max(0,100*v/Math.max(1,max)))+'%';n.append(fill);n.setAttribute('aria-label',Math.min(v,max)+' of '+max);return n;}
function panel(title,sub){const section=el('section','fw-reward-panel');section.append(el('h3','',title));if(sub)section.append(el('p','fw-reward-muted',sub));return section;}
function stat(label,value){const node=el('div','fw-reward-stat');node.append(el('strong','',String(value)),el('span','',label));return node;}
function announce(title,subtitle='',kind='reward'){
 if(!toast)return;
 clearTimeout(timer);toast.className='fw-reward-toast '+kind;toast.replaceChildren(el('strong','',title),el('span','',subtitle));toast.hidden=false;
 timer=setTimeout(()=>{toast.hidden=true},kind==='major'?2800:2000);
}
function applyCosmetics(p,s){
 const r=R.ensure(p);
 for(const type of ['wheel','landscape','sound','verse']){
  const selected=R.cosmetics.find(c=>c.type===type&&c.id===r.cosmetics[type]&&R.cosmeticUnlocked(c,s));
  document.body.dataset['fw'+type[0].toUpperCase()+type.slice(1)]=selected?.id||'classic';
  if(Number.isFinite(selected?.hue))document.body.style.setProperty('--fw-'+type+'-hue',String(selected.hue));else document.body.style.removeProperty('--fw-'+type+'-hue');
 }
}
function refresh({silent=false}={}){
 if(!game()?.exportProgress)return;
 const {p,r,s}=status();
 if(chip){chip.textContent=R.ranks[s.rank][0]+' · '+s.xp.toLocaleString()+' XP';chip.title='Open Rewards and ranks';}
 applyCosmetics(p,s);
 const current=owned(s),currentIds=new Set(current.map(t=>t.id));
 if(last&&!silent&&normal()&&s.xp>last.xp){
  if(s.rank>last.rank){announce('Rank achieved: '+R.ranks[s.rank][0],'New profile emblem and collection rewards','major');window.FaithWordsHarp?.play('rank');}
  else if(R.cosmetics.some(c=>!R.cosmeticUnlocked(c,last)&&R.cosmeticUnlocked(c,s))){const newItems=R.cosmetics.filter(c=>!R.cosmeticUnlocked(c,last)&&R.cosmeticUnlocked(c,s));announce('Collection unlocked: '+newItems[0].label,newItems.length>1?'+'+(newItems.length-1)+' more rewards':'Find it in Collection','major');window.FaithWordsHarp?.play('achievement');}
  else {const newOnes=current.filter(t=>!seenTrophies.has(t.id));if(newOnes.length){announce('Trophy unlocked: '+newOnes[0].name,newOnes.length>1?'+'+(newOnes.length-1)+' more trophies':'Added to your trophy room','major');window.FaithWordsHarp?.play('achievement');}}
 }
 last=s;seenTrophies=currentIds;
 const index=game()?.getCurrentLevelIndex?.();
 if(index!==lastLevel){lastLevel=index;if(comboChip){comboChip.hidden=true;comboChip.textContent='';}}
 if(comboChip){
  const c=normal()?(r.attempts?.[index]?.c||0):0;
  comboChip.hidden=c<2;comboChip.textContent=c+' WORD COMBO';
 }
 if(dialog?.open&&tab!=='rush'&&tab!=='friends')render();
 checkGrand(p);
}
function closeMenu(){const menu=$('audioMenu');if(menu?.classList.contains('open')){$('menuButton')?.click();}}
function open(which='overview'){if(!dialog)return;closeMenu();tab=which;if(!dialog.open){try{dialog.showModal()}catch{dialog.setAttribute('open','')}}if(tab==='friends'){leaderboard=null;loadLeaderboard();}else render();}
function changeTab(which){if(rush&&which!=='rush')finishRush('Run ended');tab=which;if(tab==='friends'){leaderboard=null;loadLeaderboard();}else render();}
// All 300 normal journey levels are required; daily modes never qualify.
const certificate='grand-prize-certificate-v74.svg',trophy='grand-prize-trophy-v74.svg';
const dateLabel=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}):''};
function prizeImage(src,alt,cls){const img=el('img',cls);img.src=src;img.alt=alt;return img;}
function grandProgress(p){
 const n=R.grandCount(p),card=panel('Journey to Level 300',n+' / 300 levels completed');
 const progress=bar(n,300);progress.classList.add('fw-grand-progress');progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Completed journey levels');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','300');progress.setAttribute('aria-valuenow',String(n));
 card.append(progress,el('p','fw-reward-muted',n===300?'100% · Journey complete':(n/3).toFixed(1)+'% · '+(300-n)+' levels remaining'));return card;
}
function grandAchievement(p){
 if(R.grandCount(p)!==300||!p.rewards?.grandPrize?.at)return null;
 const card=panel('Grand Prize · 300 levels complete','Achieved '+dateLabel(p.rewards.grandPrize.at));
 card.classList.add('fw-grand-achievement');
 const frame=el('div','fw-grand-frame');frame.append(prizeImage(certificate,'FaithWords Grand Prize Certificate — 300 levels complete','fw-grand-cert'),el('div','fw-grand-shimmer'));
 card.append(frame,prizeImage(trophy,'Grand Prize trophy','fw-grand-trophy'),el('p','fw-grand-honor','Grand Prize Winner · Master of the Journey'));
 return card;
}
let grandShowing=false;
function showGrandPrize(){
 if(grandShowing)return;
 grandShowing=true;
 const overlay=el('dialog','fw-grand-reveal');
 overlay.setAttribute('aria-label','Congratulations! You completed all 300 levels of FaithWords.');
 const stage=el('div','fw-grand-stage');
 stage.append(el('h2','','Congratulations!'),prizeImage(trophy,'Grand Prize trophy','fw-grand-reveal-trophy'),prizeImage(certificate,'FaithWords Grand Prize Certificate','fw-grand-reveal-cert'),el('p','','All 300 levels complete'));
 const rays=el('div','fw-grand-rays');rays.setAttribute('aria-hidden','true');overlay.append(rays);
 for(let i=0;i<48;i++){const spark=el('i','fw-grand-star');spark.style.setProperty('--x',((i*37)%101)+'%');spark.style.setProperty('--y',((i*61+11)%101)+'%');spark.style.setProperty('--d',(i%9)*.23+'s');spark.style.setProperty('--size',(6+i%5*3)+'px');overlay.append(spark)}
 overlay.append(stage);document.body.append(overlay);
 let endTimer,fadeTimer;
 const close=()=>{clearTimeout(endTimer);clearTimeout(fadeTimer);overlay.remove();grandShowing=false;};
 overlay.addEventListener('cancel',e=>{e.preventDefault();close()});overlay.addEventListener('close',close,{once:true});
 try{overlay.showModal()}catch{overlay.setAttribute('open','')}
 window.FaithWordsWordFanfare?.clear();
 window.FaithWordsHarp?.play('grand');
 fadeTimer=setTimeout(()=>overlay.classList.add('fw-grand-exit'),7000);
 endTimer=setTimeout(close,7600);
}
let prizeUpdating=false;
function checkGrand(p){
 if(prizeUpdating||grandShowing||!normal()||R.grandCount(p)!==300||p.rewards?.grandPrize?.seen)return;
 // Persist the one-time flag before displaying to prevent a reload/replay from duplicating it.
 prizeUpdating=true;
 try{
  const award=R.awardGrandPrize(p);
  if(award&&game()?.updateRewards?.(r=>{r.grandPrize={...award,seen:true}}))showGrandPrize();
 }finally{prizeUpdating=false;}
}

function overview(p,r,s){
 body.append(grandProgress(p));
 const rank=R.ranks[s.rank],next=R.ranks[s.rank+1];
 const card=panel('✦ '+rank[0],s.xp.toLocaleString()+' lifetime XP');
 card.append(bar(s.xp-rank[1],next?next[1]-rank[1]:1),el('p','fw-reward-muted',next?(next[1]-s.xp).toLocaleString()+' XP to '+next[0]:'Highest rank reached'));
 const grid=el('div','fw-reward-grid');for(const [label,value] of [['Levels',s.completed+'/'+levels.length],['Stars',s.stars],['Words',s.words],['Brilliant',s.brilliant],['Bonus words',s.bonus],['Best combo',s.combo],['Trophies',owned(s).length+'/'+R.trophies.length],['Journeys',s.sections+'/'+Math.ceil(levels.length/10)]])grid.append(stat(label,value));card.append(grid);body.append(card);
 const rankList=panel('Journey ranks','Ranks celebrate word-game mastery, not spiritual maturity.');
 R.ranks.forEach(([name,xp],i)=>{const row=el('div','fw-reward-row');row.append(el('span','',i<=s.rank?'✦ '+name:'◇ '+name),el('strong','',xp.toLocaleString()+' XP'));rankList.append(row)});body.append(rankList);
 const guide=panel('Word mastery','Every new accepted answer builds your lifetime collection. Replay levels to improve stars.');
 for(const [name,example] of [['Good Word','3–4 letters'],['Excellent','5 letters'],['Amazing','6–7 letters'],['Magnificent','8+ letters'],['Brilliant','Rare 8+ letter words in the puzzle collection']]){const row=el('div','fw-reward-row');row.append(el('strong','',name),el('span','fw-reward-muted',example));guide.append(row)}
 guide.append(el('p','fw-reward-muted','Earn 1 XP per letter, +6 for Brilliant Words, combo milestones, 30 XP per completed level, extra XP for stars, and fixed challenge rewards. Repeating an already credited answer does not earn its word XP again.'));body.append(guide);
}
function trophyRoom(s){
 const p=progress();body.append(grandProgress(p));const prize=grandAchievement(p);if(prize)body.append(prize);
 const earned=new Set(owned(s).map(t=>t.id)),card=panel('Trophy room',earned.size+' of '+R.trophies.length+' collected');
 const grid=el('div','fw-trophy-grid');
 for(const t of R.trophies){const ok=earned.has(t.id),tile=el('div','fw-trophy'+(ok?' earned':'')),icon=el('div','fw-trophy-medal',ok?t.icon:'◇');
 tile.append(icon,el('strong','',t.secret&&!ok?'Secret award':t.name),el('small','',ok?'Earned':t.secret?'Discover a hidden milestone':Math.min(s[t.metric]||0,t.n)+' / '+t.n));if(!ok&&!t.secret)tile.append(bar(s[t.metric]||0,t.n));grid.append(tile);}
 card.append(grid);body.append(card);
}
function challengePage(r,s){
 const st=R.streak(r),card=panel('☀ '+st.count+'-day streak','A day of grace bridges one missed day. Your lifetime achievements are never lost.');
 const week=R.weekKey(R.dayKey()),days=el('div','fw-week');
 for(let i=0;i<7;i++){const key=R.shiftDay(week,i),d=el('div','fw-day'+(r.days[key]?' done':''));d.append(el('small','','SMTWTFS'[i]),el('strong','',r.days[key]?'✓':'·'));days.append(d)}card.append(days);body.append(card);
 for(const weekly of [false,true]){const p=panel(weekly?'Weekly challenges':'Daily challenges',weekly?'Resets each Sunday':'Resets at local midnight');for(const c of R.challenges(r,R.dayKey(),weekly)){const row=el('div','fw-challenge');row.append(el('strong','',c.name),el('span','fw-reward-muted',Math.min(c.value,c.goal)+'/'+c.goal+' · '+(c.value>=c.goal?'✓ Earned ':'+')+c.xp+' XP'),bar(c.value,c.goal));p.append(row)}body.append(p)}
 const daily=panel('Daily FaithWords & Mini','Complete either daily puzzle for additional XP.');
 daily.append(el('p','',r.days[R.dayKey()]?.d?'✓ Daily complete':'Daily puzzle · +25 XP'),el('p','',r.days[R.dayKey()]?.m?'✓ Mini complete':'Daily Mini · +15 XP'));
 const launch=type=>{
  try{
   if(window.FaithWordsDaily?.play(type)){dialog.close();refresh({silent:true});return;}
  }catch(error){console.error('FaithWords daily launch',error);}
  const old=daily.querySelector('.fw-daily-error');old?.remove();daily.append(el('p','fw-daily-error','Unable to open this puzzle. Please reopen FaithWords and try again.'));
 };
 daily.append(button('Play Daily FaithWords',()=>launch('daily')),button('Play Daily Mini',()=>launch('mini')));body.append(daily);
}
// Show all earned items, plus exactly the next reward in each category.
function collectionItems(type,s){
 const items=R.cosmetics.filter(c=>c.type===type).sort((a,b)=>a.level-b.level);
 const unlocked=items.filter(c=>R.cosmeticUnlocked(c,s));
 const next=items.find(c=>!R.cosmeticUnlocked(c,s));
 return next?[...unlocked,next]:unlocked;
}
function stylesPage(r,s){
 for(const type of ['wheel','landscape','sound','verse']){
  const all=R.cosmetics.filter(c=>c.type===type),count=all.filter(c=>R.cosmeticUnlocked(c,s)).length;
  const p=panel({wheel:'Letter-wheel styles',landscape:'Landscape palettes',sound:'Sound collections',verse:'Scripture designs'}[type],count+' / '+all.length+' collected · '+(type==='sound'?'Original instrument-inspired sounds':'Light and dark editions'));
  const grid=el('div','fw-cosmetic-grid');
  for(const item of collectionItems(type,s)){
   const unlocked=R.cosmeticUnlocked(item,s),selected=(r.cosmetics[type]||'classic')===item.id;
   const tile=button(item.label,()=>{
    if(!unlocked)return;
    if(!normal()){announce('Return to journey','Change your collection styles from the main journey');return}
    game()?.updateRewards?.(v=>{v.cosmetics[type]=item.id});if(type==='sound')window.FaithWordsHarp?.play('correct');render();
   },'fw-cosmetic');
   tile.dataset.preview=item.id;tile.dataset.skinType=type;
   if(Number.isFinite(item.hue)){tile.classList.add('fw-cosmetic-color');tile.style.setProperty('--fw-preview-hue',String(item.hue));}
   tile.setAttribute('aria-pressed',String(selected&&unlocked));tile.disabled=!unlocked;
   if(unlocked)tile.append(el('small','',selected?'✓ Equipped':'Equip'));
   else{
    const remaining=Math.max(0,item.level-s.completed);
    const legacy=Number.isInteger(item.rank)?' or reach '+R.ranks[item.rank][0]+' ('+R.ranks[item.rank][1].toLocaleString()+' XP)':'';
    tile.classList.add('fw-cosmetic-next');
    tile.append(el('small','fw-collection-locked','🔒 NEXT UNLOCK'),el('small','fw-collection-requirement','Complete '+item.level+' journey level'+(item.level===1?'':'s')+legacy),bar(s.completed,item.level),el('small','fw-collection-remaining',remaining+' level'+(remaining===1?'':'s')+' to go'));
    tile.setAttribute('aria-label',item.label+', locked. Complete '+item.level+' journey levels'+legacy+'. '+remaining+' levels remaining.');
   }
   grid.append(tile);
  }
  p.append(grid);if(count===all.length)p.append(el('p','fw-collection-complete','✓ Collection complete'));body.append(p);
 }
}
const wordSet=new Set(levels.flatMap(l=>l.words||[]));for(const w of window.FaithWordsLexicon?.accepted||[])wordSet.add(w);
const canSpell=(word,rack)=>{const a=[...rack];for(const c of word){const i=a.indexOf(c);if(i<0)return false;a.splice(i,1);}return true;};
const modes={'3':'3-Minute Rush','5':'5-Minute Rush',survival:'Survival'};
function shuffleRushRack(source,previous='',random=Math.random){
 const rack=String(source||'').toUpperCase();
 const excluded=value=>value===rack||value===previous||wordSet.has(value);
 // Fisher-Yates, preserving repeated letters. Reject actual full-length words.
 for(let n=0;n<48;n++){
  const a=[...rack];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  const candidate=a.join('');if(!excluded(candidate))return candidate;
 }
 // Deterministic swaps guarantee a scrambled result if random attempts fail.
 let fallback='';
 for(let i=0;i<rack.length;i++)for(let j=i+1;j<rack.length;j++){
  const a=[...rack];[a[i],a[j]]=[a[j],a[i]];const candidate=a.join('');
  if(candidate!==rack&&!fallback)fallback=candidate;
  if(!excluded(candidate))return candidate;
 }
 return fallback||rack;
}
let previousRushRack='';
function rushRack(n){
 const i=Math.min(levels.length-1,4+n*7);
 const result=shuffleRushRack(levels[i].letters,previousRushRack);
 previousRushRack=result;return result;
}
function startRush(mode){
 if(!normal()){announce('Return to journey','Word Rush keeps your main journey separate');return}
 rush={mode,start:Date.now(),deadline:mode==='survival'?Infinity:Date.now()+Number(mode)*60000,score:0,mistakes:0,stage:0,used:new Set(),rack:rushRack(0),selected:[],onRack:0,message:'Find words of three letters or more.'};tab='rush';render();clearInterval(rushTimer);rushTimer=setInterval(tickRush,200);
}
function tickRush(){if(!rush)return;if(Date.now()>=rush.deadline){finishRush('Time is up');return}const clock=$('fwRushClock');if(clock)clock.textContent=rush.mode==='survival'?'Mistakes '+rush.mistakes+'/3':Math.max(0,Math.ceil((rush.deadline-Date.now())/1000))+' seconds';}
function submitRush(raw){
 if(!rush)return;
 if(Date.now()>=rush.deadline){finishRush('Time is up');return}
 const word=String(raw).trim().toUpperCase();
 if(!/^[A-Z]{3,}$/.test(word)||!canSpell(word,rush.rack)||!wordSet.has(word)){
  rush.mistakes++;rush.message='Not in the Rush word list.';window.FaithWordsHarp?.play('negative');if(rush.mode==='survival'&&rush.mistakes>=3){finishRush('Three mistakes');return}
 }else if(rush.used.has(word)){rush.message='Already found in this run.';window.FaithWordsHarp?.play('duplicate');}
 else{rush.used.add(word);rush.score++;rush.onRack++;rush.message=word+' ✓';if(word.length>=5){if(!window.FaithWordsWordFanfare?.celebrate(word,{rush:true}))window.FaithWordsHarp?.play('fanfare',word.length);}else window.FaithWordsHarp?.play('correct');if(rush.onRack>=4){rush.stage++;rush.rack=rushRack(rush.stage);rush.onRack=0;rush.message=word+' ✓ · New rack!';}}
 rush.selected=[];render();
}
let rushResult=null;
function finishRush(reason){
 if(!rush)return;
 const result=rush;rush=null;window.FaithWordsWordFanfare?.clear();clearInterval(rushTimer);const prior=R.ensure(progress()).rush[result.mode]||0;
 game()?.updateRewards?.(r=>{r.rush[result.mode]=Math.max(r.rush[result.mode]||0,result.score)});
 rushResult={mode:result.mode,score:result.score,best:Math.max(prior,result.score),record:result.score>prior,reason};if(tab==='rush'&&dialog?.open)render();if(rushResult.record)window.FaithWordsHarp?.play('achievement');
}
function rushPage(r){
 if(!rush){const p=panel('Word Rush','Optional timed and survival challenges. Your main journey and hint points are unaffected. Rush accepts words from the local FaithWords dictionary.');
 if(rushResult)p.append(el('h3','',rushResult.record?'New personal record!':rushResult.reason),el('p','',rushResult.score+' words · Best '+rushResult.best));
 for(const [id,label] of Object.entries(modes)){const row=el('div','fw-reward-row');row.append(el('span','',label+' · Best '+(r.rush[id]||0)),button('Play',()=>startRush(id)));p.append(row)}
 body.append(p);return}
 const p=panel(modes[rush.mode],'Rack '+(rush.stage+1)+' · '+rush.score+' words');const clock=el('strong','');clock.id='fwRushClock';p.append(clock);
 const rack=el('div','fw-rush-rack');
 [...rush.rack].forEach((ch,i)=>{const b=button(ch,()=>{if(rush.selected.includes(i))return;rush.selected.push(i);input.value=rush.selected.map(n=>rush.rack[n]).join('');b.disabled=true;},'fw-rush-letter');rack.append(b)});p.append(rack);
 const form=el('form','fw-rush-form'),input=el('input','');input.type='text';input.autocomplete='off';input.autocapitalize='characters';input.maxLength=rush.rack.length;input.placeholder='Type a word or tap letters';input.setAttribute('aria-label','Rush word');const submit=el('button','fw-reward-button','Submit');submit.type='submit';form.append(input,submit);form.addEventListener('submit',e=>{e.preventDefault();submitRush(input.value)});p.append(form,el('p','fw-reward-muted',rush.message));
 const controls=el('div','fw-reward-row');controls.append(button('Clear',()=>{rush.selected=[];render()}),button('Next rack',()=>{rush.stage++;rush.rack=rushRack(rush.stage);rush.selected=[];rush.onRack=0;render()}),button('End run',()=>finishRush('Run ended')));p.append(controls);body.append(p);tickRush();
}
// Real shared leaderboard. Names are chosen by players, never taken from Google.
let leaderboard=null,leaderboardRequest=0,leaderboardLoading=false,leaderboardError='',leaderboardSignedOut=false;
async function loadLeaderboard(op='list',value={}){
 const request=++leaderboardRequest;
 leaderboardLoading=true;leaderboardError='';leaderboardSignedOut=false;
 if(dialog?.open&&tab==='friends')render();
 try{
  const response=await fetch('/sling/auth/leaderboard',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...value})});
  const data=await response.json();
  if(request!==leaderboardRequest)return;
  if(response.status===401){leaderboard=null;leaderboardSignedOut=true;return;}
  if(!response.ok)throw Error(data.error||'Leaderboard is temporarily unavailable.');
  leaderboard=data;
 }catch(error){if(request===leaderboardRequest)leaderboardError=error.message||'Could not load leaderboard.';}
 finally{if(request===leaderboardRequest){leaderboardLoading=false;if(dialog?.open&&tab==='friends')render();}}
}
function friendsPage(){
 const p=panel('Leaderboard','Ranked by lifetime XP. Only your chosen display name, points and rank are visible to other signed-in players.');
 if(leaderboardSignedOut){
  p.append(el('p','','Sign in with Google to join and see the leaderboard.'));
  p.append(button('Sign in with Google',()=>{dialog.close();const renew=$('googleRenewButton');if(renew&&!renew.hidden)renew.click();else if(!$('googleAuthButton')?.classList.contains('connected'))$('googleAuthButton')?.click();else $('menuButton')?.click()}));
  body.append(p);return;
 }
 if(leaderboardError){p.append(el('p','fw-leaderboard-error',leaderboardError),button('Retry',()=>loadLeaderboard()));}
 if(leaderboardLoading&&!leaderboard){p.append(el('p','fw-reward-muted','Loading leaderboard…'));body.append(p);return;}
 if(!leaderboard){body.append(p);return;}
 const form=el('form','fw-leaderboard-form'),name=el('input','');
 name.placeholder='Choose your display name';name.setAttribute('aria-label','Leaderboard display name');name.maxLength=30;name.required=true;name.autocomplete='off';name.value=leaderboard.name||'';
 const save=el('button','fw-reward-button',leaderboard.name?'Save name':'Join leaderboard');save.type='submit';save.disabled=leaderboardLoading;
 form.append(name,save);
 form.addEventListener('submit',e=>{e.preventDefault();const chosen=name.value.trim();if(chosen)loadLeaderboard('name',{name:chosen});});
 p.append(form);
 if(!leaderboard.name)p.append(el('p','fw-reward-muted','Choose a name to appear on the leaderboard. Your Google name and email are never published.'));
 const table=el('table','fw-leaderboard-table');table.setAttribute('aria-label','Global FaithWords leaderboard');
 const thead=el('thead'),tr=el('tr');for(const label of ['Rank','Name','Points']){const th=el('th','',label);th.scope='col';tr.append(th)}thead.append(tr);table.append(thead);
 const tbody=el('tbody');
 for(const row of leaderboard.rows||[]){const tr=el('tr'),name=el('td','',String(row.name));if(row.grandPrizeAwardedAt&&dateLabel(row.grandPrizeAwardedAt)){const award=el('div','fw-grand-leaderboard');award.append(prizeImage(certificate,'Grand Prize certificate','fw-grand-mini'),el('small','','Achieved '+dateLabel(row.grandPrizeAwardedAt)));name.append(award);}tr.append(el('td','',String(row.rank)),name,el('td','',Number(row.points).toLocaleString()));tbody.append(tr)}
 table.append(tbody);p.append(table);
 if(!leaderboard.rows?.length)p.append(el('p','fw-reward-muted','No players have chosen a display name yet.'));
 const controls=el('div','fw-reward-row');
 const refresh=button('Refresh',()=>loadLeaderboard('list',{offset:leaderboard.offset||0}));refresh.disabled=leaderboardLoading;controls.append(refresh);
 if(leaderboard.offset>0)controls.append(button('Previous',()=>loadLeaderboard('list',{offset:Math.max(0,leaderboard.offset-100)})));
 if(leaderboard.more)controls.append(button('Next',()=>loadLeaderboard('list',{offset:leaderboard.offset+100})));
 p.append(controls);
 body.append(p);
}
function render(){
 if(!body)return;
 const {p,r,s}=status();heading.textContent='FaithWords Rewards';
 for(const b of dialog.querySelectorAll('[data-reward-tab]'))b.setAttribute('aria-pressed',String(b.dataset.rewardTab===tab));
 body.replaceChildren();
 if(tab==='overview')overview(p,r,s);else if(tab==='trophies')trophyRoom(s);else if(tab==='challenges')challengePage(r,s);else if(tab==='styles')stylesPage(r,s);else if(tab==='rush')rushPage(r);else friendsPage();
}
// The clear action is only available for the current, permanently completed journey level.
function installBoardClear(){
 const clear=$('clearLevelButton'),popup=$('clearLevelDialog'),yes=$('clearLevelYes'),close=$('clearLevelClose');
 if(!clear||!popup||!yes||!close)return;
 let target=null;
 function eligible(){
  const g=game(),index=g?.getCurrentLevelIndex?.();
  return normal()&&Number.isInteger(index)&&!!g.exportProgress()?.completed?.[index]?index:null;
 }
 function update(){
  const index=eligible();
  clear.hidden=false;clear.disabled=index===null;
  if(popup.open&&target!==index)popup.close();
 }
 clear.addEventListener('click',()=>{
  target=eligible();if(target===null)return;
  if(!popup.open)popup.showModal();
 });
 close.addEventListener('click',()=>popup.close());
 yes.addEventListener('click',()=>{
  const index=eligible();
  // Prevent a delayed confirmation from clearing a different level.
  if(target===null||index!==target){popup.close();return;}
  popup.close();
  game()?.clearLevel?.();
  update();
 });
 popup.addEventListener('close',()=>{target=null;});
 window.addEventListener('faithwords-progress-changed',update);
 window.addEventListener('faithwords-level-completed',update);
 window.addEventListener('faithwords-mode-changed',update);
 update();
}

function install(){
 if(dialog)return;
 dialog=el('dialog','fw-reward-dialog');dialog.id='fwRewardDialog';heading=el('h2','','FaithWords Rewards');heading.id='fwRewardsTitle';dialog.setAttribute('aria-labelledby',heading.id);
 const header=el('header','fw-reward-header');header.append(heading,button('Close',()=>{if(rush)finishRush('Run ended');dialog.close()}));
 const nav=el('nav','fw-reward-nav');
 for(const [id,label] of [['overview','My journey'],['trophies','Trophies'],['challenges','Challenges'],['styles','Collection'],['rush','Word Rush'],['friends','Leaderboard']]){const b=button(label,()=>changeTab(id));b.dataset.rewardTab=id;nav.append(b)}
 body=el('div','fw-reward-body');dialog.append(header,nav,body);document.body.append(dialog);
 dialog.addEventListener('cancel',()=>{if(rush)finishRush('Run ended')});dialog.addEventListener('close',()=>{if(rush)finishRush('Run ended')});
 chip=button('Rewards',()=>open(),'fw-reward-chip');chip.id='fwRewardChip';
 const titleStack=document.querySelector('.topbar > div:first-child');titleStack?.classList.add('fw-title-stack');titleStack?.append(chip);
 comboChip=el('span','fw-combo-chip');comboChip.id='fwComboChip';comboChip.hidden=true;document.querySelector('.scene')?.append(comboChip);
 toast=el('div','fw-reward-toast');toast.hidden=true;toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');document.body.append(toast);
 const menu=$('audioMenu');const item=button('✦ Rewards, trophies & Word Rush',()=>open(),'experience-menu-action wide fw-reward-menu');$('levelsButton')?.insertAdjacentElement('afterend',item);
 installBoardClear();
 refresh({silent:true});
}
window.addEventListener('faithwords-progress-changed',()=>refresh());
window.addEventListener('faithwords-mode-changed',()=>refresh({silent:true}));
window.addEventListener('faithwords-reward-event',e=>{
 const d=e.detail||{};if(!normal())return;
 if(['word','bonus'].includes(d.type)){
  const name=R.classify(d.word,levels),n=d.attempt?.c||0;
  if([3,5,10,20].includes(n)){announce(n+' WORD COMBO',({3:'On a roll!',5:'Wonderful!',10:'Unstoppable!',20:'Masterful!'})[n]);if(d.word.length<5)window.FaithWordsHarp?.play('combo');}
  if(d.word.length<5&&comboChip){comboChip.textContent=name+' · '+n+' combo';comboChip.hidden=false;}
  if(comboChip&&n>=2){comboChip.textContent=n+' WORD COMBO';comboChip.hidden=false;}
 }else if(d.type==='invalid'&&comboChip){comboChip.hidden=true;}
});
window.addEventListener('faithwords-level-completed',e=>{
 const d=e.detail||{};if(!d.stars)return;
 if(d.sectionDone)announce('Journey section complete!','+50 XP'+(d.sectionBonus?' · +'+d.sectionBonus+' Hint Points':''),'major');
 if(d.stars===3&&!d.sectionDone)announce('★ ★ ★  Outstanding!','Perfect level · no hints or invalid guesses');
});
function ready(n=0){if(game()?.exportProgress)install();else if(n<160)setTimeout(()=>ready(n+1),50);}
window.FaithWordsRewardsUI={open,refresh};ready();
})();
