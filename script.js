(function () {
  'use strict';

  const DEFAULT_DATA = {
    title: 'مؤسسة الماسه فيصل السعيد',
    rows: [
      { label: 'الرقم الموحد', value: '7052566085', ltr: true },
      { label: 'رقم العضوية', value: '205001149597', ltr: true },
      { label: 'رقم الوثيقة', value: '205-7762', ltr: true },
      { label: 'تاريخ الطلب', value: '2026-11-11', ltr: true },
      {
        label: 'تم بواسطة',
        value: 'الماسة فيصل عبدالفتاح محمد سعيد',
        ltr: false,
        isName: true,
      },
    ],
    disclaimer: [
      'تم إصدار هذا الختم بناءً على طلب المشترك، وتخلي غرفة ينبع التي تم تقديم الطلب من خلالها',
      'مسؤوليتها عن محتواها ، للتحقق من الختم من خلال الرابط او امسح رمز الإستجابة السريعة',
    ],
    qrUrl:
      'https://tujar.fsc.org.sa/document-verification?documentNumber=205-7762&&subscriptionNumber=205001149597',
  };

  function cloneDefaultData() {
    return {
      title: DEFAULT_DATA.title,
      rows: DEFAULT_DATA.rows.map((r) => ({ ...r })),
      disclaimer: DEFAULT_DATA.disclaimer.slice(),
      qrUrl: DEFAULT_DATA.qrUrl,
    };
  }

  let cardData = cloneDefaultData();
  let isEditing = false;
  let qrCustomUrl = false;
  let currentQrMatrix = null;

  // --- GF(256) & Reed-Solomon Multi-Version QR Encoder (Versions 1..16, EC=Q) ---
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGenPoly(ecLen) {
    let g = [1];
    for (let i = 0; i < ecLen; i++) {
      const nxt = new Array(g.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < g.length; j++) {
        nxt[j] ^= g[j];
        nxt[j + 1] ^= gfMul(g[j], factor);
      }
      g = nxt;
    }
    return g;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen);
    const res = data.concat(new Array(ecLen).fill(0));
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function bchFormat(ecBits2, mask3) {
    const data = (ecBits2 << 3) | mask3;
    let rem = data << 10;
    const poly = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0b101010000010010;
  }

  function bchVersion(ver) {
    let rem = ver << 12;
    const poly = 0b1111100100101;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 12);
    }
    return (ver << 12) | rem;
  }

  // ISO/IEC 18004 EC=Q specs for Versions 1..16
  // [ver, totalCW, ecPerBlk, g1Cnt, g1Data, g2Cnt, g2Data, alignCenters, remBits]
  const QR_Q_SPECS = [
    [1, 26, 13, 1, 13, 0, 0, [], 0],
    [2, 44, 22, 1, 22, 0, 0, [6, 18], 7],
    [3, 70, 18, 2, 17, 0, 0, [6, 22], 7],
    [4, 100, 26, 2, 24, 0, 0, [6, 26], 7],
    [5, 134, 18, 2, 15, 2, 16, [6, 30], 7],
    [6, 172, 24, 4, 19, 0, 0, [6, 34], 7],
    [7, 196, 18, 2, 14, 4, 15, [6, 22, 38], 0],
    [8, 242, 22, 4, 18, 2, 19, [6, 24, 42], 0],
    [9, 292, 20, 4, 16, 4, 17, [6, 26, 46], 0],
    [10, 346, 24, 6, 19, 2, 20, [6, 28, 50], 0],
    [11, 404, 28, 4, 22, 4, 23, [6, 30, 54], 0],
    [12, 466, 26, 4, 20, 6, 21, [6, 32, 58], 0],
    [13, 532, 24, 8, 20, 4, 21, [6, 34, 62], 0],
    [14, 581, 20, 11, 16, 5, 17, [6, 26, 46, 66], 3],
    [15, 655, 30, 5, 24, 7, 25, [6, 26, 48, 70], 3],
    [16, 733, 24, 15, 19, 2, 20, [6, 26, 50, 74], 3],
  ];

  function encodeQR(text) {
    const rawBytes = Array.from(new TextEncoder().encode(text || ' '));
    let spec = null;
    for (const s of QR_Q_SPECS) {
      const dataCWCount = s[3] * s[4] + s[5] * s[6];
      const countBits = s[0] <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + rawBytes.length * 8;
      if (neededBits <= dataCWCount * 8) {
        spec = s;
        break;
      }
    }
    if (!spec) {
      spec = QR_Q_SPECS[QR_Q_SPECS.length - 1];
    }

    const [ver, , ecPerBlk, g1Cnt, g1Data, g2Cnt, g2Data, alignCenters] = spec;
    const dataCWCount = g1Cnt * g1Data + g2Cnt * g2Data;
    const countBits = ver <= 9 ? 8 : 16;
    const maxBytes = Math.floor((dataCWCount * 8 - 4 - countBits) / 8);
    const bytes = rawBytes.slice(0, maxBytes);

    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4);
    pushBits(bytes.length, countBits);
    for (const b of bytes) pushBits(b, 8);

    const capacityBits = dataCWCount * 8;
    pushBits(0, Math.min(4, capacityBits - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let pi = 0;
    while (bits.length < capacityBits) {
      pushBits(padBytes[pi % 2], 8);
      pi++;
    }

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      dataCW.push(v);
    }

    const sizes = [];
    for (let i = 0; i < g1Cnt; i++) sizes.push(g1Data);
    for (let i = 0; i < g2Cnt; i++) sizes.push(g2Data);

    const dataBlocks = [];
    const ecBlocks = [];
    let off = 0;
    for (const sz of sizes) {
      const blk = dataCW.slice(off, off + sz);
      off += sz;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlk));
    }

    const maxDataLen = Math.max(g1Data, g2Data);
    const allCW = [];
    for (let col = 0; col < maxDataLen; col++) {
      for (let b = 0; b < sizes.length; b++) {
        if (col < dataBlocks[b].length) allCW.push(dataBlocks[b][col]);
      }
    }
    for (let col = 0; col < ecPerBlk; col++) {
      for (let b = 0; b < sizes.length; b++) {
        allCW.push(ecBlocks[b][col]);
      }
    }

    const N = 17 + 4 * ver;
    const grid = Array.from({ length: N }, () => new Array(N).fill(0));
    const isFunc = Array.from({ length: N }, () => new Array(N).fill(false));

    const setMod = (r, c, v, fn = true) => {
      grid[r][c] = v ? 1 : 0;
      if (fn) isFunc[r][c] = true;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= N || c < 0 || c >= N) continue;
          const on =
            dr >= 0 &&
            dr <= 6 &&
            dc >= 0 &&
            dc <= 6 &&
            (dr === 0 ||
              dr === 6 ||
              dc === 0 ||
              dc === 6 ||
              (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, on, true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, N - 7);
    drawFinder(N - 7, 0);

    for (let i = 0; i < N; i++) {
      if (!isFunc[6][i]) setMod(6, i, i % 2 === 0, true);
      if (!isFunc[i][6]) setMod(i, 6, i % 2 === 0, true);
    }

    for (const ar of alignCenters) {
      for (const ac of alignCenters) {
        const isTopLeft = ar === 6 && ac === 6;
        const isTopRight = ar === 6 && ac === alignCenters[alignCenters.length - 1];
        const isBotLeft = ar === alignCenters[alignCenters.length - 1] && ac === 6;
        if (isTopLeft || isTopRight || isBotLeft) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const on =
              Math.abs(dr) === 2 ||
              Math.abs(dc) === 2 ||
              (dr === 0 && dc === 0);
            setMod(ar + dr, ac + dc, on, true);
          }
        }
      }
    }

    setMod(N - 8, 8, 1, true);

    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = true;
        isFunc[i][8] = true;
      }
    }
    for (let i = N - 8; i < N; i++) isFunc[8][i] = true;
    for (let i = N - 7; i < N; i++) isFunc[i][8] = true;

    if (ver >= 7) {
      const verBits = bchVersion(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (verBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = i % 3;
        setMod(a, N - 11 + b, bit, true);
        setMod(N - 11 + b, a, bit, true);
      }
    }

    const allBits = [];
    for (const cw of allCW) {
      for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
    }

    let bitIdx = 0;
    let up = true;
    for (let c = N - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (let step = 0; step < N; step++) {
        const r = up ? N - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const cc = c - dc;
          if (!isFunc[r][cc]) {
            grid[r][cc] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          }
        }
      }
      up = !up;
    }

    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];

    const applyMaskAndFmt = (m) => {
      const out = grid.map((row) => row.slice());
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (!isFunc[r][c] && maskFns[m](r, c)) out[r][c] ^= 1;
        }
      }
      const fmt = bchFormat(0b11, m);
      const c1 = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
      ];
      const c2 = [
        [N - 1, 8], [N - 2, 8], [N - 3, 8], [N - 4, 8], [N - 5, 8], [N - 6, 8], [N - 7, 8],
        [8, N - 8], [8, N - 7], [8, N - 6], [8, N - 5], [8, N - 4], [8, N - 3], [8, N - 2], [8, N - 1],
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >> (14 - i)) & 1;
        out[c1[i][0]][c1[i][1]] = bit;
        out[c2[i][0]][c2[i][1]] = bit;
      }
      return out;
    };

    const penalty = (mat) => {
      let score = 0;
      for (let r = 0; r < N; r++) {
        let runC = 1;
        let runR = 1;
        for (let i = 1; i < N; i++) {
          if (mat[r][i] === mat[r][i - 1]) runR++;
          else {
            if (runR >= 5) score += 3 + (runR - 5);
            runR = 1;
          }
          if (mat[i][r] === mat[i - 1][r]) runC++;
          else {
            if (runC >= 5) score += 3 + (runC - 5);
            runC = 1;
          }
        }
        if (runR >= 5) score += 3 + (runR - 5);
        if (runC >= 5) score += 3 + (runC - 5);
      }
      for (let r = 0; r < N - 1; r++) {
        for (let c = 0; c < N - 1; c++) {
          const v = mat[r][c];
          if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
            score += 3;
          }
        }
      }
      const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
      const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c <= N - 11; c++) {
          let m1h = true, m2h = true, m1v = true, m2v = true;
          for (let k = 0; k < 11; k++) {
            if (mat[r][c + k] !== p1[k]) m1h = false;
            if (mat[r][c + k] !== p2[k]) m2h = false;
            if (mat[c + k][r] !== p1[k]) m1v = false;
            if (mat[c + k][r] !== p2[k]) m2v = false;
          }
          if (m1h || m2h) score += 40;
          if (m1v || m2v) score += 40;
        }
      }
      let dark = 0;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) dark += mat[r][c];
      }
      const pct = (dark * 100) / (N * N);
      score += Math.floor(Math.abs(pct - 50) / 5) * 10;
      return score;
    };

    let bestScore = Infinity;
    let bestMat = null;
    for (let m = 0; m < 8; m++) {
      const mat = applyMaskAndFmt(m);
      const sc = penalty(mat);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = mat;
      }
    }
    return bestMat;
  }

  function renderQRInto(container, text) {
    const matrix = encodeQR(text);
    currentQrMatrix = matrix;
    const n = matrix.length;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-label', 'QR Code');

    let d = '';
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (matrix[r][c] === 1) {
          const start = c;
          while (c < n && matrix[r][c] === 1) c++;
          d += `M${start} ${r}h${c - start}v1h-${c - start}z`;
        } else {
          c++;
        }
      }
    }

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', '#000000');
    svg.appendChild(path);

    container.innerHTML = '';
    container.appendChild(svg);
  }

  // --- Card Rendering & In-place Editing ---
  function stripHtmlOnPaste(e) {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData)
      .getData('text/plain')
      .replace(/[\r\n]+/g, ' ');
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    sel.deleteFromDocument();
    sel.getRangeAt(0).insertNode(document.createTextNode(text));
    sel.collapseToEnd();
    e.target.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function blockEnterKey(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.target.blur();
    }
  }

  function syncDefaultQrFromRows() {
    if (qrCustomUrl) return;
    const subNo = cardData.rows[1].value.trim();
    const docNo = cardData.rows[2].value.trim();
    cardData.qrUrl = `https://tujar.fsc.org.sa/document-verification?documentNumber=${docNo}&&subscriptionNumber=${subNo}`;
    const qrInput = document.getElementById('qrUrlInput');
    if (qrInput) qrInput.value = cardData.qrUrl;
    renderQRInto(document.getElementById('qrWrap'), cardData.qrUrl);
  }

  function makeEditable(el, onChange) {
    // Also ensure pasted plain text never pulls external HTML styling into Noto Sans Arabic
    el.addEventListener('paste', stripHtmlOnPaste);
    el.addEventListener('keydown', blockEnterKey);
    el.addEventListener('input', () => {
      onChange(el.textContent);
    });
  }

  function renderCard() {
    const titleEl = document.getElementById('cardTitle');
    const detailsEl = document.getElementById('detailsList');
    const disclaimerEl = document.getElementById('disclaimer');
    const qrWrapEl = document.getElementById('qrWrap');
    const qrInput = document.getElementById('qrUrlInput');

    titleEl.textContent = cardData.title;
    if (!titleEl.dataset.bound) {
      titleEl.dataset.bound = '1';
      makeEditable(titleEl, (txt) => {
        cardData.title = txt;
      });
    }

    detailsEl.innerHTML = '';
    cardData.rows.forEach((row, idx) => {
      const rowEl = document.createElement('div');
      rowEl.className = row.isName ? 'detail-row detail-row--by' : 'detail-row';

      const labelEl = document.createElement('span');
      labelEl.className = 'detail-label';
      labelEl.textContent = row.label;
      if (isEditing) labelEl.contentEditable = 'true';
      makeEditable(labelEl, (txt) => {
        cardData.rows[idx].label = txt;
      });

      const valueEl = document.createElement('span');
      valueEl.className = 'detail-value';
      if (row.ltr) valueEl.classList.add('detail-value--ltr');
      if (row.isName) valueEl.classList.add('detail-value--name');
      valueEl.textContent = row.value;
      if (isEditing) valueEl.contentEditable = 'true';
      makeEditable(valueEl, (txt) => {
        cardData.rows[idx].value = txt;
        if (idx === 1 || idx === 2) syncDefaultQrFromRows();
      });

      rowEl.appendChild(labelEl);
      rowEl.appendChild(valueEl);
      detailsEl.appendChild(rowEl);
    });

    disclaimerEl.innerHTML = '';
    cardData.disclaimer.forEach((line, idx) => {
      const p = document.createElement('p');
      p.textContent = line;
      if (isEditing) p.contentEditable = 'true';
      makeEditable(p, (txt) => {
        cardData.disclaimer[idx] = txt;
      });
      disclaimerEl.appendChild(p);
    });

    if (qrInput) qrInput.value = cardData.qrUrl;
    renderQRInto(qrWrapEl, cardData.qrUrl);
    applyEditableState();
  }

  function applyEditableState() {
    const card = document.getElementById('card');
    const editBtn = document.getElementById('editBtn');
    const resetBtn = document.getElementById('resetBtn');
    const qrEditor = document.getElementById('qrEditor');
    const titleEl = document.getElementById('cardTitle');

    card.classList.toggle('is-editing', isEditing);
    editBtn.classList.toggle('is-active', isEditing);
    editBtn.textContent = isEditing ? 'حفظ' : 'تعديل';
    resetBtn.hidden = !isEditing;
    qrEditor.hidden = !isEditing;

    titleEl.contentEditable = isEditing ? 'true' : 'false';
    card.querySelectorAll('.detail-label, .detail-value, .disclaimer p').forEach((el) => {
      el.contentEditable = isEditing ? 'true' : 'false';
    });
  }

  // --- Pure-JS PNG & OOXML (.docx) Generator ---
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      tbl[i] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function buildZip(entries) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    const now = new Date();
    const dosTime =
      ((now.getHours() & 0x1f) << 11) |
      ((now.getMinutes() & 0x3f) << 5) |
      ((now.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
      (((now.getMonth() + 1) & 0xf) << 5) |
      (now.getDate() & 0x1f);

    for (const entry of entries) {
      const nameBytes = enc.encode(entry.name);
      const dataBytes =
        typeof entry.data === 'string' ? enc.encode(entry.data) : entry.data;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const lfh = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(lfh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      ldv.setUint16(8, 0, true); // STORE (uncompressed)
      ldv.setUint16(10, dosTime, true);
      ldv.setUint16(12, dosDate, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, size, true);
      ldv.setUint32(22, size, true);
      ldv.setUint16(26, nameBytes.length, true);
      ldv.setUint16(28, 0, true);
      lfh.set(nameBytes, 30);

      localParts.push(lfh, dataBytes);

      // Central Directory Header (46 bytes + name)
      const cdh = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(cdh.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint16(12, dosTime, true);
      cdv.setUint16(14, dosDate, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, size, true);
      cdv.setUint32(24, size, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);

      centralParts.push(cdh);
      offset += lfh.length + dataBytes.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const p of centralParts) centralSize += p.length;

    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(4, 0, true);
    edv.setUint16(6, 0, true);
    edv.setUint16(8, entries.length, true);
    edv.setUint16(10, entries.length, true);
    edv.setUint32(12, centralSize, true);
    edv.setUint32(16, centralOffset, true);
    edv.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) {
      out.set(p, pos);
      pos += p.length;
    }
    for (const p of centralParts) {
      out.set(p, pos);
      pos += p.length;
    }
    out.set(eocd, pos);
    return out;
  }

  function canvasToPngBytes(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('PNG export failed'));
          return;
        }
        blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
      }, 'image/png');
    });
  }

  function renderBackgroundPngBytes() {
    const scale = 2;
    const W = 1024;
    const H = 717;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Fill outer background white
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Clip to inner rounded rectangle (border 8px centered at 4px -> inner radius ~68px)
    function roundedRectPath(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    ctx.save();
    roundedRectPath(4, 4, W - 8, H - 8, 68);
    ctx.clip();

    // Draw SVG watermark paths synchronously via Path2D (never taints canvas on file://)
    const wmSvg = document.getElementById('watermarkSvg');
    if (wmSvg) {
      const paths = wmSvg.querySelectorAll('path');
      paths.forEach((p) => {
        const d = p.getAttribute('d');
        if (!d) return;
        const fill = p.getAttribute('fill') || '#000000';
        const op = parseFloat(p.getAttribute('fill-opacity') || '1');
        ctx.save();
        ctx.globalAlpha = op;
        ctx.fillStyle = fill;
        ctx.fill(new Path2D(d), 'evenodd');
        ctx.restore();
      });
    }
    ctx.restore();

    // Draw outer 8px rounded black border
    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 8;
    roundedRectPath(4, 4, W - 8, H - 8, 68);
    ctx.stroke();
    ctx.restore();

    return canvasToPngBytes(canvas);
  }

  function renderQrPngBytes(matrix) {
    const n = matrix.length;
    const modPx = 12;
    const canvas = document.createElement('canvas');
    canvas.width = n * modPx;
    canvas.height = Math.round(n * modPx * (308 / 285));
    const ctx = canvas.getContext('2d');
    const modH = canvas.height / n;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < n; r++) {
      const y0 = Math.round(r * modH);
      const y1 = Math.round((r + 1) * modH);
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          ctx.fillRect(c * modPx, y0, modPx, y1 - y0);
        }
      }
    }
    return canvasToPngBytes(canvas);
  }

  function escXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function buildWordRun(text, opts) {
    const {
      sizeHalfPt = 48,
      bold = false,
      color = '000000',
      rtl = true,
    } = opts || {};
    const boldTag = bold ? '<w:b/><w:bCs/>' : '';
    const rtlTag = rtl ? '<w:rtl/>' : '';
    return (
      `<w:r><w:rPr>` +
      `<w:rFonts w:ascii="Noto Sans Arabic" w:hAnsi="Noto Sans Arabic" w:cs="Noto Sans Arabic" w:eastAsia="Noto Sans Arabic"/>` +
      `${boldTag}` +
      `<w:color w:val="${color}"/>` +
      `<w:sz w:val="${sizeHalfPt}"/><w:szCs w:val="${sizeHalfPt}"/>` +
      `${rtlTag}` +
      `</w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`
    );
  }

  function buildDocxXmlFiles(data) {
    const contentTypes =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Default Extension="png" ContentType="image/png"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
      `<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>` +
      `</Types>`;

    const rootRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
      `</Relationships>`;

    const docRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/qr.png"/>` +
      `</Relationships>`;

    const headerRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/card-bg.png"/>` +
      `</Relationships>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
      `<w:docDefaults><w:rPrDefault><w:rPr>` +
      `<w:rFonts w:ascii="Noto Sans Arabic" w:hAnsi="Noto Sans Arabic" w:cs="Noto Sans Arabic" w:eastAsia="Noto Sans Arabic"/>` +
      `<w:sz w:val="40"/><w:szCs w:val="40"/>` +
      `</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>` +
      `<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>` +
      `</w:pPr></w:pPrDefault></w:docDefaults>` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal">` +
      `<w:name w:val="Normal"/><w:qFormat/>` +
      `</w:style></w:styles>`;

    // Page margins = 360 twips (0.25 in) = 228600 EMU; Card = 1024x717 px -> 9753600 x 6829425 EMU
    const headerXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
      `xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ` +
      `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
      `xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ` +
      `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>` +
      `<w:r><w:drawing>` +
      `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="1" layoutInCell="0" allowOverlap="1">` +
      `<wp:simplePos x="0" y="0"/>` +
      `<wp:positionH relativeFrom="page"><wp:posOffset>228600</wp:posOffset></wp:positionH>` +
      `<wp:positionV relativeFrom="page"><wp:posOffset>228600</wp:posOffset></wp:positionV>` +
      `<wp:extent cx="9753600" cy="6829425"/>` +
      `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
      `<wp:wrapNone/>` +
      `<wp:docPr id="1" name="Card Background"/>` +
      `<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="card-bg.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9753600" cy="6829425"/></a:xfrm>` +
      `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>` +
      `</a:graphicData></a:graphic>` +
      `</wp:anchor></w:drawing></w:r></w:p></w:hdr>`;

    const noBorders =
      `<w:tblBorders>` +
      `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `</w:tblBorders>`;

    const cellPadZero =
      `<w:tcMar>` +
      `<w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/>` +
      `<w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/>` +
      `</w:tcMar>`;

    // QR Code inline drawing: 285x308 px = 2714625 x 2933700 EMU
    const qrDrawing =
      `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">` +
      `<wp:extent cx="2714625" cy="2933700"/>` +
      `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
      `<wp:docPr id="2" name="QR Code"/>` +
      `<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:pic><pic:nvPicPr><pic:cNvPr id="2" name="qr.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2714625" cy="2933700"/></a:xfrm>` +
      `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>` +
      `</a:graphicData></a:graphic>` +
      `</wp:inline></w:drawing>`;

    // Build rows 1..4 inside a clean 3-col borderless table (QR cell vMerged across 4 rows)
    // Total width = 15360 twips (Col0=4750, Col1=6935, Col2=3675)
    let table1Rows = '';
    for (let i = 0; i < 4; i++) {
      const row = data.rows[i];
      const vMergeXml =
        i === 0 ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>';
      const qrCellContent =
        i === 0
          ? `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="left"/></w:pPr><w:r>${qrDrawing}</w:r></w:p>`
          : `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>`;

      const qrCell =
        `<w:tc><w:tcPr><w:tcW w:w="4750" w:type="dxa"/>${vMergeXml}` +
        `<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="375" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tcMar>` +
        `<w:vAlign w:val="top"/></w:tcPr>${qrCellContent}</w:tc>`;

      const valCell =
        `<w:tc><w:tcPr><w:tcW w:w="6935" w:type="dxa"/>${cellPadZero}<w:vAlign w:val="center"/></w:tcPr>` +
        `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="right"/></w:pPr>` +
        buildWordRun(row.value, {
          sizeHalfPt: 58,
          bold: true,
          color: '000000',
          rtl: !row.ltr,
        }) +
        `</w:p></w:tc>`;

      const lblCell =
        `<w:tc><w:tcPr><w:tcW w:w="3675" w:type="dxa"/>` +
        `<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="405" w:type="dxa"/></w:tcMar>` +
        `<w:vAlign w:val="center"/></w:tcPr>` +
        `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0"/><w:jc w:val="right"/></w:pPr>` +
        buildWordRun(row.label, {
          sizeHalfPt: 56,
          bold: false,
          color: '000000',
          rtl: true,
        }) +
        `</w:p></w:tc>`;

      table1Rows +=
        `<w:tr><w:trPr><w:trHeight w:val="1155" w:hRule="exact"/></w:trPr>` +
        `${qrCell}${valCell}${lblCell}</w:tr>`;
    }

    const table1 =
      `<w:tbl><w:tblPr>` +
      `<w:tblW w:w="15360" w:type="dxa"/>` +
      `${noBorders}` +
      `<w:tblLayout w:type="fixed"/>` +
      `</w:tblPr>` +
      `<w:tblGrid><w:gridCol w:w="4750"/><w:gridCol w:w="6935"/><w:gridCol w:w="3675"/></w:tblGrid>` +
      `${table1Rows}</w:tbl>`;

    // Row 5 full-width table (Col0=11685 twips, Col1=3675 twips)
    const row5 = data.rows[4];
    const table2 =
      `<w:tbl><w:tblPr>` +
      `<w:tblW w:w="15360" w:type="dxa"/>` +
      `${noBorders}` +
      `<w:tblLayout w:type="fixed"/>` +
      `</w:tblPr>` +
      `<w:tblGrid><w:gridCol w:w="11685"/><w:gridCol w:w="3675"/></w:tblGrid>` +
      `<w:tr><w:trPr><w:trHeight w:val="1020" w:hRule="exact"/></w:trPr>` +
      `<w:tc><w:tcPr><w:tcW w:w="11685" w:type="dxa"/>` +
      `<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="375" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tcMar>` +
      `<w:vAlign w:val="center"/></w:tcPr>` +
      `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0"/><w:jc w:val="right"/></w:pPr>` +
      buildWordRun(row5.value, {
        sizeHalfPt: 48,
        bold: true,
        color: '000000',
        rtl: !row5.ltr,
      }) +
      `</w:p></w:tc>` +
      `<w:tc><w:tcPr><w:tcW w:w="3675" w:type="dxa"/>` +
      `<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="405" w:type="dxa"/></w:tcMar>` +
      `<w:vAlign w:val="center"/></w:tcPr>` +
      `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0"/><w:jc w:val="right"/></w:pPr>` +
      buildWordRun(row5.label, {
        sizeHalfPt: 56,
        bold: false,
        color: '000000',
        rtl: true,
      }) +
      `</w:p></w:tc>` +
      `</w:tr></w:tbl>`;

    const titlePara =
      `<w:p><w:pPr><w:bidi/>` +
      `<w:spacing w:before="580" w:after="480" w:line="340" w:lineRule="auto"/>` +
      `<w:jc w:val="center"/>` +
      `</w:pPr>` +
      buildWordRun(data.title, {
        sizeHalfPt: 48,
        bold: true,
        color: '000000',
        rtl: true,
      }) +
      `</w:p>`;

    const discPara1 =
      `<w:p><w:pPr><w:bidi/>` +
      `<w:spacing w:before="340" w:after="80" w:line="340" w:lineRule="auto"/>` +
      `<w:ind w:right="405" w:left="360"/>` +
      `<w:jc w:val="right"/>` +
      `</w:pPr>` +
      buildWordRun(data.disclaimer[0] || '', {
        sizeHalfPt: 40,
        bold: false,
        color: '636363',
        rtl: true,
      }) +
      `</w:p>`;

    const discPara2 =
      `<w:p><w:pPr><w:bidi/>` +
      `<w:spacing w:before="0" w:after="0" w:line="340" w:lineRule="auto"/>` +
      `<w:ind w:right="405" w:left="360"/>` +
      `<w:jc w:val="right"/>` +
      `</w:pPr>` +
      buildWordRun(data.disclaimer[1] || '', {
        sizeHalfPt: 40,
        bold: false,
        color: '636363',
        rtl: true,
      }) +
      `</w:p>`;

    const documentXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
      `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
      `xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ` +
      `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
      `xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<w:body>` +
      `${titlePara}${table1}${table2}${discPara1}${discPara2}` +
      `<w:sectPr>` +
      `<w:headerReference w:type="default" r:id="rId2"/>` +
      `<w:pgSz w:w="16080" w:h="11475" w:orient="landscape"/>` +
      `<w:pgMar w:top="360" w:right="360" w:bottom="360" w:left="360" w:header="0" w:footer="0" w:gutter="0"/>` +
      `</w:sectPr></w:body></w:document>`;

    return {
      contentTypes,
      rootRels,
      docRels,
      headerRels,
      stylesXml,
      headerXml,
      documentXml,
    };
  }

  async function buildDocxBytes() {
    const matrix = currentQrMatrix || encodeQR(cardData.qrUrl);
    const [bgPng, qrPng] = await Promise.all([
      renderBackgroundPngBytes(),
      renderQrPngBytes(matrix),
    ]);

    const xmls = buildDocxXmlFiles(cardData);
    return buildZip([
      { name: '[Content_Types].xml', data: xmls.contentTypes },
      { name: '_rels/.rels', data: xmls.rootRels },
      { name: 'word/_rels/document.xml.rels', data: xmls.docRels },
      { name: 'word/_rels/header1.xml.rels', data: xmls.headerRels },
      { name: 'word/styles.xml', data: xmls.stylesXml },
      { name: 'word/header1.xml', data: xmls.headerXml },
      { name: 'word/document.xml', data: xmls.documentXml },
      { name: 'word/media/card-bg.png', data: bgPng },
      { name: 'word/media/qr.png', data: qrPng },
    ]);
  }

  async function downloadWordDocx() {
    const btn = document.getElementById('downloadDocxBtn');
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'جاري التحميل...';

    try {
      const zipBytes = await buildDocxBytes();

      const blob = new Blob([zipBytes], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const docNum = (cardData.rows[2].value || 'card')
        .trim()
        .replace(/[^\w\-]+/g, '-');
      a.href = url;
      a.download = `yanbu-chamber-${docNum}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  }

  // --- Toolbar Controls & Responsive Scaling ---
  function initControls() {
    const editBtn = document.getElementById('editBtn');
    const resetBtn = document.getElementById('resetBtn');
    const downloadBtn = document.getElementById('downloadDocxBtn');
    const qrInput = document.getElementById('qrUrlInput');

    editBtn.addEventListener('click', () => {
      isEditing = !isEditing;
      applyEditableState();
      if (isEditing) {
        document.getElementById('cardTitle').focus();
      }
    });

    resetBtn.addEventListener('click', () => {
      cardData = cloneDefaultData();
      qrCustomUrl = false;
      renderCard();
    });

    downloadBtn.addEventListener('click', () => {
      downloadWordDocx();
    });

    qrInput.addEventListener('input', () => {
      qrCustomUrl = true;
      cardData.qrUrl = qrInput.value;
      renderQRInto(document.getElementById('qrWrap'), cardData.qrUrl);
    });
  }

  function updateScale() {
    const card = document.getElementById('card');
    const viewport = document.getElementById('cardViewport');
    if (!card || !viewport) return;
    viewport.style.width = '100%';
    const vw = window.innerWidth;
    const scale = Math.min(1, vw / 1024);
    viewport.style.width = `${1024 * scale}px`;
    viewport.style.height = `${717 * scale}px`;
    card.style.transform = scale < 1 ? `scale(${scale})` : 'none';
  }

  // Expose helper for automated verification if needed
  window.__cardApp = {
    encodeQR,
    buildDocxXmlFiles,
    buildDocxBytes,
    buildZip,
    getData: () => cardData,
  };

  renderCard();
  initControls();
  updateScale();
  window.addEventListener('resize', updateScale);
})();
