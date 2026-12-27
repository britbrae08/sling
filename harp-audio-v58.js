// FaithWords: original, synthesized plucked harp strings. No downloads or music.
(() => {
  'use strict';
  const scale=[60,62,64,67,69,72,74,76,79];
  let context=null, master=null, compressor=null;
  const samples=new Map(), active=new Set();
  let fanfareUntil=0;
  const fanfareVoices=new Set();
  // Reward intensity follows the actual number of letters, not word rarity.
  // The longest currently available rack is nine letters.
  function fanfareProfile(length){
    const letters=Math.max(5,Math.min(12,Math.floor(Number(length)||5)));
    const tier=letters-5;
    return {letters,duration:2000+tier*350,notes:10+tier*3,sparks:18+tier*9,rings:2+tier,spread:1+tier*.12};
  }
  function fanfarePattern(length){
    const p=fanfareProfile(length),tier=p.letters-5;
    const run=[60,64,67,72,76,79,84,88,91,96,91,88,84,79,76,72,76,79,84,88,91,96,91,88];
    const bass=[48,55,60,55,48,52,55,60,55];
    const bassCount=1+tier;
    const chordCount=2+Math.min(3,tier);
    const runCount=p.notes-bassCount-chordCount;
    const ending=.68+tier*.20;
    const pattern=[];
    for(let i=0;i<bassCount;i++)pattern.push([bass[i%bass.length],i*.085,.12,1.4]);
    for(let i=0;i<runCount;i++){
      const when=.04+i*(ending-.12)/Math.max(1,runCount-1);
      pattern.push([run[i%run.length],when,.15+(i%3)*.012,Math.min(1.78,p.duration/1000-when-.025)]);
    }
    for(let i=0;i<chordCount;i++)pattern.push([[72,76,79,84,88][i],ending,.105,Math.min(1.78,p.duration/1000-ending-.025)]);
    return pattern.sort((a,b)=>a[1]-b[1]);
  }

  const enabled=()=>window.FaithWordsPrefs?.sfxEnabled!==false;
  function prepare(){
    if(!enabled())return null;
    try{
      if(!context){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return null;
        context=new Audio();
        master=context.createGain();master.gain.value=.64;
        compressor=context.createDynamicsCompressor();
        compressor.threshold.value=-16;compressor.knee.value=12;compressor.ratio.value=4;
        master.connect(compressor);compressor.connect(context.destination);
      }
      if(context.state==='suspended')context.resume().catch(()=>{});
      return context;
    }catch{return null;}
  }
  function stringSample(midi){
    const style=document.body?.dataset?.fwSound||'classic';
    const custom=window.FaithWordsRewardsCore?.cosmetics.find(c=>c.type==='sound'&&c.id===style)?.sound;
    const [pluckPosition,decayTime,harmonicSlope]=custom||(style==='celtic'?[.16,.75,1.08]:style==='piano'?[.31,.43,1.52]:[.23,.58,1.28]);
    const key=style+':'+midi;
    if(samples.has(key))return samples.get(key);
    const hz=440*2**((midi-69)/12), rate=context.sampleRate;
    const length=Math.round(rate*1.85), buffer=context.createBuffer(1,length,rate);
    const data=buffer.getChannelData(0);
    // A string plucked off-centre: upper harmonics decay faster than the fundamental.
    const partials=[1,2,3,4,5,6,7,8].map(n=>({
      hz:hz*n*Math.sqrt(1+.00009*n*n),
      amp:Math.sin(Math.PI*n*pluckPosition)/n**harmonicSlope,
      decay:Math.max(.065,decayTime/n**.64)*(1-(midi-60)*.009)
    })).filter(p=>p.hz<rate*.45);
    let peak=0, noise=1234567;
    for(let i=0;i<length;i++){
      const t=i/rate;
      let v=0;
      for(const p of partials)v+=p.amp*Math.sin(2*Math.PI*p.hz*t)*Math.exp(-t/p.decay);
      noise=(Math.imul(noise,1664525)+1013904223)|0;
      v+=(noise/2147483648)*.025*Math.exp(-t/.008);
      // Rounded attack and a quiet vibrating soundboard tail.
      v+=.045*Math.sin(2*Math.PI*hz*.501*t)*Math.exp(-t/.28);
      v*=Math.min(1,t/.006)*Math.min(1,(length-i)/(rate*.05));
      data[i]=v;peak=Math.max(peak,Math.abs(v));
    }
    if(peak>0)for(let i=0;i<length;i++)data[i]*=.82/peak;
    samples.set(key,buffer);return buffer;
  }
  function pluck(midi,when,volume,tail=1.5,isFanfare=false){
    const ctx=context;
    if(!ctx||!enabled())return;
    // Cap overlapping strings so rapid swipes never accumulate excessive volume.
    if(active.size>=48){
      const oldest=active.values().next().value;
      try{oldest.stop(ctx.currentTime+.012);}catch{}
      active.delete(oldest);fanfareVoices.delete(oldest);
    }
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=stringSample(midi);
    gain.gain.setValueAtTime(volume,when);
    gain.gain.setValueAtTime(volume,when+Math.max(.03,tail-.13));
    gain.gain.linearRampToValueAtTime(0,when+tail);
    source.connect(gain);gain.connect(master);
    active.add(source);if(isFanfare)fanfareVoices.add(source);
    source.onended=()=>{active.delete(source);fanfareVoices.delete(source);try{source.disconnect();gain.disconnect();}catch{}};
    source.start(when);source.stop(when+tail+.015);
  }
  function play(kind,index=1){
    const ctx=prepare();if(!ctx)return;
    try{
      const at=ctx.currentTime+.009;
      // A final long word already supplies a full celebration; avoid layering two arpeggios.
      if(['complete','rank','achievement'].includes(kind) && at<fanfareUntil)return;
      if(kind==='fanfare'||kind==='brilliant'){
        const length=kind==='brilliant'?Math.max(8,Number(index)||8):Math.max(5,Number(index)||5);
        const profile=fanfareProfile(length),pattern=fanfarePattern(length);
        for(const voice of fanfareVoices){try{voice.stop(ctx.currentTime+.025);}catch{}active.delete(voice);}
        fanfareVoices.clear();
        // Prepare samples before scheduling so first-time high notes don't arrive late.
        for(const [midi] of pattern)stringSample(midi);
        const start=ctx.currentTime+.025;fanfareUntil=start+profile.duration/1000;
        for(const [midi,delay,volume,tail] of pattern)pluck(midi,start+delay,volume,tail,true);
        return;
      }
      const n=Math.max(0,Math.min(scale.length-1,Math.floor(index)-1));
      const patterns={
        select:[[scale[n],0,.135,.54]],
        backtrack:[[scale[n],0,.085,.35]],
        correct:[[60,0,.18,1.08],[64,.09,.16,1.18],[67,.18,.16,1.35]],
        bonus:[[64,0,.17,1.1],[67,.08,.16,1.25],[72,.16,.17,1.4],[76,.25,.125,1.45]],
        // Original ascending harp run, resolving into a bright ringing chord.
        negative:[[55,0,.10,.7],[52,.14,.085,.84]],
        duplicate:[[57,0,.085,.55],[55,.12,.07,.55]],
        hint:[[62,0,.14,.9],[67,.12,.13,1.15]],
        shuffle:[[60,0,.09,.65],[64,.045,.09,.65],[67,.09,.09,.7],[72,.135,.09,.8]],
        complete:[[48,0,.15,1.6],[55,.09,.17,1.6],[60,.18,.17,1.6],[64,.27,.16,1.55],[67,.36,.16,1.5],[72,.45,.17,1.5],[76,.56,.13,1.5]],
        combo:[[67,0,.10,.65],[72,.09,.12,.85],[76,.18,.12,.9]],
        rank:[[48,0,.15,1.6],[60,.12,.18,1.5],[64,.24,.17,1.5],[67,.36,.18,1.4],[72,.48,.18,1.4],[76,.60,.16,1.3],[79,.72,.15,1.2]],
        achievement:[[60,0,.14,1.1],[67,.13,.15,1.2],[72,.26,.16,1.35],[76,.39,.14,1.2]],
        grand:[[48,0,0.15,1.45],[55,0.16,0.15,1.45],[60,0.32,0.15,1.45],[64,0.48,0.11,1.45],[67,0.64,0.11,1.45],[72,0.8,0.11,1.45],[76,0.96,0.11,1.45],[79,1.12,0.11,1.45],[84,1.28,0.11,1.45],[88,1.44,0.11,1.45],[91,1.6,0.11,1.45],[96,1.76,0.11,1.45],[91,1.92,0.11,1.45],[88,2.08,0.11,1.45],[84,2.24,0.11,1.45],[79,2.4,0.11,1.45],[76,2.56,0.11,1.45],[72,2.72,0.11,1.45],[67,2.88,0.11,1.45],[72,3.04,0.11,1.45],[76,3.2,0.11,1.45],[79,3.36,0.11,1.45],[84,3.52,0.11,1.45],[88,3.68,0.11,1.45],[60,4,0.13,0.95],[72,4,0.13,0.95],[76,4,0.13,0.95],[79,4,0.13,0.95],[84,4,0.13,0.95]],
        gentle:[[64,0,.1,.72]]
      };
      for(const [midi,delay,volume,tail] of patterns[kind]||patterns.gentle)pluck(midi,at+delay,volume,tail);
    }catch{/* Audio must never interrupt gameplay. */}
  }
  function silence(){
    for(const source of active){try{source.stop();}catch{}}
    active.clear();fanfareVoices.clear();fanfareUntil=0;
  }
  document.addEventListener('pointerdown',prepare,{capture:true,passive:true});
  document.addEventListener('keydown',prepare,{capture:true,passive:true});
  document.addEventListener('change',event=>{if(event.target?.id==='sfxToggle'&&!enabled())silence();});
  window.FaithWordsHarp=Object.freeze({play,silence,fanfareProfile});
})();
