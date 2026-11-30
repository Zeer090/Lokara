/**
 * xlsxTemplate.js — Zero-dependency OOXML (.xlsx) generator
 * Menghasilkan file Excel (.xlsx) rapi dengan:
 * - Header biru bold + teks putih
 * - Border tipis di seluruh sel (termasuk baris kosong siap isi)
 * - Lebar kolom proporsional & tinggi baris lega
 * - Freeze header row
 * Kompatibel dengan Excel, LibreOffice, Google Sheets
 */

// ─── CRC32 ────────────────────────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++)
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// ─── ZIP (STORE, no compression) ─────────────────────────────────────────────
function createZip(entries) {
  const enc = new TextEncoder();
  const localHeaders = [];
  const centralHeaders = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameB = enc.encode(name);
    const dataB = typeof content === 'string' ? enc.encode(content) : content;
    const crc   = crc32(dataB);
    const size  = dataB.length;

    // Local file header
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);  // sig
    lh.setUint16(4, 20, true);          // version needed
    lh.setUint16(6, 0x0800, true);      // general purpose (UTF-8)
    lh.setUint16(8, 0, true);           // compression = STORE
    lh.setUint16(10, 0, true);          // mod time
    lh.setUint16(12, 0, true);          // mod date
    lh.setUint32(14, crc, true);
    lh.setUint32(18, size, true);
    lh.setUint32(22, size, true);
    lh.setUint16(26, nameB.length, true);
    lh.setUint16(28, 0, true);

    localHeaders.push(new Uint8Array(lh.buffer), nameB, dataB);

    // Central directory header
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, 0, true);
    ch.setUint16(14, 0, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, size, true);
    ch.setUint32(24, size, true);
    ch.setUint16(28, nameB.length, true);
    ch.setUint16(30, 0, true);  // extra
    ch.setUint16(32, 0, true);  // comment
    ch.setUint16(34, 0, true);  // disk start
    ch.setUint16(36, 0, true);  // internal attrs
    ch.setUint32(38, 0, true);  // external attrs
    ch.setUint32(42, offset, true);
    centralHeaders.push(new Uint8Array(ch.buffer), nameB);

    offset += 30 + nameB.length + size;
  }

  const centralSize = centralHeaders.reduce((s, p) => s + p.length, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(4, 0, true);
  eocd.setUint16(6, 0, true);
  eocd.setUint16(8, entries.length, true);
  eocd.setUint16(10, entries.length, true);
  eocd.setUint32(12, centralSize, true);
  eocd.setUint32(16, offset, true);
  eocd.setUint16(20, 0, true);

  return new Blob(
    [...localHeaders, ...centralHeaders, new Uint8Array(eocd.buffer)],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx) {
  let s = '', n = idx + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// ─── Main export ──────────────────────────────────────────────────────────────
export function downloadJadwalXlsxTemplate({
  filename = 'template_jadwal_kuliah_smartspace.xlsx',
  rooms = [],
} = {}) {
  const r1 = rooms[0]?.nama || 'Lab Komputer 1';
  const r2 = rooms[1]?.nama || 'Lab Komputer 2';
  const r3 = rooms[2]?.nama || r1;

  const headers    = ['mata_kuliah', 'dosen', 'prodi', 'tanggal', 'jam', 'ruangan'];
  const colWidths  = [32, 28, 24, 16, 16, 24];

  const sampleRows = [
    ['Kecerdasan Buatan',      'Dr. Rina M.Kom.',       'Teknik Informatika', '2026-12-01', '08:00-10:00', r1],
    ['Pemrograman Web',        'Budi Santoso M.Kom.',   'Teknik Informatika', '2026-12-01', '10:30-12:30', r2],
    ['Basis Data Lanjut',      'Siti Nurhaliza M.Kom.', 'Sistem Informasi',   '2026-12-02', '13:00-15:00', r3],
    ['Jaringan Komputer',      'Andi Wijaya M.T.',      'Sistem Informasi',   '2026-12-03', '08:00-10:00', r1],
    ['Metodologi Penelitian',  'Prof. Hendra M.Sc.',    'Teknik Informatika', '2026-12-04', '13:30-15:30', r2],
  ];

  const EMPTY_ROWS = 15;
  const rowsXml   = [];

  // Row 1: header (style 1 — biru bold)
  rowsXml.push(
    `<row r="1" ht="28" customHeight="1">${headers
      .map((h, c) => `<c r="${colLetter(c)}1" s="1" t="inlineStr"><is><t>${escXml(h)}</t></is></c>`)
      .join('')}</row>`
  );

  // Sample rows (style 2 zebra-white / style 3 zebra-light)
  sampleRows.forEach((row, idx) => {
    const rNum    = idx + 2;
    const styleId = idx % 2 === 0 ? 2 : 3;
    rowsXml.push(
      `<row r="${rNum}" ht="22" customHeight="1">${row
        .map((val, c) => `<c r="${colLetter(c)}${rNum}" s="${styleId}" t="inlineStr"><is><t>${escXml(val)}</t></is></c>`)
        .join('')}</row>`
    );
  });

  // Empty bordered rows (style 4)
  for (let i = 0; i < EMPTY_ROWS; i++) {
    const rNum = sampleRows.length + 2 + i;
    rowsXml.push(
      `<row r="${rNum}" ht="22" customHeight="1">${headers
        .map((_, c) => `<c r="${colLetter(c)}${rNum}" s="4"/>`)
        .join('')}</row>`
    );
  }

  const lastRow  = 1 + sampleRows.length + EMPTY_ROWS;
  const colsXml  = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  // ── [Content_Types].xml ───────────────────────────────────────────────────
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml"  ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml"            ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml"   ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml"              ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml"       ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`;

  // ── _rels/.rels ───────────────────────────────────────────────────────────
  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  // ── xl/workbook.xml ───────────────────────────────────────────────────────
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <fileVersion appName="xl" lastEdited="5" lowestEdited="5" rupBuild="9303"/>
  <workbookPr defaultThemeVersion="124226"/>
  <bookViews>
    <workbookView xWindow="240" yWindow="15" windowWidth="16095" windowHeight="9660"/>
  </bookViews>
  <sheets>
    <sheet name="Jadwal Kuliah" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  // ── xl/_rels/workbook.xml.rels ────────────────────────────────────────────
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"    Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"       Target="styles.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

  // ── xl/sharedStrings.xml (empty, required by some parsers) ────────────────
  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="0" uniqueCount="0"/>`;

  // ── xl/worksheets/sheet1.xml ──────────────────────────────────────────────
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
           xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <dimension ref="A1:F${lastRow}"/>
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      <selection pane="bottomLeft" activeCell="A2" sqref="A2"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="22" customHeight="1"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml.join('')}</sheetData>
  <pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
</worksheet>`;

  // ── xl/styles.xml ─────────────────────────────────────────────────────────
  // Font order inside <font>: b, i, strike, condense, extend, shadow, outline,
  //   sz, u, vertAlign, color, name, family, charset, scheme  (strict ordering)
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font>
      <sz val="11"/>
      <color rgb="FF0F172A"/>
      <name val="Calibri"/>
      <family val="2"/>
      <scheme val="minor"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FFFFFFFF"/>
      <name val="Calibri"/>
      <family val="2"/>
      <scheme val="minor"/>
    </font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border>
      <left/><right/><top/><bottom/><diagonal/>
    </border>
    <border>
      <left   style="thin"><color rgb="FFCBD5E1"/></left>
      <right  style="thin"><color rgb="FFCBD5E1"/></right>
      <top    style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="5">
    <!-- 0: default -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <!-- 1: header blue bold white -->
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0"
        applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 2: data row white -->
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0"
        applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
    <!-- 3: data row light-gray -->
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0"
        applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
    <!-- 4: empty row (border only) -->
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0"
        applyBorder="1" applyAlignment="1">
      <alignment vertical="center"/>
    </xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;

  // ── Zip it up ─────────────────────────────────────────────────────────────
  const blob = createZip([
    { name: '[Content_Types].xml',          content: contentTypesXml   },
    { name: '_rels/.rels',                  content: rootRelsXml       },
    { name: 'xl/workbook.xml',             content: workbookXml       },
    { name: 'xl/_rels/workbook.xml.rels',  content: workbookRelsXml   },
    { name: 'xl/sharedStrings.xml',        content: sharedStringsXml  },
    { name: 'xl/styles.xml',              content: stylesXml         },
    { name: 'xl/worksheets/sheet1.xml',   content: sheetXml          },
  ]);

  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
