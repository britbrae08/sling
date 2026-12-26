(() => {
  'use strict';

  const viewport = document.getElementById('crosswordViewport');
  const board = document.getElementById('crossword');
  const levelLabel = document.getElementById('levelLabel');
  if (!viewport || !board) return;

  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;
  let activePointer = null;
  let dragDistance = 0;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let recenterAnimation = null;

  viewport.setAttribute('aria-label', 'Crossword puzzle background. Drag with one finger anywhere on the open game background to move the puzzle. Double tap the background to center the puzzle.');

  const wheel = document.getElementById('letterWheel');
  const scene = document.querySelector('.scene');
  const readout = document.querySelector('.word-readout-wrap');
  let layoutFrame=0;
  function reserveBoard(){
    layoutFrame=0;
    if(!wheel||!scene)return;
    const root=document.documentElement;
    const w=wheel.getBoundingClientRect(),s=scene.getBoundingClientRect();
    if(!w.width||!s.height)return;
    const height=document.documentElement.clientHeight||window.innerHeight;
    // Reserve the actual wheel dimensions, not a breakpoint guess.
    const top=Math.ceil(s.bottom+5);
    const clear=document.getElementById('clearLevelButton');
    const clearTop=clear&&!clear.hidden?clear.getBoundingClientRect().top:w.top;
    const bottom=Math.max(0,Math.ceil(height-Math.min(w.top,clearTop)+8));
    root.style.setProperty('--fw-measured-board-top',top+'px');
    root.style.setProperty('--fw-measured-board-bottom',bottom+'px');
    root.style.setProperty('--fw-wheel-clearance',Math.max(0,Math.ceil(height-w.top))+'px');
    const toolbar=document.querySelector('.puzzle-toolbar')?.getBoundingClientRect();
    if(toolbar)root.style.setProperty('--fw-mode-top',Math.ceil(toolbar.bottom+3)+'px');
    const cols=Number(board.style.gridTemplateColumns.match(/repeat\((\d+),/)?.[1])||1;
    const rows=Number(board.style.gridTemplateRows.match(/repeat\((\d+),/)?.[1])||1;
    const style=getComputedStyle(board);
    const gapX=parseFloat(style.columnGap)||4,gapY=parseFloat(style.rowGap)||4;
    const paddingX=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
    const paddingY=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
    // Small boards fit; very large boards retain readable tiles and can be panned.
    const cell=Math.max(24,Math.min(39,Math.floor(Math.min(
      (viewport.clientWidth-paddingX-(cols-1)*gapX)/cols,
      (height-top-bottom-paddingY-(rows-1)*gapY)/rows
    ))));
    root.style.setProperty('--fw-fit-cell',cell+'px');
    apply();
  }
  function queueLayout(){if(!layoutFrame)layoutFrame=requestAnimationFrame(reserveBoard);}
  function limits() {
    const vw = Math.max(1, viewport.clientWidth);
    const vh = Math.max(1, viewport.clientHeight);
    const bw = Math.max(1, board.scrollWidth || board.offsetWidth);
    const bh = Math.max(1, board.scrollHeight || board.offsetHeight);

    return {
      x: Math.max(vw * .82, (vw + bw) / 2 - 18),
      y: Math.max(vh * .82, (vh + bh) / 2 - 18)
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function apply() {
    const max = limits();
    x = clamp(x, -max.x, max.x);
    y = clamp(y, -max.y, max.y);
    board.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function stopRecenterAnimation() {
    if (!recenterAnimation) return;
    const animation = recenterAnimation;
    recenterAnimation = null;
    try { animation.cancel(); } catch (_) {}
  }

  function centerBoard({ animate = true } = {}) {
    stopRecenterAnimation();

    const fromX = x;
    const fromY = y;
    x = 0;
    y = 0;

    // Make the centered transform the real underlying style immediately.
    // The animation is visual-only, so it can never keep ownership of the
    // transform after it finishes and block the next drag gesture.
    board.style.transform = 'translate3d(0,0,0)';

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (animate && !reduceMotion && board.animate && (Math.abs(fromX) > 1 || Math.abs(fromY) > 1)) {
      const animation = board.animate([
        { transform: `translate3d(${fromX}px, ${fromY}px, 0)` },
        { transform: 'translate3d(0,0,0)' }
      ], {
        duration: 480,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'none'
      });

      recenterAnimation = animation;
      animation.addEventListener('finish', () => {
        if (recenterAnimation === animation) recenterAnimation = null;
        board.style.transform = 'translate3d(0,0,0)';
      }, { once: true });
      animation.addEventListener('cancel', () => {
        if (recenterAnimation === animation) recenterAnimation = null;
      }, { once: true });
    }
  }

  function reset() {
    centerBoard({ animate: false });
  }

  viewport.addEventListener('pointerdown', event => {
    if (activePointer !== null) return;

    // Any new touch immediately releases a still-running recenter animation.
    stopRecenterAnimation();

    activePointer = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    originX = x;
    originY = y;
    dragDistance = 0;
    viewport.classList.add('panning');
    viewport.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }, { passive: false });

  viewport.addEventListener('pointermove', event => {
    if (event.pointerId !== activePointer) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    dragDistance = Math.max(dragDistance, Math.hypot(dx, dy));
    x = originX + dx;
    y = originY + dy;
    apply();
    event.preventDefault();
  }, { passive: false });

  function end(event) {
    if (event.pointerId !== activePointer) return;

    const wasTap = dragDistance <= 10;
    activePointer = null;
    viewport.classList.remove('panning');

    if (wasTap) {
      const now = performance.now();
      const closeEnough = Math.hypot(event.clientX - lastTapX, event.clientY - lastTapY) <= 48;
      if (now - lastTapTime <= 340 && closeEnough) {
        centerBoard({ animate: true });
        lastTapTime = 0;
      } else {
        lastTapTime = now;
        lastTapX = event.clientX;
        lastTapY = event.clientY;
      }
    } else {
      lastTapTime = 0;
    }

    event.preventDefault();
  }

  viewport.addEventListener('pointerup', end, { passive: false });
  viewport.addEventListener('pointercancel', event => {
    if (event.pointerId !== activePointer) return;
    activePointer = null;
    dragDistance = 0;
    lastTapTime = 0;
    viewport.classList.remove('panning');
    event.preventDefault();
  }, { passive: false });

  new MutationObserver(() => requestAnimationFrame(reset)).observe(levelLabel || board, {
    childList: true,
    characterData: true,
    subtree: true
  });

  if ('ResizeObserver' in window) {
    const observer=new ResizeObserver(queueLayout);
    observer.observe(viewport);if(wheel)observer.observe(wheel);if(scene)observer.observe(scene);
  }
  new MutationObserver(queueLayout).observe(board,{childList:true});
  const clear=document.getElementById('clearLevelButton');
  if(clear)new MutationObserver(queueLayout).observe(clear,{attributes:true,attributeFilter:['hidden']});
  window.addEventListener('resize',queueLayout,{passive:true});
  window.visualViewport?.addEventListener('resize',queueLayout,{passive:true});
  window.addEventListener('faithwords-mode-changed',queueLayout);
  queueLayout();
})();
