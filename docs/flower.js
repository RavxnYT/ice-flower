import {duration} from './motion.js';
import {Scene} from './renderer.js';

let canvas = document.querySelector('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let scene, request, lastTime = null, time = 0;
let pixelBudget = 1150000, total = 0, frames = 0;

function stop() {
  cancelAnimationFrame(request);
  lastTime = null;
}

function resume() {
  stop();
  if (scene && !document.hidden) request = requestAnimationFrame(animate);
}

function animate(now) {
  if (lastTime !== null) {
    const delta = now - lastTime;
    time = (time + Math.min(delta, 125) / 1000) % duration;
    // Adapt the internal resolution, never the aspect ratio or choreography.
    total += delta;
    if (++frames === 36) {
      if (total / frames > 43) pixelBudget = Math.max(240000, pixelBudget * .68);
      else if (total / frames < 21) pixelBudget = Math.min(1150000, pixelBudget * 1.16);
      total = frames = 0;
    }
  }
  lastTime = now;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const limit = reduced.matches ? 1800000 : pixelBudget;
  const scale = Math.min(devicePixelRatio, Math.sqrt(limit / Math.max(w*h,1)), 2560 / Math.max(w,h));
  scene.resize(Math.max(1,Math.round(w*scale)), Math.max(1,Math.round(h*scale)));
  scene.render(reduced.matches ? 9.1 : time);
  if (!reduced.matches) request = requestAnimationFrame(animate);
}

async function init() {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, powerPreference:'default'});
  if (gl) {
    try {
      scene = new Scene(gl);
    } catch (error) {
      console.warn('WebGL initialization failed. Using the canvas renderer.', error);
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas = replacement;
    }
  }
  if (!scene) {
    const {CanvasScene} = await import('./fallback.js');
    scene = new CanvasScene(canvas);
  }
  resume();
}

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  stop();
  scene = null;
});
canvas.addEventListener('webglcontextrestored', init);
document.addEventListener('visibilitychange', resume);
reduced.addEventListener('change', resume);
window.addEventListener('resize', resume);
init();
