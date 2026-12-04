// Pure logic (no network): CSV reading/writing, the form's questions, and which values are new.
globalThis.KoboSync = (() => {
  // RFC 4180 parser: quoted fields, "" escapes, CRLF or LF.
  function parseCsv(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') quoted = false;
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  const csvRow = (values) => values.map((v) => '"' + String(v ?? '').trim().replace(/"/g, '""') + '"').join(',');

  // Appends to the original text so existing rows stay byte-for-byte unchanged.
  function appendRows(text, rows) {
    if (!rows.length) return text;
    const sep = text === '' || text.endsWith('\n') ? '' : '\r\n';
    return text + sep + rows.map(csvRow).join('\r\n') + '\r\n';
  }

  // Kobo data API filters ('' = any status; dates YYYY-MM-DD, "to" inclusive, UTC).
  const validationQuery = (query, uid) => (uid ? { ...query, '_validation_status.uid': uid } : query);
  function dateQuery(from, to) {
    if (from && to && from > to) throw new Error('The "From" date is after the "To" date.');
    const range = {};
    if (from) range.$gte = from;
    if (to) range.$lt = new Date(Date.parse(to + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
    return Object.keys(range).length ? { _submission_time: range } : null;
  }

  // The form's questions that hold one answer per submission: { name, path (data key, e.g. grp/q), label }.
  // Left out: notes, groups themselves, device metadata, and questions inside repeats (many answers each).
  const SKIP = new Set(['note', 'start', 'end', 'today', 'deviceid', 'username', 'phonenumber', 'simserial',
    'subscriberid', 'audit', 'begin_kobomatrix', 'end_kobomatrix']);
  function formQuestions(survey) {
    const out = [], stack = [];
    for (const r of survey || []) {
      const name = r.$autoname || r.name;
      if (r.type === 'begin_group' || r.type === 'begin_repeat') { stack.push({ name, repeat: r.type === 'begin_repeat' }); continue; }
      if (r.type === 'end_group' || r.type === 'end_repeat') { stack.pop(); continue; }
      if (!name || SKIP.has(r.type) || stack.some((g) => g.repeat)) continue;
      const label = Array.isArray(r.label) ? r.label.find(Boolean) : r.label;
      out.push({ name, path: [...stack.map((g) => g.name), name].join('/'), label: String(label || '').replace(/<[^>]*>/g, '').trim() });
    }
    return out;
  }

  // Answers to `path` that are not yet in column `col` of the CSV, one row each (first submission wins).
  // fill: { otherColumn: questionPath } copies answers from the same submission into the new row.
  // Values are compared exactly after trimming spaces, as Kobo's pulldata()/search() do.
  function newValues(subs, csvText, col, path, fill = {}) {
    const rows = parseCsv(csvText);
    const header = rows[0] || [];
    const at = header.indexOf(col);
    if (at < 0) throw new Error(`The CSV has no column "${col}".`);
    const seen = new Set(rows.slice(1).map((r) => (r[at] || '').trim()).filter(Boolean));
    const v = (s, p) => String(s[p] ?? '').trim();
    const out = [];
    for (const s of subs) {
      const value = v(s, path);
      if (!value || seen.has(value)) continue;
      seen.add(value);
      out.push({ submission: s._id, value, row: header.map((h, i) => (i === at ? value : fill[h] ? v(s, fill[h]) : '')) });
    }
    return out;
  }

  return { parseCsv, csvRow, appendRows, validationQuery, dateQuery, formQuestions, newValues };
})();
