/* Minimal, dependency-free .xlsx reader (first worksheet → array of row objects).
   Uses the browser's native DecompressionStream('deflate-raw'). */
(function () {
  'use strict';
  const td = new TextDecoder('utf-8');

  async function inflateRaw(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), files = {};
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a zip/xlsx file');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Bad central directory');
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
      const lnlen = dv.getUint16(off + 26, true), lelen = dv.getUint16(off + 28, true);
      const start = off + 30 + lnlen + lelen;
      files[name] = { method, data: u8.subarray(start, start + csize) };
      p += 46 + nlen + elen + clen;
    }
    return {
      async text(name) {
        const f = files[name];
        if (!f) return null;
        const raw = f.method === 8 ? await inflateRaw(f.data) : f.data;
        return td.decode(raw);
      }
    };
  }

  const parse = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const colIndex = (ref) => {
    const letters = ref.replace(/[0-9]/g, '');
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  };

  async function read(buf) {
    const zip = await unzip(buf);
    const shared = [];
    const ss = await zip.text('xl/sharedStrings.xml');
    if (ss) {
      parse(ss).querySelectorAll('si').forEach((si) => {
        let t = '';
        si.querySelectorAll('t').forEach((x) => { t += x.textContent; });
        shared.push(t);
      });
    }
    // resolve first sheet path via workbook relationships
    let sheetPath = 'xl/worksheets/sheet1.xml';
    try {
      const wb = parse(await zip.text('xl/workbook.xml'));
      const first = wb.getElementsByTagName('sheet')[0];
      const rid = first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const rels = parse(await zip.text('xl/_rels/workbook.xml.rels'));
      for (const r of rels.getElementsByTagName('Relationship')) {
        if (r.getAttribute('Id') === rid) {
          const t = r.getAttribute('Target').replace(/^\/?xl\//, '');
          sheetPath = 'xl/' + t.replace(/^\//, '');
        }
      }
    } catch (e) { /* fall back to sheet1 */ }
    const sheet = parse(await zip.text(sheetPath));
    const rows = [];
    for (const row of sheet.getElementsByTagName('row')) {
      const vals = [];
      for (const c of row.getElementsByTagName('c')) {
        const idx = colIndex(c.getAttribute('r') || 'A1');
        const t = c.getAttribute('t');
        let v = '';
        if (t === 'inlineStr') {
          const is = c.getElementsByTagName('is')[0];
          v = is ? is.textContent : '';
        } else {
          const vEl = c.getElementsByTagName('v')[0];
          v = vEl ? vEl.textContent : '';
          if (t === 's') v = shared[parseInt(v, 10)] || '';
          else if (t === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
        }
        vals[idx] = v;
      }
      rows.push(vals);
    }
    if (!rows.length) return [];
    const head = rows[0].map((h) => String(h || '').trim().toLowerCase());
    return rows.slice(1).filter((r) => r && r.some((x) => x !== undefined && x !== '')).map((r) => {
      const o = {};
      head.forEach((h, i) => { if (h) o[h] = r[i] === undefined ? '' : String(r[i]).trim(); });
      return o;
    });
  }

  window.NVXlsx = Object.freeze({ read });
})();
