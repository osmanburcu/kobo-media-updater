// Shared panel UI for the Kobo and mWater panels: tabs, date filter, log, preview tables,
// and the Scan -> preview -> confirm wiring. Nothing is changed until the user confirms.
globalThis.KoboSyncUI = (() => {
  // Docked side panel. One accent (actions, selected tab, focus); everything else neutral ink on white.
  const CSS = `
    :host{all:initial} [hidden]{display:none !important}
    .p{--ink:#1d2329;--ink-2:#46505a;--ink-3:#6b7682;--ink-4:#a3acb5;--canvas:#fff;--sunken:#f4f6f8;
       --line:rgba(16,24,32,.09);--line-strong:rgba(16,24,32,.2);--accent:#1b5e9e;--accent-hover:#164e85;
       --accent-soft:rgba(27,94,158,.06);--ok:#1b7f3b;--warn:#8a5300;--err:#b00020;
       position:fixed;top:0;right:0;bottom:0;z-index:2147483647;width:min(880px,100vw);display:flex;flex-direction:column;
       background:var(--canvas);color:var(--ink);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;
       border-left:1px solid var(--line);box-shadow:-12px 0 40px rgba(16,24,32,.14)}
    header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px 8px}
    h2{font-size:17px;font-weight:650;letter-spacing:-.01em;margin:0}
    .tabs{display:flex;gap:20px;padding:0 20px;border-bottom:1px solid var(--line)}
    .tabs button{height:40px;padding:0 2px;border:0;border-radius:0;background:none;color:var(--ink-3);font-weight:500}
    .tabs button:hover{background:none;color:var(--ink)}
    .tabs button[aria-selected=true]{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px var(--accent)}
    section{flex:1;min-height:0;overflow:auto;padding:16px 20px 0}
    .hint{margin:0 0 14px;color:var(--ink-3);max-width:72ch}
    .controls{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 16px;padding:14px;background:var(--sunken);border-radius:10px}
    .pick{flex:0 1 280px;min-width:180px}
    .pick label,.dates label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:500;color:var(--ink-2)}
    .dates{display:flex;flex-direction:column;gap:4px}
    .dates .cap{font-size:12px;font-weight:500;color:var(--ink-2)} .dates .cap span{font-weight:400;color:var(--ink-3)}
    .dates .row{display:flex;gap:8px} .dates label{flex-direction:row;align-items:center;gap:6px;font-weight:400;color:var(--ink-3)}
    .scan{margin-left:auto}
    select,input[type=date]{font:inherit;color:var(--ink);height:32px;padding:0 8px;border:1px solid var(--line-strong);border-radius:6px;background:var(--canvas);max-width:100%}
    select{width:100%} input[type=file]{font:inherit;font-size:12px;color:var(--ink-2);max-width:100%}
    button{font:inherit;height:32px;padding:0 14px;cursor:pointer;border-radius:6px;border:1px solid var(--line-strong);
       background:var(--canvas);color:var(--ink);font-weight:500;transition:background-color .15s ease-out,transform .1s ease-out}
    button:hover{background:var(--sunken)} button:active:not(:disabled){transform:scale(.97)}
    button.primary{background:var(--accent);border-color:var(--accent);color:#fff} button.primary:hover{background:var(--accent-hover)}
    button:disabled{opacity:.45;cursor:default}
    :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    .x{width:32px;padding:0;border:0;font-size:20px;line-height:1;color:var(--ink-3)} .x:hover{color:var(--ink)}
    .log{display:grid;gap:3px;margin:14px 0 0;font-size:12px;color:var(--ink-3);font-variant-numeric:tabular-nums}
    .log:empty{display:none}
    .log .ok,.log .warn,.log .err{font-weight:500;padding-left:18px;position:relative}
    .log .ok::before,.log .warn::before,.log .err::before{position:absolute;left:0;width:14px;text-align:center}
    .ok{color:var(--ok)} .ok::before{content:"✓"} .warn{color:var(--warn)} .warn::before{content:"!"} .err{color:var(--err)} .err::before{content:"✕"}
    h3{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;margin:22px 0 8px}
    .count{font-size:12px;font-weight:500;color:var(--ink-2);background:var(--sunken);border-radius:999px;padding:0 8px;font-variant-numeric:tabular-nums}
    .tw{overflow-x:auto;border:1px solid var(--line);border-radius:8px}
    table{border-collapse:collapse;width:max-content;min-width:100%;font-size:12px;font-variant-numeric:tabular-nums}
    th{background:var(--sunken);color:var(--ink-3);font-weight:600;white-space:nowrap}
    th,td{padding:7px 10px;text-align:left;vertical-align:top} td{border-top:1px solid var(--line);max-width:260px;overflow-wrap:break-word}
    tr:hover td{background:var(--accent-soft)}
    th.c,td.c{width:1%;padding:0}
    .hit{display:flex;align-items:center;justify-content:center;min-width:36px;min-height:32px;cursor:pointer;font-weight:500;gap:6px;padding:0 8px}
    input[type=checkbox]{width:15px;height:15px;margin:0;accent-color:var(--accent);cursor:pointer}
    input[type=checkbox]:disabled{cursor:not-allowed} .hit:has(input:disabled){cursor:not-allowed}
    tr:has(td.c input:not(:checked)) td:not(.c){color:var(--ink-4)}
    .actions{position:sticky;bottom:0;display:flex;flex-direction:row-reverse;gap:8px;padding:12px 0 16px;margin-top:16px;
       background:var(--canvas);border-top:1px solid var(--line)}
    .actions:empty{display:none}
    .p > .err{margin:20px;font-weight:500}
    .hint:has(+ .guide){margin-bottom:4px}
    .guide{margin:0 0 16px;max-width:72ch}
    .guide summary{display:inline-flex;align-items:center;gap:8px;min-height:32px;padding-right:4px;cursor:pointer;list-style:none;
       font-weight:500;color:var(--accent);border-radius:6px;transition:color .15s ease-out}
    .guide summary::-webkit-details-marker{display:none}
    .guide summary::before{content:"";width:5px;height:5px;margin:0 3px 2px;border:solid currentColor;border-width:0 1.5px 1.5px 0;
       transform:rotate(-45deg);transition:transform .15s ease-out}
    .guide[open] summary::before{transform:rotate(45deg) translate(-1px,-1px)}
    .guide summary:hover{color:var(--accent-hover)}
    .guide summary .n{font-weight:400;color:var(--ink-3);font-variant-numeric:tabular-nums}
    .guide ol{list-style:none;counter-reset:step;margin:4px 0 0;padding:0;display:grid;gap:8px}
    .guide li{counter-increment:step;display:grid;grid-template-columns:24px 1fr;color:var(--ink-2)}
    .guide li::before{content:counter(step);color:var(--ink-4);font-weight:600;font-variant-numeric:tabular-nums;text-align:center}
    .guide b{color:var(--ink);font-weight:600}`;
  const DATES = `<div class="dates">
        <span class="cap">Submission date <span>(UTC, empty = all)</span></span>
        <div class="row"><label>From <input type="date" class="from"></label><label>To <input type="date" class="to"></label></div>
      </div>`;
  const controls = (t) => `${t.noDates ? '' : DATES}<button class="scan primary">${esc(t.scanLabel || 'Scan')}</button>`;
  const OUTPUT = '<div class="log" aria-live="polite"></div><div class="preview"></div><div class="actions"></div>';
  // ---- Export the preview as CSV (audit trail: what was scanned, what was ticked, whether it was applied) ----
  const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  function previewCsv(meta, sec) {
    const row = globalThis.KoboSync.csvRow;
    const lines = meta.map(row);
    for (const wrap of sec.querySelectorAll('.preview > div')) {
      const h = wrap.querySelector('h3');
      lines.push('', row([h.firstChild.textContent, `${h.querySelector('.count').textContent} row(s)`]));
      const t = wrap.querySelector('table');
      if (!t) continue;
      [...t.rows].forEach((tr, i) => {
        const cells = [...tr.cells];
        const box = cells[0]?.querySelector('input');
        const inc = i === 0 ? 'included' : !box ? 'yes' : box.disabled && !box.checked ? 'locked' : box.checked ? 'yes' : 'no';
        lines.push(row([inc, ...cells.filter((c) => !c.classList.contains('c')).map((c) => c.textContent)]));
      });
    }
    lines.push('', row(['log']), ...[...sec.querySelectorAll('.log div')].map((d) => row([d.textContent])));
    return String.fromCharCode(0xfeff) + lines.join('\r\n') + '\r\n'; // BOM (written as a code so it stays visible) so Excel reads Turkish/Arabic text as UTF-8
  }
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  // Step-by-step guide at the top of a tab. Open the first time the tab is seen on this site, folded after
  // the user closes it once. Steps are our own text; **word** shows as bold (everything else is escaped).
  const GUIDE_KEY = (title, id) => `koboSyncGuideSeen:${title}:${id}`;
  const guide = (title, t) => !t.guide ? '' : `<details class="guide" data-key="${esc(GUIDE_KEY(title, t.id))}"
    ${localStorage.getItem(GUIDE_KEY(title, t.id)) ? '' : 'open'}><summary>How to use this tab <span class="n">${t.guide.length} steps</span></summary><ol>${
    t.guide.map((s) => `<li><span>${esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</span></li>`).join('')}</ol></details>`;

  // tabs: [{ id, label, hint, guide? (steps), extra? (trusted HTML of our own, e.g. a <select>), noDates?, scanLabel? }]
  function createPanel(title, tabs) {
    document.getElementById('kobo-sync-host')?.remove();
    const host = document.createElement('div');
    host.id = 'kobo-sync-host';
    document.body.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <div class="p" role="dialog" aria-label="${esc(title)}">
        <header><h2>${esc(title)}</h2><button class="x" aria-label="Close">×</button></header>
        <div class="tabs" role="tablist">${tabs.map((t, i) =>
          `<button role="tab" data-tab="${t.id}" aria-selected="${i === 0}">${esc(t.label)}</button>`).join('')}</div>
        ${tabs.map((t, i) => `<section data-tab="${t.id}" role="tabpanel" ${i ? 'hidden' : ''}>
          <p class="hint">${esc(t.hint)}</p>${guide(title, t)}<div class="controls">${t.extra || ''}${controls(t)}</div>${OUTPUT}</section>`).join('')}
      </div>`;
    root.querySelector('.x').onclick = () => host.remove();
    for (const d of root.querySelectorAll('.guide')) d.ontoggle = () => { if (!d.open) localStorage.setItem(d.dataset.key, '1'); };
    const tabBtns = [...root.querySelectorAll('[role=tab]')];
    const openHandlers = {};
    for (const b of tabBtns) b.onclick = () => {
      for (const o of tabBtns) o.setAttribute('aria-selected', String(o === b));
      for (const s of root.querySelectorAll('section')) s.hidden = s.dataset.tab !== b.dataset.tab;
      openHandlers[b.dataset.tab]?.();
    };

    const uis = {};
    for (const t of tabs) {
      const sec = root.querySelector(`section[data-tab=${t.id}]`);
      const $ = (s) => sec.querySelector(s);
      const log = (msg, cls) => { const d = document.createElement('div'); d.textContent = msg; if (cls) d.className = cls; $('.log').appendChild(d); };
      const fail = (e) => log('Error: ' + (e.message || e), 'err');
      // scan(query) returns null (nothing to do) or { apply: async (log) => {...}, ready?: () => '' or why not }.
      const onScan = (scan) => {
        const scanBtn = $('.scan');
        scanBtn.onclick = async () => {
          scanBtn.disabled = true;
          for (const s of ['.log', '.preview', '.actions']) $(s).replaceChildren();
          try {
            const scannedAt = new Date();
            const plan = await scan(t.noDates ? null : globalThis.KoboSync.dateQuery($('.from').value, $('.to').value));
            if (!plan) return;
            const go = document.createElement('button');
            go.className = 'primary'; go.textContent = plan.applyLabel || 'Update';
            const cancel = document.createElement('button');
            cancel.textContent = 'Cancel';
            cancel.onclick = () => host.remove();
            const exp = document.createElement('button');
            exp.textContent = 'Export CSV';
            let appliedAt = null, result = 'not applied';
            exp.onclick = () => download(`${title.replace(/\W+/g, '-')}_${t.id}_${stamp(new Date())}.csv`.toLowerCase(), previewCsv([
              [title, t.label], ['scanned_at (UTC)', scannedAt.toISOString()],
              ['applied_at (UTC)', appliedAt ? appliedAt.toISOString() : 'not applied'], ['result', result]], sec));
            $('.actions').append(go, cancel, exp);
            go.onclick = () => {
              const why = plan.ready?.(); // e.g. nothing ticked: say so and keep the buttons usable
              if (why) { log(why, 'warn'); return; }
              go.disabled = cancel.disabled = scanBtn.disabled = true;
              // Freeze the ticks so the preview (and its export) shows exactly what was sent.
              for (const c of $('.preview').querySelectorAll('input')) c.disabled = true;
              appliedAt = new Date(); result = 'in progress';
              plan.apply(log).then(() => { result = 'done'; }, (e) => { result = 'failed: ' + (e.message || e); fail(e); })
                .finally(() => { scanBtn.disabled = false; });
            };
          } catch (e) { fail(e); } finally { scanBtn.disabled = false; }
        };
      };
      const rangeText = (query) => (query ? `Date range: ${$('.from').value || 'start'} to ${$('.to').value || 'today'}` : 'Date range: all submissions');
      uis[t.id] = { sec, $, log, fail, onScan, rangeText, onOpen: (fn) => { openHandlers[t.id] = fn; } };
    }

    // Shown instead of the tabs when the panel can't run on this page.
    const stop = (msg) => {
      root.querySelector('.tabs').hidden = true;
      for (const s of root.querySelectorAll('section')) s.hidden = true;
      const p = document.createElement('p'); p.className = 'err'; p.textContent = msg;
      root.querySelector('.p').appendChild(p);
    };
    return { host, root, tabs: uis, stop };
  }

  // checkable: adds a ticked checkbox per row (wrap.checks, same order as rows) and a select-all box.
  function table(title, headers, rows, checkable = false) {
    const wrap = document.createElement('div');
    const h = document.createElement('h3');
    const n = document.createElement('span'); n.className = 'count'; n.textContent = rows.length;
    h.append(title, n);
    wrap.appendChild(h);
    wrap.checks = [];
    if (!rows.length) return wrap;
    const t = document.createElement('table');
    const tr = t.insertRow();
    const box = (label) => { const c = document.createElement('input'); c.type = 'checkbox'; c.checked = true; c.setAttribute('aria-label', label); return c; };
    const hit = (c) => { const l = document.createElement('label'); l.className = 'hit'; l.appendChild(c); return l; }; // bigger click target
    if (checkable) {
      const all = box(`Add all: ${title}`);
      all.onchange = () => {
        const v = all.checked; // read once: the listener below changes all.checked while rows update
        wrap.checks.forEach((c) => { if (!c.disabled && c.checked !== v) { c.checked = v; c.dispatchEvent(new Event('change', { bubbles: true })); } });
      };
      // The header box follows the rows: ticked when every usable row is, a dash when only some are.
      wrap.addEventListener('change', () => {
        const on = wrap.checks.filter((c) => !c.disabled);
        all.checked = on.length > 0 && on.every((c) => c.checked);
        all.indeterminate = !all.checked && on.some((c) => c.checked);
      });
      const th = document.createElement('th'); th.className = 'c'; th.appendChild(hit(all)); tr.appendChild(th);
    }
    for (const name of headers) { const th = document.createElement('th'); th.textContent = name; tr.appendChild(th); }
    rows.forEach((row, i) => {
      const r = t.insertRow();
      if (checkable) { const c = box(`Add row ${i + 1}`); wrap.checks.push(c); const td = r.insertCell(); td.className = 'c'; td.appendChild(hit(c)); }
      for (const v of row) r.insertCell().textContent = v ?? ''; // textContent: submission data is untrusted
    });
    const tw = document.createElement('div'); tw.className = 'tw'; tw.appendChild(t); // wide CSVs scroll sideways
    wrap.appendChild(tw);
    return wrap;
  }

  // Fills a <select> with options (text set via Option, so names are never parsed as HTML).
  function fillSelect(select, items, savedKey, emptyText) {
    select.replaceChildren(...items.map((it) => new Option(it.label, it.value)));
    if (!items.length) { select.append(new Option(emptyText, '')); return; }
    const saved = localStorage.getItem(savedKey);
    if (items.some((it) => it.value === saved)) select.value = saved;
  }

  return { createPanel, table, fillSelect };
})();
