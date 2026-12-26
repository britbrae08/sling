(() => {
  'use strict';
  const label = document.getElementById('levelLabel');
  if (!label) return;
  // Sky, horizon, distant ridge, middle ridge, foreground, water, sunlight.
  const palettes = [
    ['#a9d8e5','#fae6be','#b5c9aa','#88af87','#5f916f','#97caca','#fff2ca'],
    ['#adcfc9','#edf0d5','#a0bcb2','#729889','#466f68','#8ebcb6','#fff1c6'],
    ['#d5c4df','#ffe1c5','#cbb3a3','#cba183','#ac816b','#b9c9cb','#fff0c4'],
    ['#acd9e4','#e9edda','#a7c6c1','#80b0ac','#628f88','#80bdcc','#fff4d1'],
    ['#b8b8d7','#ead5d9','#b4b2cd','#8b97b5','#667e9b','#9cbbcb','#fff0de'],
    ['#b7dcd8','#f5ebcb','#b7caaa','#91ae80','#6d946f','#9bc3b5','#fff6d2'],
    ['#b9d9ee','#eff0e9','#b6c5d3','#90a9bd','#718d9f','#a7cbd8','#fff8dc'],
    ['#e0c6ca','#f5dfbd','#cabaa0','#b8a77f','#909267','#aac4bb','#fff0c9'],
    ['#beddd6','#f5efd9','#b7cbbb','#8bab9c','#638a81','#94c6c3','#fff3d3'],
    ['#b7bbd7','#f0d8d0','#c1b9ce','#9b9fb8','#777f9c','#abbad2','#fff0d1']
  ];
  const style = document.createElement('style');
  style.textContent = `body::before{inset:-9px!important;background-image:var(--level-landscape)!important;background-size:cover!important;background-position:center!important;filter:blur(2.5px)!important;transform:none!important;transition:opacity .8s ease!important}body::after{background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(246,243,225,.06) 55%,rgba(22,43,40,.12))!important}`;
  document.head.append(style);
  let previous = 0;
  function draw() {
    const level = Number(label.textContent.match(/\d+/)?.[0]) || 1;
    if (level === previous) return;
    previous = level;
    const biome = Math.floor((level - 1) / 10) % palettes.length;
    const [sky,horizon,far,mid,near,water,sun] = palettes[biome];
    let seed = level * 7919;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const mountain = [4,6,9].includes(biome);
    const lake = [3,6,8,9].includes(biome);
    const desert = biome === 2;
    const ridge = (y, color, jagged = false) => {
      let d = `M-100 ${y}`;
      for(let x=0;x<=1300;x+=200){
        const yy = Math.round(y-70-rand()*(jagged?180:95));
        d += jagged ? ` L${x} ${yy} L${x+90} ${y-40}` : ` Q${x-80} ${yy-60} ${x+100} ${yy}`;
      }
      return `<path d="${d} L1400 1700 L-100 1700Z" fill="${color}"/>`;
    };
    let scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1600"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${horizon}"/></linearGradient><linearGradient id="mist" x2="0" y2="1"><stop stop-color="${horizon}" stop-opacity="0"/><stop offset=".5" stop-color="${horizon}" stop-opacity=".35"/><stop offset="1" stop-color="${horizon}" stop-opacity="0"/></linearGradient></defs><path fill="url(#sky)" d="M0 0H1200V1600H0Z"/><circle cx="${250+Math.round(rand()*700)}" cy="${240+Math.round(rand()*100)}" r="65" fill="${sun}" opacity=".85"/>`;
    for(let i=0;i<5;i++){
      const x=Math.round(rand()*1200),y=220+Math.round(rand()*270);
      scene+=`<g fill="#fffaf1" opacity=".42" transform="translate(${x} ${y})"><ellipse rx="100" ry="23"/><ellipse cx="-25" cy="-15" rx="45" ry="28"/><ellipse cx="30" cy="-8" rx="55" ry="26"/></g>`;
    }
    scene+=ridge(790,far,mountain)+ridge(980,mid,mountain);
    scene+='<path fill="url(#mist)" d="M0 710H1200V1080H0Z"/>';
    if(lake){
      scene+=`<path d="M0 970Q600 930 1200 980V1600H0Z" fill="${water}"/>`;
      for(let i=0;i<9;i++){const x=100+rand()*900,y=1030+i*54;scene+=`<path d="M${x} ${y}h${80+rand()*140}" stroke="#edf6e9" stroke-width="5" stroke-linecap="round" opacity=".24"/>`;}
      scene+=`<path d="M0 1050Q210 1030 260 1210T430 1600H0Z M1200 1110Q970 1190 1020 1400L900 1600H1200Z" fill="${near}"/>`;
    }else{
      scene+=ridge(1240,near);
      scene+=`<path d="M${480+rand()*180} 1030Q380 1160 650 1310T490 1600H790Q940 1360 690 1260T${540+rand()*150} 1030Z" fill="${desert?'#e8c7a0':'#d5d3ae'}" opacity=".6"/>`;
    }
    if(!desert){
      for(let i=0;i<12;i++){
        const x=i<6?rand()*270:930+rand()*270,y=1030+rand()*300,s=.45+rand()*.55;
        scene+=`<g transform="translate(${x} ${y}) scale(${s})" fill="${near}"><path d="M-6 0h12v75H-6Z" fill="#697b69"/>${biome===1||mountain?'<path d="M0-125L-55-20H-35L-68 35H68L35-20H55Z"/>':'<ellipse cy="-40" rx="51" ry="64"/><circle cx="-32" cy="-12" r="32"/><circle cx="30" cy="-20" r="38"/>'}</g>`;
      }
    }
    scene+='</svg>';
    document.body.style.setProperty('--level-landscape', `url("data:image/svg+xml,${encodeURIComponent(scene)}")`);
  }
  new MutationObserver(draw).observe(label,{childList:true,subtree:true,characterData:true});
  draw();
})();
