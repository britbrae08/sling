(() => {
  'use strict';
  // The runtime emits a fresh event even for repeated identical messages.
  window.addEventListener('faithwords-word-feedback',event=>{
    const text=String(event.detail?.text||'').trim();
    let kind='';
    if(/\+\d+\s+HINT POINT/i.test(text))kind='bonus';
    else if(/^[A-Z]{3,}$/.test(text))kind='correct';
    else if(/already found|already counted/i.test(text))kind='duplicate';
    else if(/Not in the dictionary|Words start at 3 letters|Try another word|Need \d+ hint points/i.test(text))kind='negative';
    if(kind)window.FaithWordsHarp?.play(kind);
  });
})();
