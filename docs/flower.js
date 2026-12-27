const film = document.querySelector('video');
const wide = matchMedia('(min-aspect-ratio: 7/10)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function showStill() {
  film.parentElement.classList.remove('playing');
}

function playLoop() {
  const time = film.currentTime;
  if (reduceMotion.matches) {
    film.pause();
    showStill();
    return;
  }

  // Keep the same moment in the loop when switching between camera angles.
  film.src = wide.matches ? 'assets/landscape.mp4' : 'assets/portrait.mp4';
  film.currentTime = time;
  film.play().catch(error => {
    if (error.name !== 'AbortError') showStill();
  });
}

film.onplaying = () => film.parentElement.classList.add('playing');
film.onerror = showStill;
wide.onchange = playLoop;
reduceMotion.onchange = playLoop;
playLoop();
