(() => {
  'use strict';

  const wheel = document.getElementById('letterWheel');
  const shuffleButton = document.getElementById('shuffleButton');
  if (!wheel || !shuffleButton) return;

  let beforePositions = null;
  let unlockTimer = null;

  function capturePositions() {
    beforePositions = [...wheel.querySelectorAll('.letter-btn')].map((button, index) => {
      const rect = button.getBoundingClientRect();
      return {
        letter: button.textContent.trim(),
        index,
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
    });
  }

  function clearMixState() {
    wheel.classList.remove('mix-in-motion');
    shuffleButton.classList.remove('mix-active');
  }

  function animateToNewPositions() {
    if (!beforePositions?.length) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const newButtons = [...wheel.querySelectorAll('.letter-btn')];
    if (!newButtons.length) return;

    const oldByLetter = new Map();
    beforePositions.forEach(item => {
      if (!oldByLetter.has(item.letter)) oldByLetter.set(item.letter, []);
      oldByLetter.get(item.letter).push(item);
    });

    wheel.classList.add('mix-in-motion');
    shuffleButton.classList.add('mix-active');

    // Do not disable the button. Older mobile browsers can fail while starting
    // a Web Animation; disabling first could leave the Mix control stuck.
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(clearMixState, reduced ? 260 : 1800);

    let longest = 0;

    newButtons.forEach((button, index) => {
      const rect = button.getBoundingClientRect();
      const newX = rect.left + rect.width / 2;
      const newY = rect.top + rect.height / 2;
      const queue = oldByLetter.get(button.textContent.trim()) || [];
      const old = queue.shift();
      if (!old) return;

      const dx = old.x - newX;
      const dy = old.y - newY;
      const distance = Math.hypot(dx, dy);
      const stationary = distance < 3;
      const curveSign = index % 2 === 0 ? 1 : -1;
      const curve = Math.min(34, 16 + distance * .11) * curveSign;
      const length = Math.max(1, distance);
      const perpX = (-dy / length) * curve;
      const perpY = (dx / length) * curve;
      const delay = reduced ? 0 : index * 84;
      const duration = reduced ? 180 : 1000 + Math.min(260, distance * .9);
      longest = Math.max(longest, delay + duration);

      if (typeof button.animate !== 'function') return;

      const frames = stationary
        ? [
            { transform: 'translate(0,0) scale(1)', offset: 0 },
            { transform: `translate(0,-${10 + index * 2}px) scale(1.08)`, offset: .48 },
            { transform: 'translate(0,0) scale(1)', offset: 1 }
          ]
        : [
            { transform: `translate(${dx}px, ${dy}px) scale(.9) rotate(${curveSign * -8}deg)`, opacity: .86, offset: 0 },
            { transform: `translate(${dx * .54 + perpX}px, ${dy * .54 + perpY}px) scale(1.08) rotate(${curveSign * 5}deg)`, opacity: 1, offset: .56 },
            { transform: `translate(${dx * .12}px, ${dy * .12 - 5}px) scale(1.04) rotate(${curveSign * -2}deg)`, opacity: 1, offset: .86 },
            { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 1 }
          ];

      try {
        button.getAnimations?.().forEach(animation => animation.cancel());
        button.animate(frames, {
          duration,
          delay,
          easing: 'cubic-bezier(.2,.82,.24,1.12)',
          fill: 'none'
        });
      } catch {
        // The letters were already mixed by the game engine. Animation is only
        // decorative, so a browser animation failure must never break the control.
      }
    });

    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(clearMixState, Math.max(240, longest + 120));
  }

  // Capture old positions before the game engine performs its synchronous mix.
  shuffleButton.addEventListener('click', capturePositions, true);

  // Then animate from the old positions to the newly rendered positions.
  shuffleButton.addEventListener('click', () => {
    requestAnimationFrame(animateToNewPositions);
  });
})();
