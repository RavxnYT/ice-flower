# Ice Flower for Lynn Boulos

**[Run Ice Flower in your browser](https://ravxnyt.github.io/ice-flower/)** · [Browser source](docs/flower.js)

A crystal lands on a frozen lake and opens into a flower. Its first heartbeat sends
hundreds of flowers to the far shore. The second brings out the northern lights,
and **For Lynn Boulos** appears in frost. On the third, a cabin window lights up
and the letters turn rose gold.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="preview.webp">
    <img src="cover.jpg" width="360" alt="For Lynn Boulos in glowing script below a field of ice flowers and the northern lights">
  </picture>
  <br>
  <a href="cover.jpg">Full-size still</a> · <a href="preview.webp">Animated loop</a>
</p>

The letters and petals scatter into grains of light. The first flower rises from the
lake as a crystal, ready to fall again.

## Real-time browser animation

GitHub Pages serves [`docs/`](docs/) from the `main` branch. JavaScript and WebGL 2
draw every frame of the 16.4-second loop. The scene starts automatically, adapts
to the screen, and has no controls. With reduced motion enabled, the renderer
draws the completed dedication at 9.1 seconds.

- [Geometry](docs/geometry.js) builds the flower, the cut crystal, the field and the particles.
- [Motion](docs/motion.js) controls the camera, petal hinges, heartbeats and light.
- [Lettering](docs/lettering.js) samples the handwritten name along cubic Bézier curves.
- [The renderer](docs/renderer.js) combines [surface shaders](docs/materials.js)
  and [vertex and particle shaders](docs/shaders.js) with reflections and bloom.
- [Canvas 2D](docs/fallback.js) draws a simpler version when WebGL 2 is unavailable.

To run locally, serve the directory and open [localhost:8000](http://localhost:8000).
The website needs no build step or Python packages.

```sh
python -m http.server 8000 --directory docs
```

## Run the Python animation

The renderer needs OpenGL 4.3. This version was tested on Windows with Python
3.12 and Intel UHD Graphics. From the project directory, run

```sh
python -m pip install -r requirements.txt
python ice_flower.py
```

Press **Space** to restart or **Esc** to quit. To save the dedication as a PNG in
`snaps/`, or render the full 16.4-second loop at 1080 × 1920 and 60 fps, use

```sh
python ice_flower.py --snap 9.1
python ice_flower.py --video for_lynn_boulos.mp4  # requires ffmpeg on PATH
```

## How the Python renderer works

[`dedication.py`](dedication.py) draws Lynn's name with cubic Bézier curves.
The renderer samples evenly spaced points along each stroke, giving downstrokes
more weight. A shader lights the points in pen order and lifts them off the ice
as the petals dissolve. The animation needs no font or image files.

The flower is a mesh of 17 petals and 11 needles. The petals are drawn as see-through ice with
frost on the tips and veins, sorted back to front. The same petals also carry about 900,000
grains. Each grain has one place on the flower and another on the crystal, so the flower can
dissolve and the crystal can be built from the same points.

The crystal is ray traced as a set of planes. Rays bend when they enter, bounce up to six times
inside, and red, green and blue bend a little differently, which gives the colored edges.

The mountains are a ray-marched height map. The 336 flowers of the field are copies of the main
one, and each starts to grow when the ring on the ice reaches it.

Events are timed in beats, 18 of them at 66 BPM. The snow and everything else are back
where they started after those 18 beats, so the loop has no visible seam.

## Credits

Adapted from [ice-flower by koinoxlovesentropy](https://github.com/koinoxlovesentropy/ice-flower)
under the [MIT License](LICENSE).
