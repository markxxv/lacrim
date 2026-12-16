# LACRIM

Shattered ruby heart with the silver LACRIM logo, rendered in real time with [Three.js](https://threejs.org).

![preview](docs/preview.png)

## What is in the scene

- **Logo** — `assets/lacrim_logo.svg` is parsed with `SVGLoader`; every path (letters, birds, thorn branch) is extruded 1:1 and rendered as brushed silver metal.
- **Heart** — a solid, puffy 3D heart (icosphere pushed onto the implicit heart surface, flat-shaded into cut-gem facets), cleft at the top and shattered into plates. The front shell is broken open around the logo, which sits inside and bursts out of it.
- **Shards and dust** — 130 ruby shards (some huge and out of focus near the lens) plus a cloud of red additive particles.
- **Look** — custom studio environment map, ACES tone mapping, bloom and a custom lens-blur pass: thin-lens circle of confusion, round bokeh discs, slight cat-eye towards the corners, modelled on a fast 50 mm prime at f/1.4 focused on the logo. Open the page with `?f=2.8` or `?f=8` to stop the lens down.

Drag to orbit a little, move the mouse for parallax.

## Run

The site is plain static files (Three.js comes from a CDN via an import map), so GitHub Pages serves the repo root as is: **https://markxxv.github.io/lacrim/**

Locally, any static server works:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
# or, with hot reload:
npm install && npm run dev
```

This is an approximation of a reference render, not a pixel copy: the logo shapes are exact, the ruby and shards are procedural.
