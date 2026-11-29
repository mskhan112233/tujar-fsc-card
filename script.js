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

  // --- High-Resolution Original-Quality PNG Exporter ---
  function roundedRectPath(ctx, x, y, w, h, r) {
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

  async function renderCardPngBytes() {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
      await Promise.all([
        document.fonts.load('400 37.5px "Noto Sans Arabic"'),
        document.fonts.load('500 27.1px "Noto Sans Arabic"'),
        document.fonts.load('700 32.8px "Noto Sans Arabic"'),
        document.fonts.load('700 38.2px "Noto Sans Arabic"'),
      ]);
    }

    const scale = 2;
    const W = 1024;
    const H = 717;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    canvas.style.position = 'fixed';
    canvas.style.left = '-99999px';
    canvas.style.top = '0';
    canvas.style.visibility = 'hidden';
    canvas.style.pointerEvents = 'none';
    document.body.appendChild(canvas);

    try {
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);

      // 1. Crisp white card canvas
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // 2. Clipped Yanbu Chamber vector watermark inside rounded card
      ctx.save();
      roundedRectPath(ctx, 4, 4, W - 8, H - 8, 68);
      ctx.clip();

      const wmSvg = document.getElementById('watermarkSvg');
      if (wmSvg) {
        wmSvg.querySelectorAll('path').forEach((p) => {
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

      // 3. Outer 8px rounded black border
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 8;
      roundedRectPath(ctx, 4, 4, W - 8, H - 8, 68);
      ctx.stroke();
      ctx.restore();

      // 4. Crisp QR Code at exact card coordinates (x=25..310, y=138..446)
      const matrix = currentQrMatrix || encodeQR(cardData.qrUrl);
      const n = matrix.length;
      const qrX = 25;
      const qrY = 138;
      const qrW = 285;
      const qrH = 308;
      const modW = qrW / n;
      const modH = qrH / n;
      ctx.fillStyle = '#000000';
      for (let r = 0; r < n; r++) {
        const y0 = qrY + r * modH;
        const y1 = qrY + (r + 1) * modH;
        for (let c = 0; c < n; c++) {
          if (matrix[r][c] === 1) {
            const x0 = qrX + c * modW;
            const x1 = qrX + (c + 1) * modW;
            ctx.fillRect(x0, y0, x1 - x0 + 0.05, y1 - y0 + 0.05);
          }
        }
      }

      // 5. Measure live DOM text Ranges relative to #card so layout matches 1:1
      const cardEl = document.getElementById('card');
      const cardRect = cardEl.getBoundingClientRect();
      const domScale = cardRect.width / W;
      const range = document.createRange();

      function applyCanvasFont(fontWeight, fontSize, stretch) {
        const wdth = stretch === '100%' ? '100' : '92';
        canvas.style.fontStretch = stretch;
        canvas.style.fontVariationSettings = `"wdth" ${wdth}`;
        void getComputedStyle(canvas).fontStretch;
        ctx.font = '10px sans-serif';
        ctx.font = `${fontWeight} ${fontSize}px "Noto Sans Arabic", Tahoma, Arial, sans-serif`;
      }

      function drawDomText(el, opts) {
        if (!el) return;
        const text = el.textContent || '';
        if (!text.trim()) return;

        const cs = getComputedStyle(el);
        const fontSize = parseFloat(cs.fontSize);
        const fontWeight = cs.fontWeight;
        const stretch = opts.stretch || '92%';
        const isLtr = opts.dir === 'ltr';

        range.selectNodeContents(el);
        const rr = range.getBoundingClientRect();
        const rLeft = (rr.left - cardRect.left) / domScale;
        const rRight = (rr.right - cardRect.left) / domScale;
        const rTop = (rr.top - cardRect.top) / domScale;
        const rWidth = rr.width / domScale;
        const rHeight = rr.height / domScale;

        ctx.save();
        ctx.fillStyle = cs.color || '#000000';
        ctx.direction = isLtr ? 'ltr' : 'rtl';
        ctx.textBaseline = 'alphabetic';
        applyCanvasFont(fontWeight, fontSize, stretch);

        const m = ctx.measureText(text);
        const asc = m.fontBoundingBoxAscent || fontSize * 0.85;
        const desc = m.fontBoundingBoxDescent || fontSize * 0.35;
        const singleLineH = asc + desc;
        const baselineY =
          rHeight > singleLineH * 1.4
            ? rTop + asc
            : rTop + (rHeight - singleLineH) / 2 + asc;

        let anchorX;
        if (opts.align === 'center' || isLtr) {
          ctx.textAlign = 'center';
          anchorX = (rLeft + rRight) / 2;
        } else {
          ctx.textAlign = 'right';
          anchorX = rRight;
        }

        // Fallback width sync only if browser ignores CSS font-stretch on <canvas>
        const needsScaleFallback =
          rHeight <= singleLineH * 1.4 &&
          rWidth > 0 &&
          m.width > 0 &&
          Math.abs(m.width - rWidth) / m.width > 0.015;

        if (needsScaleFallback) {
          ctx.translate(anchorX, 0);
          ctx.scale(rWidth / m.width, 1);
          ctx.fillText(text, 0, baselineY);
        } else {
          ctx.fillText(text, anchorX, baselineY);
        }
        ctx.restore();
      }

      drawDomText(document.getElementById('cardTitle'), {
        align: 'center',
        dir: 'rtl',
        stretch: '92%',
      });

      cardEl.querySelectorAll('.detail-label').forEach((el) => {
        drawDomText(el, { align: 'right', dir: 'rtl', stretch: '92%' });
      });

      cardEl.querySelectorAll('.detail-value').forEach((el) => {
        const isLtr = el.classList.contains('detail-value--ltr');
        drawDomText(el, {
          align: 'right',
          dir: isLtr ? 'ltr' : 'rtl',
          stretch: isLtr ? '100%' : '92%',
        });
      });

      cardEl.querySelectorAll('.disclaimer p').forEach((el) => {
        drawDomText(el, { align: 'right', dir: 'rtl', stretch: '92%' });
      });

      return await canvasToPngBytes(canvas);
    } finally {
      canvas.remove();
    }
  }

  async function downloadCardPng() {
    const btn = document.getElementById('downloadPngBtn');
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'جاري التحميل...';

    try {
      const pngBytes = await renderCardPngBytes();
      const blob = new Blob([pngBytes], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const docNum = (cardData.rows[2].value || 'card')
        .trim()
        .replace(/[^\w\-]+/g, '-');
      a.href = url;
      a.download = `yanbu-chamber-${docNum}.png`;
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
    const downloadBtn = document.getElementById('downloadPngBtn');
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
      downloadCardPng();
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
    renderCardPngBytes,
    getData: () => cardData,
  };

  renderCard();
  initControls();
  updateScale();
  window.addEventListener('resize', updateScale);
})();
