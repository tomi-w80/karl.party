// Kleine DOM-Helfer.
export const $ = (s, r = document) => r.querySelector(s);

export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // nur für eigene SVGs, nie für Nutzereingaben
    else if (k === 'style') { for (const [a, b] of Object.entries(v)) a.startsWith('--') ? el.style.setProperty(a, b) : (el.style[a] = b); }
    else if (k in el && k !== 'list' && k !== 'form' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

/** Baut einen Bereich nur neu, wenn sich sein Schlüssel geändert hat. */
export function region(el, key, build) {
  const k = JSON.stringify(key);
  if (el._key === k) return false;
  el._key = k;
  const out = build();
  el.replaceChildren(...(out ? [out].flat(9).filter(Boolean) : []));
  return true;
}

let toastT;
export function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 3600);
}

/** Dialog von unten. Gibt eine Schließen-Funktion zurück. */
export function sheet(title, body, onclose) {
  const before = document.activeElement;
  const close = () => { wrap.remove(); removeEventListener('keydown', key); onclose?.(); before?.focus?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  const box = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
    h('div.sheet-head', null, h('h2', null, title), h('button.x', { 'aria-label': 'Schließen', onclick: close }, '×')), body);
  const wrap = h('div.shade', { onclick: (e) => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap);
  addEventListener('keydown', key);
  box.focus();
  return close;
}

export const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(`karl.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`karl.${k}`, JSON.stringify(v)); } catch { /* voll oder gesperrt: dann eben ohne */ } },
  del(k) { try { localStorage.removeItem(`karl.${k}`); } catch { /* egal */ } },
};
