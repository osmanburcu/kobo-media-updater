// Kobo Media Updater panel. Runs inside the open Kobo form page, with the user's own sign-in.
// Adds the answers to one question that are missing from one of the form's CSV media files.
// Nothing is changed until the user confirms the preview.
(() => {
  const K = globalThis.KoboSync, UI = globalThis.KoboSyncUI;
  const pick = (cls, label) => `<div class="pick"><label>${label}<select class="${cls}"><option value="">Loading…</option></select></label></div>`;
  const VALID = `<div class="pick"><label>Validation status<select class="valid">
      <option value="">Any status</option><option value="validation_status_approved">Approved only</option>
      <option value="validation_status_on_hold">On hold only</option><option value="validation_status_not_approved">Not approved only</option>
    </select></label></div>`;
  const P = UI.createPanel('Kobo Media Updater', [{ id: 'upd', label: 'Update media',
    hint: "Adds the answers to a question that are not yet in one of this form's CSV media files, so the list keeps up with what is recorded in the field.",
    guide: ["Open the form in Kobo (the address shows #/forms/…) and click the extension icon.",
      "Pick the **media file** to update and the **question** whose answers should be in it.",
      "Pick the **CSV column** to compare with. Optional: choose questions to fill the file's other columns, and a **date range** or **validation status**.",
      "Click **Scan**. The preview lists the answers that are not yet in the file, one new row each. Untick rows you don't want.",
      "Click **Update media**. A backup of the file goes to your Downloads folder, the file is replaced and the form is redeployed. Enumerators refresh the blank form to get the new list."],
    extra: pick('media', 'Media file (CSV)') + pick('question', 'Question to check') + pick('column', 'CSV column to compare with') + VALID
      + '<div class="fill" style="flex-basis:100%"></div>' }]);

  const uid = (location.href.match(/#\/forms\/(a[A-Za-z0-9]+)/) || [])[1];
  if (!uid) { P.stop('Open a Kobo form first (the address must contain #/forms/<form id>/...), then click the extension again.'); return; }
  const tab = P.tabs.upd, $ = tab.$;

  // ---------- Kobo API helpers ----------
  const csrf = () => (document.cookie.match(/(?:^|;\s*)(?:kpi_)?csrftoken=([^;]+)/) || [])[1] || '';
  async function api(url, opts = {}) {
    const r = await fetch(url, { credentials: 'same-origin', ...opts,
      headers: { Accept: 'application/json', 'X-CSRFToken': csrf(), ...(opts.headers || {}) } });
    if (!r.ok) {
      const body = (await r.text()).slice(0, 300);
      if (r.status === 401 || r.status === 403) throw new Error(`Kobo refused ${opts.method || 'GET'} (${r.status}). You need "Manage project" permission on the form and must be logged in. ${body}`);
      throw new Error(`${opts.method || 'GET'} ${url} failed (${r.status}): ${body}`);
    }
    return r;
  }
  const json = async (url) => (await api(url)).json();
  const form = (obj) => ({ headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(obj) });
  const decode = (buf) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(buf); // keep a BOM if the file has one
  const toDataUrl = (text) => new Promise((ok, no) => {
    const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no;
    fr.readAsDataURL(new Blob([text], { type: 'text/csv' }));
  });
  const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  function saveBackup(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = name.replace(/\.csv$/i, '') + `_backup_${stamp()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const assetUrl = `${location.origin}/api/v2/assets/${uid}/`;
  const csvFiles = async () => ((await json(`${assetUrl}files/?file_type=form_media&format=json`)).results || [])
    .filter((f) => /\.csv$/i.test(f.metadata?.filename || ''));
  const readText = async (file) => decode(await (await api(file.content)).arrayBuffer());
  const fileName = (f) => f.metadata.filename;

  // ---------- Pickers (remembered per form in this browser) ----------
  const key = (k) => `kmu:${uid}:${k}`;
  let asset, files = [], questions = [];
  const header = new Map(); // file name -> CSV column names
  const qLabel = (q) => (q.label && q.label !== q.name ? `${q.label} (${q.name})` : q.name);
  const mediaOf = () => files.find((f) => fileName(f) === $('.media').value); // by name: Kobo gives a replaced file a new id

  // One select per other CSV column: "leave empty" or a question; a column named like a question fills from it.
  function showFill() {
    const box = $('.fill'), media = mediaOf(), col = $('.column').value;
    box.replaceChildren();
    const others = (header.get($('.media').value) || []).filter((h) => h && h !== col);
    if (!others.length) return;
    const saved = JSON.parse(localStorage.getItem(key(`fill:${fileName(media)}`)) || '{}');
    const cap = document.createElement('div');
    cap.style.cssText = 'font-size:12px;font-weight:500;margin-bottom:6px';
    cap.textContent = 'Fill the other columns of new rows from (optional)';
    const grid = document.createElement('div');
    grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px 16px';
    for (const h of others) {
      const wrap = document.createElement('div'); wrap.className = 'pick';
      const label = document.createElement('label'); label.append(h); // textContent: column names come from the file
      const sel = document.createElement('select'); sel.dataset.col = h;
      sel.append(new Option('Leave empty', ''), ...questions.map((q) => new Option(qLabel(q), q.path)));
      const def = h in saved ? saved[h] : questions.find((q) => q.name === h)?.path || '';
      if ([...sel.options].some((o) => o.value === def)) sel.value = def;
      label.append(sel); wrap.append(label); grid.append(wrap);
    }
    box.append(cap, grid);
  }

  async function showColumns() {
    const media = mediaOf();
    if (!media) return;
    if (!header.has(fileName(media))) header.set(fileName(media), (K.parseCsv(await readText(media))[0] || []).map((h) => h.trim()));
    const cols = header.get(fileName(media));
    UI.fillSelect($('.column'), cols.filter(Boolean).map((h) => ({ label: h, value: h })), key(`col:${fileName(media)}`), 'The file has no header row');
    if (!localStorage.getItem(key(`col:${fileName(media)}`))) {
      const q = questions.find((x) => x.path === $('.question').value);
      const guess = cols.find((h) => h === q?.name) || cols.find((h) => h === 'name');
      if (guess) $('.column').value = guess;
    }
    showFill();
  }

  (async () => {
    try {
      asset = await json(`${assetUrl}?format=json`);
      if (asset.asset_type !== 'survey') throw new Error(`"${asset.name}" is not a form.`);
      questions = K.formQuestions(asset.content?.survey);
      const all = await csvFiles();
      files = all.filter((f) => !f.metadata.redirect_url);
      const linked = all.length - files.length;
      if (linked) tab.log(`${linked} CSV file(s) are linked by URL and can't be updated here. Upload the file itself under Settings > Media to use it.`, 'warn');
      if (!files.length) throw new Error(`"${asset.name}" has no uploaded CSV media file. Add one under Settings > Media first.`);
      UI.fillSelect($('.media'), files.map((f) => ({ label: fileName(f), value: fileName(f) })), key('media'), '');
      UI.fillSelect($('.question'), questions.map((q) => ({ label: qLabel(q), value: q.path })), key('question'), 'No questions found');
      $('.media').onchange = () => showColumns().catch(tab.fail);
      $('.question').onchange = () => { if (!localStorage.getItem(key(`col:${fileName(mediaOf())}`))) showColumns().catch(tab.fail); };
      $('.column').onchange = showFill;
      await showColumns();
    } catch (e) { tab.fail(e); $('.scan').disabled = true; }
  })();

  // ---------- Scan -> preview -> update ----------
  tab.onScan(async (query) => {
    const media = mediaOf(), q = questions.find((x) => x.path === $('.question').value), col = $('.column').value;
    if (!media || !q || !col) throw new Error('Pick the media file, the question and the CSV column first.');
    const name = fileName(media);
    const fill = Object.fromEntries([...$('.fill').querySelectorAll('select')].filter((s) => s.value).map((s) => [s.dataset.col, s.value]));
    localStorage.setItem(key('media'), name);
    localStorage.setItem(key('question'), q.path);
    localStorage.setItem(key(`col:${name}`), col);
    localStorage.setItem(key(`fill:${name}`), JSON.stringify(Object.fromEntries([...$('.fill').querySelectorAll('select')].map((s) => [s.dataset.col, s.value]))));

    const text = await readText(media); // fresh copy: someone may have changed it since the panel opened
    const rows = K.parseCsv(text);
    tab.log(`Form: ${asset.name} · ${name}: ${Math.max(rows.length - 1, 0)} rows · checking "${q.name}" against column "${col}"`);
    tab.log(tab.rangeText(query));
    const sel = $('.valid');
    tab.log(`Validation status: ${sel.selectedOptions[0].text}`);
    const fields = [...new Set(['_id', '_validation_status', q.path, ...Object.values(fill)])];
    let url = `${assetUrl}data/?format=json&limit=1000&fields=${encodeURIComponent(JSON.stringify(fields))}`;
    const filter = K.validationQuery(query, sel.value);
    if (filter) url += `&query=${encodeURIComponent(JSON.stringify(filter))}`;
    const subs = [];
    while (url) {
      const page = await json(url);
      subs.push(...page.results);
      tab.log(`Read ${subs.length} of ${page.count} submissions…`);
      url = page.next;
    }

    const found = K.newValues(subs, text, col, q.path, fill);
    const status = new Map(subs.map((s) => [s._id, s._validation_status?.label || 'not validated']));
    const tbl = UI.table(`${name} – new rows`, ['submission _id', 'validation', ...(rows[0] || [])],
      found.map((f) => [f.submission, status.get(f.submission), ...f.row]), true);
    $('.preview').append(tbl);
    if (!found.length) { tab.log(`Every answer to "${q.name}" is already in ${name}. Nothing to add.`, 'ok'); return null; }
    tab.log(`${found.length} answer(s) are not yet in ${name}.`);

    let chosen = [];
    return { applyLabel: 'Update media',
      ready: () => ((chosen = found.filter((_, i) => tbl.checks[i].checked)).length ? '' : 'No rows are ticked. Tick the rows to add, or click Cancel.'),
      apply: async (log) => {
        // Stop if someone changed the file after the preview, so their rows are not overwritten.
        const now = (await csvFiles()).find((f) => fileName(f) === name);
        if (!now || now.metadata.hash !== media.metadata.hash) throw new Error(`${name} was changed or removed since the preview. Click Scan again.`);
        const newText = K.appendRows(text, chosen.map((f) => f.row));
        saveBackup(name, text);
        const upload = async (t) => api(`${assetUrl}files/`, { method: 'POST', ...form({ description: 'default', file_type: 'form_media',
          metadata: JSON.stringify({ filename: name }), base64Encoded: await toDataUrl(t) }) });
        await api(`${assetUrl}files/${media.uid}/`, { method: 'DELETE' });
        try { await upload(newText); } catch (e) {
          await upload(text).catch(() => log(`Could not put the old ${name} back. Upload the backup from your Downloads folder under Settings > Media.`, 'err'));
          throw e;
        }
        log(`${name}: ${chosen.length} row(s) added. Backup saved to Downloads.`, 'ok');
        if (asset.deployment__active) {
          const fresh = await json(`${assetUrl}?format=json`); // redeploy the latest version, not the one seen when the panel opened
          await api(`${assetUrl}deployment/`, { method: 'PATCH', ...form({ active: true, version_id: fresh.version_id }) });
          log(`"${asset.name}" redeployed. Enumerators should refresh the blank form to get the new list.`, 'ok');
        } else log(`"${asset.name}" is not deployed, so it was not redeployed. Deploy it when ready.`, 'ok');
        // The replaced file has a new id and hash: reload the list so the next Scan reads the new file.
        files = (await csvFiles()).filter((f) => !f.metadata.redirect_url);
      } };
  });
})();
