// Default look. The saved look lives in /params.json (same shape) and is
// merged over these values at start-up.
export const DEFAULTS = {
  blur: { strength: 1, start: 1.2, range: 9, falloff: 1.2 },
  logo: { thickness: 150, bevel: 5, width: 8.6 },
  shards: {
    count: 130,
    nearCount: 10,
    sizeMin: 0.08,
    sizeMax: 0.63,
    sizePower: 2.2,
    elongation: 1,
    spreadMin: 3.2,
    spreadMax: 12.2,
    depth: 8,
    stretchX: 1.3,
    stretchY: 0.85,
    radialAlign: 0,
    nearSizeMin: 0.9,
    nearSizeMax: 1.8,
    spin: 1,
    orbit: 1,
    seed: 42,
  },
  dust: { count: 2600, size: 0.045, spread: 12 },
  quality: { supersample: 2, grain: 0.025 },
};

// Controls shown in the drawer
export const SCHEMA = [
  {
    key: 'blur',
    title: 'Размытие осколков и пыли',
    items: [
      { k: 'strength', label: 'Сила', min: 0, max: 3, step: 0.01 },
      { k: 'start', label: 'Резко до расстояния', min: 0, max: 12, step: 0.1 },
      { k: 'range', label: 'Нарастает на', min: 1, max: 25, step: 0.1 },
      { k: 'falloff', label: 'Кривая нарастания', min: 0.3, max: 3, step: 0.01 },
    ],
  },
  {
    key: 'logo',
    title: 'Логотип',
    items: [
      { k: 'thickness', label: 'Толщина', min: 10, max: 500, step: 1 },
      { k: 'bevel', label: 'Скругление граней', min: 0, max: 14, step: 0.1 },
      { k: 'width', label: 'Ширина', min: 5, max: 12, step: 0.05 },
    ],
  },
  {
    key: 'shards',
    title: 'Осколки',
    items: [
      { k: 'count', label: 'Количество', min: 0, max: 400, step: 1 },
      { k: 'nearCount', label: 'Крупные у камеры', min: 0, max: 40, step: 1 },
      { k: 'sizeMin', label: 'Размер от', min: 0.02, max: 1, step: 0.01 },
      { k: 'sizeMax', label: 'Размер до', min: 0.1, max: 1.5, step: 0.01 },
      { k: 'sizePower', label: 'Больше мелких', min: 0.3, max: 5, step: 0.05 },
      { k: 'elongation', label: 'Вытянутость', min: 0.4, max: 3, step: 0.05 },
      { k: 'spreadMin', label: 'Разлёт от', min: 0, max: 10, step: 0.1 },
      { k: 'spreadMax', label: 'Разлёт до', min: 3, max: 20, step: 0.1 },
      { k: 'depth', label: 'Глубина разброса', min: 0, max: 20, step: 0.1 },
      { k: 'stretchX', label: 'Растяжение по X', min: 0.5, max: 2, step: 0.01 },
      { k: 'stretchY', label: 'Растяжение по Y', min: 0.4, max: 2, step: 0.01 },
      { k: 'radialAlign', label: 'Остриём от сердца', min: 0, max: 1, step: 0.01 },
      { k: 'spin', label: 'Вращение', min: 0, max: 4, step: 0.05 },
      { k: 'orbit', label: 'Дрейф вокруг', min: -4, max: 4, step: 0.05 },
      { k: 'seed', label: 'Seed раскладки', min: 1, max: 999, step: 1 },
    ],
  },
  {
    key: 'dust',
    title: 'Пыль',
    items: [
      { k: 'count', label: 'Количество', min: 0, max: 8000, step: 50 },
      { k: 'size', label: 'Размер', min: 0.01, max: 0.15, step: 0.005 },
      { k: 'spread', label: 'Разлёт', min: 3, max: 20, step: 0.1 },
    ],
  },
  {
    key: 'quality',
    title: 'Качество изображения',
    items: [
      { k: 'supersample', label: 'Суперсэмплинг (сглаживание)', min: 1, max: 3, step: 0.25 },
      { k: 'grain', label: 'Киноплёнка (зерно)', min: 0, max: 0.08, step: 0.001 },
    ],
  },
];

export function mergeParams(base, over) {
  const out = {};
  for (const k of Object.keys(base)) {
    const b = base[k], o = over && over[k];
    out[k] = b && typeof b === 'object' ? mergeParams(b, o && typeof o === 'object' ? o : {}) : typeof o === typeof b ? o : b;
  }
  return out;
}
