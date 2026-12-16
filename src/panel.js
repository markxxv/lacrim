// Hidden drawer with sliders. Opens with the faint button in the top-right
// corner (or the H key). "Copy JSON" gives the current look as code you can
// paste into /params.json to make it the permanent default.
const CSS = `
#lz-toggle{position:fixed;top:10px;right:10px;width:28px;height:28px;border:0;border-radius:50%;
  background:transparent;color:#fff;opacity:.16;cursor:pointer;z-index:20;padding:0;transition:opacity .2s}
#lz-toggle:hover,#lz-toggle:focus-visible{opacity:.85;outline:none}
#lz-toggle svg{width:16px;height:16px;display:block;margin:6px}
#lz-drawer{position:fixed;top:0;right:0;height:100%;width:300px;max-width:88vw;box-sizing:border-box;z-index:19;
  background:rgba(10,5,8,.93);backdrop-filter:blur(8px);border-left:1px solid #3a1018;color:#e6dcdf;
  font:12px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:46px 16px 24px;overflow-y:auto;
  transform:translateX(100%);transition:transform .25s ease}
#lz-drawer.open{transform:none}
#lz-drawer h3{margin:18px 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#ff5a72;font-weight:600}
#lz-drawer h3:first-of-type{margin-top:0}
.lz-row{display:grid;grid-template-columns:1fr 46px;gap:2px 8px;align-items:center;margin:7px 0}
.lz-row span{grid-column:1}
.lz-row output{grid-column:2;text-align:right;color:#9a8a8f;font-variant-numeric:tabular-nums}
.lz-row input{grid-column:1 / 3;width:100%;margin:0;accent-color:#e0143a}
.lz-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:20px}
.lz-btns button{flex:1 1 auto;background:#1c0b10;color:#f2e6e9;border:1px solid #4a1824;border-radius:6px;padding:7px 8px;font:inherit;cursor:pointer}
.lz-btns button:hover{background:#2c1018}
#lz-json{display:none;width:100%;height:150px;margin-top:10px;box-sizing:border-box;background:#0b0407;color:#d9c9ce;
  border:1px solid #4a1824;border-radius:6px;font:11px/1.3 ui-monospace,Menlo,monospace;padding:8px}
`;

export function createPanel({ params, schema, defaults, onChange, onReset }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const toggle = document.createElement('button');
  toggle.id = 'lz-toggle';
  toggle.title = 'Настройки (H)';
  toggle.setAttribute('aria-label', 'Настройки');
  toggle.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
  document.body.appendChild(toggle);

  const drawer = document.createElement('aside');
  drawer.id = 'lz-drawer';
  document.body.appendChild(drawer);

  const inputs = new Map();
  const fmt = (v, step) => (step >= 1 ? String(Math.round(v)) : Number(v).toFixed(step < 0.01 ? 3 : 2));

  for (const sec of schema) {
    const h = document.createElement('h3');
    h.textContent = sec.title;
    drawer.appendChild(h);
    for (const it of sec.items) {
      const row = document.createElement('label');
      row.className = 'lz-row';
      const name = document.createElement('span');
      name.textContent = it.label;
      const out = document.createElement('output');
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = it.min; inp.max = it.max; inp.step = it.step;
      inp.value = params[sec.key][it.k];
      out.textContent = fmt(inp.value, it.step);
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        params[sec.key][it.k] = v;
        out.textContent = fmt(v, it.step);
        onChange(sec.key, it.k, v);
      });
      row.append(name, out, inp);
      drawer.appendChild(row);
      inputs.set(sec.key + '.' + it.k, { inp, out, it });
    }
  }

  const json = document.createElement('textarea');
  json.id = 'lz-json';
  json.readOnly = true;

  const btns = document.createElement('div');
  btns.className = 'lz-btns';
  const mk = (text, fn) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => fn(b));
    btns.appendChild(b);
    return b;
  };
  const dump = () => JSON.stringify(params, null, 2) + '\n';

  mk('Копировать JSON', async (b) => {
    const text = dump();
    json.value = text;
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = 'Скопировано ✓';
    } catch {
      json.style.display = 'block';
      json.select();
      b.textContent = 'Выделите и скопируйте';
    }
    setTimeout(() => (b.textContent = 'Копировать JSON'), 1800);
  });
  mk('Скачать params.json', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([dump()], { type: 'application/json' }));
    a.download = 'params.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  mk('Показать JSON', (b) => {
    const show = json.style.display !== 'block';
    json.value = dump();
    json.style.display = show ? 'block' : 'none';
    b.textContent = show ? 'Скрыть JSON' : 'Показать JSON';
  });
  mk('Сбросить', () => {
    set(defaults);
    onReset();
  });
  drawer.append(btns, json);

  function set(values) {
    for (const [path, { inp, out, it }] of inputs) {
      const [s, k] = path.split('.');
      params[s][k] = values[s][k];
      inp.value = values[s][k];
      out.textContent = fmt(values[s][k], it.step);
    }
  }

  const flip = () => drawer.classList.toggle('open');
  toggle.addEventListener('click', flip);
  addEventListener('keydown', (e) => {
    if ((e.key === 'h' || e.key === 'H') && !/input|textarea/i.test(e.target.tagName)) flip();
    if (e.key === 'Escape') drawer.classList.remove('open');
  });
  return { set };
}
