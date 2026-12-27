const $ = selector => document.querySelector(selector);
const main = $('main');
const intro = $('#intro');
const watch = $('#watch');
const film = $('#film');
const video = $('#movie');
const toggle = $('#toggle');
const seek = $('#seek');
const expand = $('#expand');
const dialog = $('dialog');
const wide = matchMedia('(min-aspect-ratio: 7/10)');

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const flakes = document.createDocumentFragment();
  for (let i = 0; i < Math.min(85, innerWidth / 12); i++) {
    const point = document.createElement('i');
    point.style.setProperty('--size', (1 + 3 * Math.random() ** 3) + 'px');
    point.style.left = Math.random() * 100 + '%';
    point.style.opacity = .22 + Math.random() * .58;
    point.style.animationDuration = (10 + Math.random() * 20) + 's';
    point.style.animationDelay = -Math.random() * 30 + 's';
    flakes.append(point);
  }
  $('.snow').append(flakes);
}

$('#about').onclick = () => dialog.showModal();
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};

let hideTimer;
function showControls() {
  main.classList.remove('quiet');
  clearTimeout(hideTimer);
  if (!film.hidden && !video.paused) {
    hideTimer = setTimeout(() => {
      if (!seek.matches(':active') && !video.paused) main.classList.add('quiet');
    }, 2200);
  }
}

function toTitle() {
  video.pause();
  film.hidden = true;
  intro.hidden = false;
  showControls();
  watch.focus({preventScroll: true});
}

// Select just one encode. On rotation keep the same instant in the loop.
async function startFilm(time = 0, play = true) {
  const file = wide.matches ? 'landscape' : 'portrait';
  video.className = wide.matches ? 'wide' : 'tall';
  watch.classList.add('busy');
  $('#message').textContent = '';
  try {
    if (video.dataset.file !== file || video.error) {
      video.preload = 'auto';
      video.src = 'assets/' + file + '.mp4';
      video.dataset.file = file;
    }
    video.currentTime = time;
    if (play) await video.play();
    if (film.hidden) {
      intro.hidden = true;
      film.hidden = false;
      toggle.focus({preventScroll: true});
    }
    showControls();
  } catch (error) {
    if (error.name !== 'AbortError') {
      toTitle();
      $('#message').textContent = 'Unable to play the film. Tap to retry.';
    }
  } finally {
    watch.classList.remove('busy');
  }
}

watch.onclick = event => {
  event.preventDefault();
  if (!watch.classList.contains('busy')) startFilm();
};
wide.onchange = () => {
  if (!film.hidden) startFilm(video.currentTime, !video.paused);
};
$('#back').onclick = toTitle;
$('#restart').onclick = () => startFilm();
toggle.onclick = () => {
  if (video.paused) startFilm(video.currentTime);
  else video.pause();
};
video.onclick = () => {
  if (main.classList.contains('quiet')) showControls();
  else toggle.click();
};
function syncButton() {
  toggle.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
  $('#toggle-icon').setAttribute('d', video.paused ? 'M6 4l14 8-14 8Z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
  showControls();
}
video.onplay = video.onpause = syncButton;
video.onloadedmetadata = () => { seek.max = video.duration; };
video.ontimeupdate = () => {
  seek.value = video.currentTime;
  seek.style.setProperty('--progress', (100 * seek.value / seek.max) + '%');
  seek.setAttribute('aria-valuetext', Math.round(video.currentTime) + ' seconds');
};
seek.oninput = () => { video.currentTime = Number(seek.value); };
film.onpointermove = main.onfocusin = showControls;
document.onkeydown = event => {
  if (dialog.open) return;
  if (event.key === 'Escape' && !film.hidden) toTitle();
  else if (event.code === 'Space' && !event.target.closest('button')) {
    event.preventDefault();
    if (film.hidden) watch.click();
    else toggle.click();
  }
  showControls();
};

if (document.fullscreenEnabled) {
  expand.hidden = false;
  expand.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.onfullscreenchange = () => {
    const full = Boolean(document.fullscreenElement);
    expand.setAttribute('aria-label', full ? 'Exit fullscreen' : 'Enter fullscreen');
    $('#expand path').setAttribute('d', full
      ? 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4'
      : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5');
    showControls();
  };
}
