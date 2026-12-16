# LACRIM

Shattered ruby heart with the silver LACRIM logo, rendered in real time with [Three.js](https://threejs.org).

![preview](docs/preview.png)

## What is in the scene

- **Logo** — `assets/lacrim_logo.svg` is parsed with `SVGLoader`; every path (letters, birds, thorn branch) is extruded 1:1 and rendered as brushed silver metal.
- **Heart** — a hollow heart extruded with a low-poly bevel, then "shattered": its faces are split into cells that are pushed outward and tilted.
- **Shards and dust** — 130 ruby shards (some huge and out of focus near the lens) plus a cloud of red additive particles.
- **Look** — custom studio environment map, ACES tone mapping, depth of field (`BokehPass`) and bloom.

Drag to orbit a little, move the mouse for parallax.

## Run

```bash
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

This is a still approximation of a reference render, not a pixel copy: the logo shapes are exact, the ruby and shards are procedural.
