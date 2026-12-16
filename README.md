# LACRIM

Shattered ruby heart with the silver LACRIM logo, rendered in real time with [Three.js](https://threejs.org).

![preview](docs/preview.png)

## What is in the scene

- **Logo** — `assets/lacrim_logo.svg` is parsed with `SVGLoader`; every path (letters, birds, thorn branch) is extruded 1:1 and rendered as brushed silver metal.
- **Heart** — a solid, puffy 3D heart (icosphere pushed onto the implicit heart surface, flat-shaded into cut-gem facets), cleft at the top and shattered into plates. The front shell is broken open around the logo, which sits inside and bursts out of it.
- **Shards and dust** — ruby shards (some huge, close to the lens) and a cloud of red particles. Everything that is not the heart or the logo is blurred, and the further from the heart, the stronger the blur.
- **Look** — custom studio environment map, ACES tone mapping and bloom.
- **Anti-aliasing** — the scene is rendered supersampled (2x by default) with MSAA, downsampled with a highlight-weighted gaussian so bright metal edges stay smooth, then SMAA and a light film grain. All adjustable in the drawer under "Качество изображения".

Drag to orbit a little, move the mouse for parallax.

## Controls and saving a look

The faint slider icon in the top-right corner (or the `H` key) opens a drawer with sliders for blur, logo thickness, number and placement of shards, and dust. When you like the result:

1. press **Copy JSON** (or **Download params.json**),
2. paste it into `params.json` in the repo root and commit.

`params.json` is loaded at start-up and is the permanent default; **Reset** returns the sliders to it.

## Run

The site is plain static files (Three.js comes from a CDN via an import map), so GitHub Pages serves the repo root as is: **https://markxxv.github.io/lacrim/**

Locally, any static server works:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
# or, with hot reload:
npm install && npm run dev
```

This is an approximation of a reference render, not a pixel copy: the logo shapes are exact, the ruby and shards are procedural.
