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

  const STORAGE_KEY = 'yanbu_card_state_v1';
  const CARD_WIDTH = 1078;
  const CARD_HEIGHT = 755;
  const QR_QUIET_ZONE = 4;
  const CUSTOM_QR_QUIET_ZONE = 2;
  const DEFAULT_FONT_NAME = 'YanbuCardFont';
  const DEFAULT_FONT_STACK =
    "'YanbuCardFont', 'YanbuCardLatin', 'Tahoma', 'Arial', sans-serif";

  // Curated Arabic & Urdu font catalog (48 verified Google Fonts + local default + system/regional fonts)
  const FONT_CATALOG = [
    { name: 'YanbuCardFont', label: 'الافتراضي — خط البطاقة', tag: 'عربي / افتراضي', source: 'local', cssFamily: DEFAULT_FONT_STACK, keywords: 'default yanbu اصلي افتراضي عربي' },
    { name: 'Noto Nastaliq Urdu', label: 'نستعليق أردو — Noto Nastaliq Urdu', tag: 'أردو', source: 'google', keywords: 'urdu nastaliq اردو نستعليق' },
    { name: 'Gulzar', label: 'گلزار نستعليق — Gulzar', tag: 'أردو / عربي', source: 'google', keywords: 'urdu nastaliq gulzar اردو نستعليق گلزار' },
    { name: 'Jameel Noori Nastaleeq', label: 'جميل نوري نستعليق — Jameel Noori Nastaleeq', tag: 'أردو (نظام)', source: 'system', fallback: "'Noto Nastaliq Urdu', serif", keywords: 'urdu nastaliq jameel noori جميل نوري نستعليق اردو' },
    { name: 'Urdu Typesetting', label: 'أردو — Urdu Typesetting', tag: 'أردو (نظام)', source: 'system', fallback: "'Noto Nastaliq Urdu', serif", keywords: 'urdu typesetting اردو نظام' },
    { name: 'Alvi Nastaleeq', label: 'علوي نستعليق — Alvi Nastaleeq', tag: 'أردو (نظام)', source: 'system', fallback: "'Noto Nastaliq Urdu', serif", keywords: 'urdu nastaliq alvi علوي نستعليق اردو' },
    { name: 'Noto Sans Arabic', label: 'نوتو سانس عربي — Noto Sans Arabic', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu noto sans نوتو عربي اردو' },
    { name: 'Noto Naskh Arabic', label: 'نوتو نسخ عربي — Noto Naskh Arabic', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu naskh نسخ نوتو عربي اردو' },
    { name: 'Noto Kufi Arabic', label: 'نوتو كوفي عربي — Noto Kufi Arabic', tag: 'عربي / كوفي', source: 'google', keywords: 'arabic kufi كوفي نوتو عربي' },
    { name: 'Cairo', label: 'القاهرة — Cairo', tag: 'عربي', source: 'google', keywords: 'arabic cairo القاهره القاهرة عربي' },
    { name: 'Cairo Play', label: 'القاهرة بلاي — Cairo Play', tag: 'عربي', source: 'google', keywords: 'arabic cairo play القاهره عربي' },
    { name: 'Tajawal', label: 'تجوّل — Tajawal', tag: 'عربي', source: 'google', keywords: 'arabic tajawal تجول عربي' },
    { name: 'Almarai', label: 'المراعي — Almarai', tag: 'عربي', source: 'google', keywords: 'arabic almarai المراعي عربي' },
    { name: 'IBM Plex Sans Arabic', label: 'آي بي إم بلكس — IBM Plex Sans Arabic', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu ibm plex عربي اردو' },
    { name: 'Readex Pro', label: 'ريدكس برو — Readex Pro', tag: 'عربي', source: 'google', keywords: 'arabic readex ريدكس عربي' },
    { name: 'Alexandria', label: 'الإسكندرية — Alexandria', tag: 'عربي', source: 'google', keywords: 'arabic alexandria الاسكندرية الإسكندرية عربي' },
    { name: 'Amiri', label: 'أميري — Amiri', tag: 'عربي / أردو / نسخ', source: 'google', keywords: 'arabic urdu naskh amiri اميري أميري نسخ عربي اردو' },
    { name: 'Amiri Quran', label: 'أميري قرآن — Amiri Quran', tag: 'عربي / قرآن', source: 'google', keywords: 'arabic quran amiri اميري قران عربي' },
    { name: 'Lateef', label: 'لطيف — Lateef', tag: 'أردو / عربي', source: 'google', keywords: 'urdu arabic naskh lateef لطيف اردو عربي' },
    { name: 'Scheherazade New', label: 'شهرزاد — Scheherazade New', tag: 'أردو / عربي', source: 'google', keywords: 'urdu arabic naskh scheherazade شهرزاد اردو عربي' },
    { name: 'Mirza', label: 'ميرزا — Mirza', tag: 'أردو / عربي', source: 'google', keywords: 'urdu arabic naskh mirza ميرزا اردو عربي' },
    { name: 'Harmattan', label: 'هرمتان — Harmattan', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu harmattan هرمتان عربي' },
    { name: 'Markazi Text', label: 'مركزي — Markazi Text', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu markazi مركزي عربي اردو' },
    { name: 'Vazirmatn', label: 'وزيرمتن — Vazirmatn', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu vazirmatn وزير عربي اردو' },
    { name: 'Mada', label: 'مدى — Mada', tag: 'عربي', source: 'google', keywords: 'arabic mada مدى عربي' },
    { name: 'Changa', label: 'تشانجا — Changa', tag: 'عربي', source: 'google', keywords: 'arabic changa تشانجا عربي' },
    { name: 'Rubik', label: 'روبيك — Rubik', tag: 'عربي', source: 'google', keywords: 'arabic rubik روبيك عربي' },
    { name: 'El Messiri', label: 'المسيري — El Messiri', tag: 'عربي', source: 'google', keywords: 'arabic messiri المسيري عربي' },
    { name: 'Lalezar', label: 'لاله‌زار — Lalezar', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu lalezar لاله زار عربي' },
    { name: 'Rakkas', label: 'رقّاص — Rakkas', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu rakkas رقاص عربي' },
    { name: 'Reem Kufi', label: 'ريم كوفي — Reem Kufi', tag: 'عربي / كوفي', source: 'google', keywords: 'arabic kufi reem ريم كوفي عربي' },
    { name: 'Reem Kufi Fun', label: 'ريم كوفي فن — Reem Kufi Fun', tag: 'عربي / كوفي', source: 'google', keywords: 'arabic kufi reem fun ريم كوفي' },
    { name: 'Reem Kufi Ink', label: 'ريم كوفي إنك — Reem Kufi Ink', tag: 'عربي / كوفي', source: 'google', keywords: 'arabic kufi reem ink ريم كوفي' },
    { name: 'Aref Ruqaa', label: 'عارف رقعة — Aref Ruqaa', tag: 'عربي / رقعة', source: 'google', keywords: 'arabic ruqaa aref عارف رقعة عربي' },
    { name: 'Aref Ruqaa Ink', label: 'عارف رقعة إنك — Aref Ruqaa Ink', tag: 'عربي / رقعة', source: 'google', keywords: 'arabic ruqaa aref ink عارف رقعة' },
    { name: 'Katibeh', label: 'كتيبة — Katibeh', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu katibeh كتيبة عربي' },
    { name: 'Jomhuria', label: 'جمهورية — Jomhuria', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu jomhuria جمهورية عربي' },
    { name: 'Kufam', label: 'كوفام — Kufam', tag: 'عربي / كوفي', source: 'google', keywords: 'arabic kufi kufam كوفام عربي' },
    { name: 'Lemonada', label: 'ليمونادة — Lemonada', tag: 'عربي', source: 'google', keywords: 'arabic lemonada ليمونادة عربي' },
    { name: 'Qahiri', label: 'قاهري — Qahiri', tag: 'عربي / كوفي', source: 'google', keywords: 'arabic kufi qahiri قاهري عربي' },
    { name: 'Marhey', label: 'مرحي — Marhey', tag: 'عربي', source: 'google', keywords: 'arabic marhey مرحي عربي' },
    { name: 'Baloo Bhaijaan 2', label: 'بالو بايجان — Baloo Bhaijaan 2', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu baloo بالو عربي' },
    { name: 'Fustat', label: 'فسطاط — Fustat', tag: 'عربي', source: 'google', keywords: 'arabic fustat فسطاط عربي' },
    { name: 'Beiruti', label: 'بيروتي — Beiruti', tag: 'عربي', source: 'google', keywords: 'arabic beiruti بيروتي عربي' },
    { name: 'Zain', label: 'زين — Zain', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu zain زين عربي' },
    { name: 'Blaka', label: 'بلاكا — Blaka', tag: 'عربي', source: 'google', keywords: 'arabic blaka بلاكا عربي' },
    { name: 'Blaka Hollow', label: 'بلاكا هولو — Blaka Hollow', tag: 'عربي', source: 'google', keywords: 'arabic blaka hollow بلاكا' },
    { name: 'Blaka Ink', label: 'بلاكا إنك — Blaka Ink', tag: 'عربي', source: 'google', keywords: 'arabic blaka ink بلاكا' },
    { name: 'Ruwudu', label: 'روودو — Ruwudu', tag: 'عربي / أردو', source: 'google', keywords: 'arabic urdu ruwudu روودو' },
    { name: 'Playpen Sans Arabic', label: 'بلايبن سانس — Playpen Sans Arabic', tag: 'عربي', source: 'google', keywords: 'arabic playpen عربي' },
    { name: 'Handjet', label: 'هاندجت — Handjet', tag: 'عربي', source: 'google', keywords: 'arabic handjet هاندجت' },
    { name: 'Badeen Display', label: 'بادين ديسبلاي — Badeen Display', tag: 'عربي', source: 'google', keywords: 'arabic badeen بادين' },
    { name: 'Helvetica Neue LT Arabic', label: 'هيلفيتيكا عربي — Helvetica Neue LT Arabic', tag: 'عربي (نظام)', source: 'system', fallback: "'YanbuCardFont', Tahoma, Arial, sans-serif", keywords: 'arabic helvetica هيلفيتيكا عربي' },
    { name: 'Dubai', label: 'دبي — Dubai', tag: 'عربي (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic dubai دبي عربي' },
    { name: 'Sakkal Majalla', label: 'صقال مجلة — Sakkal Majalla', tag: 'عربي (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic sakkal majalla صقال مجلة' },
    { name: 'Traditional Arabic', label: 'العربي التقليدي — Traditional Arabic', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic urdu traditional تقليدي عربي اردو' },
    { name: 'Simplified Arabic', label: 'العربي المبسط — Simplified Arabic', tag: 'عربي (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic simplified مبسط عربي' },
    { name: 'Arabic Typesetting', label: 'التنضيد العربي — Arabic Typesetting', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic urdu typesetting تنضيد عربي اردو' },
    { name: 'Aldhabi', label: 'الظبي — Aldhabi', tag: 'عربي (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic aldhabi الظبي عربي' },
    { name: 'Andalus', label: 'أندلس — Andalus', tag: 'عربي (نظام)', source: 'system', fallback: 'Tahoma, Arial, sans-serif', keywords: 'arabic andalus أندلس عربي' },
    { name: 'Tahoma', label: 'تاهوما — Tahoma', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'Arial, sans-serif', keywords: 'arabic urdu tahoma تاهوما عربي اردو' },
    { name: 'Arial', label: 'أريال — Arial', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'sans-serif', keywords: 'arabic urdu arial اريال عربي اردو' },
    { name: 'Segoe UI', label: 'سيجو يو آي — Segoe UI', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'Tahoma, sans-serif', keywords: 'arabic urdu segoe سيجو عربي اردو' },
    { name: 'Times New Roman', label: 'تايمز نيو رومان — Times New Roman', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'serif', keywords: 'arabic urdu times تايمز عربي اردو' },
    { name: 'Calibri', label: 'كاليبري — Calibri', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'sans-serif', keywords: 'arabic urdu calibri كاليبري عربي اردو' },
    { name: 'Microsoft Sans Serif', label: 'مايكروسوفت سانس — Microsoft Sans Serif', tag: 'عربي (نظام)', source: 'system', fallback: 'Tahoma, sans-serif', keywords: 'arabic microsoft sans عربي' },
    { name: 'Courier New', label: 'كوريير نيو — Courier New', tag: 'عربي / أردو (نظام)', source: 'system', fallback: 'monospace', keywords: 'arabic urdu courier كوريير عربي اردو' },
  ];

  const FONT_BY_NAME = new Map(FONT_CATALOG.map((f) => [f.name.toLowerCase(), f]));
  const fontLoadPromises = new Map();

  function getFontCssStack(fontEntry) {
    if (!fontEntry) return DEFAULT_FONT_STACK;
    if (fontEntry.cssFamily) return fontEntry.cssFamily;
    const fb = fontEntry.fallback || "'YanbuCardFont', Tahoma, Arial, sans-serif";
    return `"${fontEntry.name}", ${fb}`;
  }

  function extractPrimaryFontName(fontFamilyStr) {
    if (!fontFamilyStr) return DEFAULT_FONT_NAME;
    const first = String(fontFamilyStr).split(',')[0].trim();
    return first.replace(/^["']|["']$/g, '') || DEFAULT_FONT_NAME;
  }

  function findFontEntryByCss(fontFamilyStr) {
    const primary = extractPrimaryFontName(fontFamilyStr).toLowerCase();
    if (primary === 'helvetica neue lt arabic') {
      return FONT_BY_NAME.get('yanbucardfont');
    }
    return FONT_BY_NAME.get(primary) || FONT_BY_NAME.get('yanbucardfont');
  }

  function ensureFontLoaded(fontNameOrCss) {
    const name = extractPrimaryFontName(fontNameOrCss);
    const entry = FONT_BY_NAME.get(name.toLowerCase());
    if (!entry || entry.source !== 'google') {
      return Promise.resolve();
    }
    if (fontLoadPromises.has(entry.name)) {
      return fontLoadPromises.get(entry.name);
    }

    const promise = new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = setTimeout(done, 2500);

      try {
        const encoded = encodeURIComponent(entry.name).replace(/%20/g, '+');
        const href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;700&display=swap`;
        let link = document.querySelector(`link[data-google-font="${entry.name}"]`);
        const waitFontsApi = () => {
          if (document.fonts && document.fonts.load) {
            Promise.all([
              document.fonts.load(`400 24px "${entry.name}"`).catch(() => {}),
              document.fonts.load(`700 24px "${entry.name}"`).catch(() => {}),
            ]).then(() => {
              clearTimeout(timer);
              done();
            });
          } else {
            clearTimeout(timer);
            done();
          }
        };

        if (link) {
          waitFontsApi();
          return;
        }

        link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.dataset.googleFont = entry.name;
        link.addEventListener('load', waitFontsApi, { once: true });
        link.addEventListener(
          'error',
          () => {
            clearTimeout(timer);
            done();
          },
          { once: true }
        );
        document.head.appendChild(link);
      } catch {
        clearTimeout(timer);
        done();
      }
    });

    fontLoadPromises.set(entry.name, promise);
    return promise;
  }

  let cardData = cloneDefaultData();
  let fieldStyles = {};
  let isEditing = false;
  let qrCustomUrl = false;
  let currentQrMatrix = null;
  let activeFieldEl = null;
  let savedRange = null;

  function sanitizeStyledHtml(rawHtml, fallbackText) {
    if (typeof rawHtml !== 'string') return null;
    const tpl = document.createElement('template');
    tpl.innerHTML = rawHtml;
    const clean = document.createElement('div');
    function walk(src, dest) {
      for (const node of Array.from(src.childNodes)) {
        if (node.nodeType === Node.TEXT_NODE) {
          dest.appendChild(document.createTextNode(node.nodeValue));
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.tagName === 'SPAN' && node.hasAttribute('data-style-span')) {
            const sp = document.createElement('span');
            sp.setAttribute('data-style-span', '1');
            if (node.style.fontFamily) sp.style.fontFamily = node.style.fontFamily;
            if (node.style.fontSize) sp.style.fontSize = node.style.fontSize;
            walk(node, sp);
            if (sp.textContent.length > 0) dest.appendChild(sp);
          } else {
            walk(node, dest);
          }
        }
      }
    }
    walk(tpl.content, clean);
    if (clean.textContent !== fallbackText) return null;
    return clean.innerHTML;
  }

  function saveStateToStorage() {
    try {
      const payload = {
        title: cardData.title,
        rows: cardData.rows.map((r) => ({ ...r })),
        disclaimer: cardData.disclaimer.slice(),
        qrUrl: cardData.qrUrl,
        qrCustomUrl,
        fieldStyles,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or sandbox restrictions without surfacing errors
    }
  }

  function collectUsedFontFamilies(stylesObj) {
    const names = new Set();
    Object.values(stylesObj || {}).forEach((st) => {
      if (!st) return;
      if (st.fontFamily) names.add(extractPrimaryFontName(st.fontFamily));
      if (st.html) {
        const matches = st.html.match(/font-family\s*:\s*([^;"]+)/gi) || [];
        matches.forEach((m) => {
          const val = m.replace(/^font-family\s*:\s*/i, '');
          names.add(extractPrimaryFontName(val));
        });
      }
    });
    return Array.from(names);
  }

  function loadStateFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      if (typeof parsed.title === 'string') cardData.title = parsed.title;
      if (Array.isArray(parsed.rows) && parsed.rows.length === DEFAULT_DATA.rows.length) {
        cardData.rows = parsed.rows.map((r, i) => ({
          label: r && typeof r.label === 'string' ? r.label : DEFAULT_DATA.rows[i].label,
          value: r && typeof r.value === 'string' ? r.value : DEFAULT_DATA.rows[i].value,
          ltr: Boolean(DEFAULT_DATA.rows[i].ltr),
          isName: Boolean(DEFAULT_DATA.rows[i].isName),
        }));
      }
      if (Array.isArray(parsed.disclaimer) && parsed.disclaimer.length === DEFAULT_DATA.disclaimer.length) {
        cardData.disclaimer = parsed.disclaimer.map((d, i) =>
          typeof d === 'string' ? d : DEFAULT_DATA.disclaimer[i]
        );
      }
      if (typeof parsed.qrUrl === 'string' && parsed.qrUrl.trim()) {
        cardData.qrUrl = parsed.qrUrl;
      }
      qrCustomUrl = Boolean(parsed.qrCustomUrl);
      if (parsed.fieldStyles && typeof parsed.fieldStyles === 'object') {
        fieldStyles = parsed.fieldStyles;
        collectUsedFontFamilies(fieldStyles).forEach((fname) => {
          ensureFontLoaded(fname);
        });
      }
    } catch {
      // Fallback safely to defaults on malformed storage
    }
  }

  // --- GF(256) & Reed-Solomon Multi-Version QR Encoder (Versions 1..40, EC=Q) ---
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

  // ISO/IEC 18004 EC=Q specs for Versions 1..40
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
    [17, 815, 28, 1, 22, 15, 23, [6, 30, 54, 78], 3],
    [18, 901, 28, 17, 22, 1, 23, [6, 30, 56, 82], 3],
    [19, 991, 26, 17, 21, 4, 22, [6, 30, 58, 86], 3],
    [20, 1085, 30, 15, 24, 5, 25, [6, 34, 62, 90], 3],
    [21, 1156, 28, 17, 22, 6, 23, [6, 28, 50, 72, 94], 4],
    [22, 1258, 30, 7, 24, 16, 25, [6, 26, 50, 74, 98], 4],
    [23, 1364, 30, 11, 24, 14, 25, [6, 30, 54, 78, 102], 4],
    [24, 1474, 30, 11, 24, 16, 25, [6, 28, 54, 80, 106], 4],
    [25, 1588, 30, 7, 24, 22, 25, [6, 32, 58, 84, 110], 4],
    [26, 1706, 28, 28, 22, 6, 23, [6, 30, 58, 86, 114], 4],
    [27, 1828, 30, 8, 23, 26, 24, [6, 34, 62, 90, 118], 4],
    [28, 1921, 30, 4, 24, 31, 25, [6, 26, 50, 74, 98, 122], 3],
    [29, 2051, 30, 1, 23, 37, 24, [6, 30, 54, 78, 102, 126], 3],
    [30, 2185, 30, 15, 24, 25, 25, [6, 26, 52, 78, 104, 130], 3],
    [31, 2323, 30, 42, 24, 1, 25, [6, 30, 56, 82, 108, 134], 3],
    [32, 2465, 30, 10, 24, 35, 25, [6, 34, 60, 86, 112, 138], 3],
    [33, 2611, 30, 29, 24, 19, 25, [6, 30, 58, 86, 114, 142], 3],
    [34, 2761, 30, 44, 24, 7, 25, [6, 34, 62, 90, 118, 146], 3],
    [35, 2876, 30, 39, 24, 14, 25, [6, 30, 54, 78, 102, 126, 150], 0],
    [36, 3034, 30, 46, 24, 10, 25, [6, 24, 50, 76, 102, 128, 154], 0],
    [37, 3196, 30, 49, 24, 10, 25, [6, 28, 54, 80, 106, 132, 158], 0],
    [38, 3362, 30, 48, 24, 14, 25, [6, 32, 58, 84, 110, 136, 162], 0],
    [39, 3532, 30, 43, 24, 22, 25, [6, 26, 54, 82, 110, 138, 166], 0],
    [40, 3706, 30, 34, 24, 34, 25, [6, 30, 58, 86, 114, 142, 170], 0],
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
    if (!spec) throw new RangeError('رابط QR طويل جدًا. يرجى إدخال رابط أقصر.');

    const [ver, , ecPerBlk, g1Cnt, g1Data, g2Cnt, g2Data, alignCenters] = spec;
    const dataCWCount = g1Cnt * g1Data + g2Cnt * g2Data;
    const countBits = ver <= 9 ? 8 : 16;
    const bytes = rawBytes;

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

    // The reference uses mask 2. Preserve its exact modules for the default URL.
    if (text === DEFAULT_DATA.qrUrl) return applyMaskAndFmt(2);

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

  function normalizeQrUrl(value) {
    // Pasted RTL text can carry invisible direction marks outside the URL.
    const text = String(value || '')
      .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim();
    if (!text) return null;
    const hasScheme = /^(?:https?|mailto|tel|sms|geo):/i.test(text)
      || (/^[a-z][a-z\d+.-]*:/i.test(text)
        && !/^[^/?#]+:\d+(?:[/?#]|$)/.test(text));
    const candidate = text.startsWith('//') ? `https:${text}`
      : hasScheme ? text : `https://${text}`;
    try {
      const url = new URL(candidate);
      if (!['http:', 'https:', 'mailto:', 'tel:', 'sms:', 'geo:'].includes(url.protocol)) return null;
      if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.hostname) return null;
      return url.href;
    } catch {
      return null;
    }
  }

  function getQrQuietZone(isCustom = qrCustomUrl) {
    return isCustom ? CUSTOM_QR_QUIET_ZONE : QR_QUIET_ZONE;
  }

  function setQrUrl(value, custom = qrCustomUrl) {
    const url = normalizeQrUrl(value);
    const wrap = document.getElementById('qrWrap');
    const quietZone = getQrQuietZone(custom);
    if (!url || !renderQRInto(wrap, url, quietZone)) return false;
    wrap.classList.toggle('qr-wrap--custom', Boolean(custom));
    cardData.qrUrl = url;
    qrCustomUrl = custom;
    return true;
  }

  function renderQRInto(container, text, quietZone = QR_QUIET_ZONE) {
    let matrix;
    try {
      matrix = encodeQR(text);
    } catch {
      // Incomplete input must not replace the last usable QR or show an error while typing.
      return false;
    }
    currentQrMatrix = matrix;
    const n = matrix.length;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    const size = n + quietZone * 2;
    svg.setAttribute('viewBox', `${-quietZone} ${-quietZone} ${size} ${size}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-label', 'QR Code');
    svg.setAttribute('role', 'img');

    // Keep watermark artwork out of the light QR modules.
    const background = document.createElementNS(svgNS, 'rect');
    background.setAttribute('x', -quietZone);
    background.setAttribute('y', -quietZone);
    background.setAttribute('width', size);
    background.setAttribute('height', size);
    background.setAttribute('fill', '#ffffff');
    svg.appendChild(background);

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
    return true;
  }

  function showStatus(message) {
    const status = document.getElementById('cardStatus');
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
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
    const nextUrl = `https://tujar.fsc.org.sa/document-verification?documentNumber=${encodeURIComponent(docNo)}&&subscriptionNumber=${encodeURIComponent(subNo)}`;
    if (!setQrUrl(nextUrl, false)) return;
    const qrInput = document.getElementById('qrUrlInput');
    if (qrInput) qrInput.value = cardData.qrUrl;
    saveStateToStorage();
  }

  function applyStoredFieldPresentation(el, fieldId, fallbackText) {
    const st = fieldStyles[fieldId];
    el.style.fontFamily = st && st.fontFamily ? st.fontFamily : '';
    el.style.fontSize = st && st.fontSize ? st.fontSize : '';
    const cleanHtml = st && st.html ? sanitizeStyledHtml(st.html, fallbackText) : null;
    if (cleanHtml !== null) {
      el.innerHTML = cleanHtml;
    } else {
      el.textContent = fallbackText;
    }
  }

  function makeEditable(el, fieldId, onChange) {
    // Also ensure pasted plain text never pulls external HTML styling unexpectedly
    el.addEventListener('paste', stripHtmlOnPaste);
    el.addEventListener('keydown', blockEnterKey);
    el.addEventListener('input', () => {
      onChange(el.textContent);
      if (el.querySelector('[data-style-span]')) {
        fieldStyles[fieldId] = fieldStyles[fieldId] || {};
        fieldStyles[fieldId].html = el.innerHTML;
      } else if (fieldStyles[fieldId] && fieldStyles[fieldId].html) {
        delete fieldStyles[fieldId].html;
      }
      saveStateToStorage();
    });
  }

  function renderCard() {
    const titleEl = document.getElementById('cardTitle');
    const detailsEl = document.getElementById('detailsList');
    const disclaimerEl = document.getElementById('disclaimer');
    const qrInput = document.getElementById('qrUrlInput');

    titleEl.dataset.field = 'title';
    titleEl.dataset.fieldLabel = 'العنوان';
    applyStoredFieldPresentation(titleEl, 'title', cardData.title);
    if (!titleEl.dataset.bound) {
      titleEl.dataset.bound = '1';
      makeEditable(titleEl, 'title', (txt) => {
        cardData.title = txt;
      });
    }

    detailsEl.innerHTML = '';
    cardData.rows.forEach((row, idx) => {
      const rowEl = document.createElement('div');
      rowEl.className = row.isName ? 'detail-row detail-row--by' : 'detail-row';

      const lblFieldId = `row-${idx}-label`;
      const labelEl = document.createElement('span');
      labelEl.className = 'detail-label';
      labelEl.dataset.field = lblFieldId;
      labelEl.dataset.fieldLabel = `تسمية: ${row.label}`;
      applyStoredFieldPresentation(labelEl, lblFieldId, row.label);
      if (isEditing) labelEl.contentEditable = 'true';
      makeEditable(labelEl, lblFieldId, (txt) => {
        cardData.rows[idx].label = txt;
        labelEl.dataset.fieldLabel = `تسمية: ${txt || idx + 1}`;
      });

      const valFieldId = `row-${idx}-value`;
      const valueEl = document.createElement('span');
      valueEl.className = 'detail-value';
      if (row.ltr) valueEl.classList.add('detail-value--ltr');
      if (row.isName) valueEl.classList.add('detail-value--name');
      valueEl.dataset.field = valFieldId;
      valueEl.dataset.fieldLabel = row.label || `قيمة ${idx + 1}`;
      applyStoredFieldPresentation(valueEl, valFieldId, row.value);
      if (isEditing) valueEl.contentEditable = 'true';
      makeEditable(valueEl, valFieldId, (txt) => {
        cardData.rows[idx].value = txt;
        if (idx === 1 || idx === 2) syncDefaultQrFromRows();
      });

      rowEl.appendChild(labelEl);
      rowEl.appendChild(valueEl);
      detailsEl.appendChild(rowEl);
    });

    disclaimerEl.innerHTML = '';
    cardData.disclaimer.forEach((line, idx) => {
      const discFieldId = `disc-${idx}`;
      const p = document.createElement('p');
      p.dataset.field = discFieldId;
      p.dataset.fieldLabel = `نص التذييل ${idx + 1}`;
      applyStoredFieldPresentation(p, discFieldId, line);
      if (isEditing) p.contentEditable = 'true';
      makeEditable(p, discFieldId, (txt) => {
        cardData.disclaimer[idx] = txt;
      });
      disclaimerEl.appendChild(p);
    });

    if (!setQrUrl(cardData.qrUrl)) {
      setQrUrl(DEFAULT_DATA.qrUrl, false);
    }
    if (qrInput) qrInput.value = cardData.qrUrl;
    applyEditableState();
  }

  function applyEditableState() {
    const card = document.getElementById('card');
    const editBtn = document.getElementById('editBtn');
    const resetBtn = document.getElementById('resetBtn');
    const qrEditor = document.getElementById('qrEditor');
    const fontToolbar = document.getElementById('fontToolbar');
    const fontDropdown = document.getElementById('fontDropdown');
    const fontSearchInput = document.getElementById('fontSearchInput');
    const titleEl = document.getElementById('cardTitle');

    card.classList.toggle('is-editing', isEditing);
    editBtn.classList.toggle('is-active', isEditing);
    editBtn.textContent = isEditing ? 'حفظ' : 'تعديل';
    resetBtn.hidden = !isEditing;
    qrEditor.hidden = !isEditing;
    if (fontToolbar) fontToolbar.hidden = !isEditing;

    titleEl.contentEditable = isEditing ? 'true' : 'false';
    card.querySelectorAll('.detail-label, .detail-value, .disclaimer p').forEach((el) => {
      el.contentEditable = isEditing ? 'true' : 'false';
    });

    if (!isEditing) {
      card.querySelectorAll('.is-active-field').forEach((el) => el.classList.remove('is-active-field'));
      activeFieldEl = null;
      savedRange = null;
      if (fontDropdown) fontDropdown.hidden = true;
      if (fontSearchInput) fontSearchInput.setAttribute('aria-expanded', 'false');
    } else if (!activeFieldEl || !card.contains(activeFieldEl)) {
      activeFieldEl = titleEl;
      activeFieldEl.classList.add('is-active-field');
      if (typeof syncToolbarFromSelection === 'function') {
        syncToolbarFromSelection();
      }
    }
  }

  // --- High-Resolution Original-Quality PNG Exporter ---
  function roundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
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
    const cardEl = document.getElementById('card');
    const styleNodes = cardEl.querySelectorAll(
      '#cardTitle, .detail-label, .detail-value, .disclaimer p, [data-style-span]'
    );

    const fontPreloads = [];
    const loadedKeys = new Set();
    styleNodes.forEach((node) => {
      const cs = getComputedStyle(node);
      const primary = extractPrimaryFontName(cs.fontFamily);
      fontPreloads.push(ensureFontLoaded(primary));
      const key = `${cs.fontWeight}|${cs.fontSize}|${primary}`;
      if (!loadedKeys.has(key) && document.fonts && document.fonts.load) {
        loadedKeys.add(key);
        fontPreloads.push(
          document.fonts.load(`${cs.fontWeight} ${cs.fontSize} "${primary}"`).catch(() => {})
        );
      }
    });

    if (document.fonts && document.fonts.ready) {
      fontPreloads.push(
        document.fonts.ready,
        document.fonts.load('380 39px "YanbuCardFont"').catch(() => {}),
        document.fonts.load('450 25.5px "YanbuCardFont"').catch(() => {}),
        document.fonts.load('650 29.5px "YanbuCardFont"').catch(() => {}),
        document.fonts.load('700 38.5px "YanbuCardFont"').catch(() => {})
      );
    }
    await Promise.all(fontPreloads);

    const scale = 2;
    const W = CARD_WIDTH;
    const H = CARD_HEIGHT;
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
      if (!ctx) throw new Error('تعذر إنشاء الصورة. يرجى المحاولة مرة أخرى.');
      ctx.scale(scale, scale);

      const cardStyle = getComputedStyle(cardEl);
      const borderWidth = parseFloat(cardStyle.borderTopWidth);
      const borderRadius = parseFloat(cardStyle.borderTopLeftRadius);

      // 1. Crisp white card canvas
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // 2. Clipped Yanbu Chamber vector watermark inside rounded card
      ctx.save();
      roundedRectPath(ctx, 0, 0, W, H, borderRadius);
      ctx.clip();

      const wmSvg = document.getElementById('watermarkSvg');
      if (wmSvg) {
        const markup = new XMLSerializer().serializeToString(wmSvg);
        const watermark = new Image();
        watermark.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
        await watermark.decode();
        ctx.drawImage(watermark, 0, 0, W, H);
      }
      ctx.restore();

      // 3. Outer 8px rounded black border
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = borderWidth;
      roundedRectPath(ctx, borderWidth / 2, borderWidth / 2,
        W - borderWidth, H - borderWidth, borderRadius - borderWidth / 2);
      ctx.stroke();
      ctx.restore();

      // 4. Use the live QR bounds at every screen size.
      const matrix = currentQrMatrix || encodeQR(cardData.qrUrl);
      const n = matrix.length;
      const liveCardRect = cardEl.getBoundingClientRect();
      const liveQrRect = document.getElementById('qrWrap').getBoundingClientRect();
      const qrX = (liveQrRect.left - liveCardRect.left) * W / liveCardRect.width;
      const qrY = (liveQrRect.top - liveCardRect.top) * H / liveCardRect.height;
      const qrW = liveQrRect.width * W / liveCardRect.width;
      const qrH = liveQrRect.height * H / liveCardRect.height;
      // Match the SVG: square modules and quiet zone inside the live QR box.
      const quietZone = getQrQuietZone();
      const moduleSize = Math.min(qrW, qrH) / (n + quietZone * 2);
      const codeSize = moduleSize * n;
      const codeX = qrX + (qrW - codeSize) / 2;
      const codeY = qrY + (qrH - codeSize) / 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(qrX, qrY, qrW, qrH);
      ctx.fillStyle = '#000000';
      for (let r = 0; r < n; r++) {
        const y0 = codeY + r * moduleSize;
        const y1 = codeY + (r + 1) * moduleSize;
        for (let c = 0; c < n; c++) {
          if (matrix[r][c] === 1) {
            const x0 = codeX + c * moduleSize;
            const x1 = codeX + (c + 1) * moduleSize;
            // Integer device pixels avoid seams between adjacent dark modules.
            const px0 = Math.round(x0 * scale) / scale;
            const py0 = Math.round(y0 * scale) / scale;
            ctx.fillRect(px0, py0,
              Math.round(x1 * scale) / scale - px0,
              Math.round(y1 * scale) / scale - py0);
          }
        }
      }

      // 5. Measure live DOM text Ranges relative to #card so layout (including custom fonts & sizes) matches 1:1
      const cardRect = cardEl.getBoundingClientRect();
      const domScale = cardRect.width / W;
      const range = document.createRange();

      function stretchToWdth(stretch) {
        if (!stretch || stretch === 'normal' || stretch === '100%') return null;
        if (stretch.endsWith('%')) {
          const val = parseFloat(stretch);
          if (Number.isFinite(val) && Math.abs(val - 100) > 0.1) return val;
        }
        return null;
      }

      function applyCanvasFont(fontWeight, fontSize, stretch, fontFamily) {
        const s = stretch || '100%';
        const wdth = stretchToWdth(s);
        canvas.style.fontStretch = s;
        canvas.style.fontVariationSettings = wdth !== null ? `"wdth" ${wdth}` : 'normal';
        void getComputedStyle(canvas).fontStretch;
        ctx.font = '10px sans-serif';
        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      }

      function drawTextSegment(text, rect, cs, opts, useCenterAnchor) {
        if (!text || !text.trim()) return;
        const fontSize = parseFloat(cs.fontSize);
        const fontWeight = cs.fontWeight;
        const stretch = cs.fontStretch && cs.fontStretch !== 'normal' ? cs.fontStretch : (opts.stretch || '100%');
        const isLtr = opts.dir === 'ltr';

        const rLeft = (rect.left - cardRect.left) / domScale;
        const rRight = (rect.right - cardRect.left) / domScale;
        const rTop = (rect.top - cardRect.top) / domScale;
        const rWidth = rect.width / domScale;
        const rHeight = rect.height / domScale;

        ctx.save();
        ctx.fillStyle = cs.color || '#000000';
        ctx.direction = isLtr ? 'ltr' : 'rtl';
        ctx.textBaseline = 'alphabetic';
        applyCanvasFont(fontWeight, fontSize, stretch, cs.fontFamily);

        const m = ctx.measureText(text);
        const asc = m.fontBoundingBoxAscent || fontSize * 0.85;
        const desc = m.fontBoundingBoxDescent || fontSize * 0.35;
        const singleLineH = asc + desc;
        const baselineY =
          rHeight > singleLineH * 1.4
            ? rTop + asc
            : rTop + (rHeight - singleLineH) / 2 + asc;

        let anchorX;
        if (useCenterAnchor || opts.align === 'center' || isLtr) {
          ctx.textAlign = 'center';
          anchorX = (rLeft + rRight) / 2;
        } else {
          ctx.textAlign = 'right';
          anchorX = rRight;
        }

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

      function splitTextNodeLines(textNode, cs) {
        const str = textNode.nodeValue || '';
        const len = str.length;
        if (!len) return [];

        range.selectNodeContents(textNode);
        const fullRect = range.getBoundingClientRect();
        const fontSize = parseFloat(cs.fontSize);
        const segStretch = cs.fontStretch && cs.fontStretch !== 'normal' ? cs.fontStretch : '100%';
        applyCanvasFont(cs.fontWeight, fontSize, segStretch, cs.fontFamily);
        const m = ctx.measureText(str);
        const singleLineH =
          (m.fontBoundingBoxAscent || fontSize * 0.85) +
          (m.fontBoundingBoxDescent || fontSize * 0.35);

        if (fullRect.height / domScale <= singleLineH * 1.45 || len <= 1) {
          return [{ text: str, rect: fullRect }];
        }

        const lines = [];
        let segStart = 0;
        let lineTop = null;
        for (let i = 0; i < len; i++) {
          range.setStart(textNode, i);
          range.setEnd(textNode, i + 1);
          const cr = range.getBoundingClientRect();
          if (cr.width === 0 && cr.height === 0) continue;
          if (lineTop === null) {
            lineTop = cr.top;
          } else if (Math.abs(cr.top - lineTop) / domScale > singleLineH * 0.45) {
            range.setStart(textNode, segStart);
            range.setEnd(textNode, i);
            lines.push({ text: str.slice(segStart, i), rect: range.getBoundingClientRect() });
            segStart = i;
            lineTop = cr.top;
          }
        }
        if (segStart < len) {
          range.setStart(textNode, segStart);
          range.setEnd(textNode, len);
          lines.push({ text: str.slice(segStart), rect: range.getBoundingClientRect() });
        }
        return lines;
      }

      function drawDomText(el, opts) {
        if (!el) return;
        const fullText = el.textContent || '';
        if (!fullText.trim()) return;

        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        let curr;
        while ((curr = walker.nextNode())) {
          if (curr.nodeValue && curr.nodeValue.length > 0) {
            textNodes.push(curr);
          }
        }
        if (textNodes.length === 0) return;

        if (textNodes.length === 1 && !el.querySelector('[data-style-span]')) {
          const cs = getComputedStyle(el);
          const segments = splitTextNodeLines(textNodes[0], cs);
          if (segments.length === 1) {
            range.selectNodeContents(el);
            drawTextSegment(fullText, range.getBoundingClientRect(), cs, opts, false);
            return;
          }
          segments.forEach((seg) => drawTextSegment(seg.text, seg.rect, cs, opts, false));
          return;
        }

        textNodes.forEach((tn) => {
          const parentEl = tn.parentElement || el;
          const cs = getComputedStyle(parentEl);
          const segments = splitTextNodeLines(tn, cs);
          segments.forEach((seg) => drawTextSegment(seg.text, seg.rect, cs, opts, true));
        });
      }

      drawDomText(document.getElementById('cardTitle'), {
        align: 'center',
        dir: 'rtl',
        stretch: '100%',
      });

      cardEl.querySelectorAll('.detail-label').forEach((el) => {
        drawDomText(el, { align: 'right', dir: 'rtl', stretch: '100%' });
      });

      cardEl.querySelectorAll('.detail-value').forEach((el) => {
        const isLtr = el.classList.contains('detail-value--ltr');
        drawDomText(el, {
          align: 'right',
          dir: isLtr ? 'ltr' : 'rtl',
          stretch: '100%',
        });
      });

      cardEl.querySelectorAll('.disclaimer p').forEach((el) => {
        drawDomText(el, { align: 'right', dir: 'rtl', stretch: '100%' });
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
    } catch (error) {
      showStatus(error.message || 'تعذر تحميل الصورة. يرجى المحاولة مرة أخرى.');
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  }

  // --- Selection Tracking, Searchable Arabic/Urdu Font Picker & Font Size Controls ---
  function getStyleNodeAtSelection(fieldEl) {
    if (savedRange && fieldEl && fieldEl.contains(savedRange.commonAncestorContainer)) {
      const node = savedRange.commonAncestorContainer;
      const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      if (el && fieldEl.contains(el)) return el;
    }
    return fieldEl;
  }

  function syncToolbarFromSelection() {
    if (!activeFieldEl) return;
    const targetBadge = document.getElementById('activeTargetLabel');
    const fontSizeInput = document.getElementById('fontSizeInput');
    const fontSizeSelect = document.getElementById('fontSizeSelect');
    const fontSearchInput = document.getElementById('fontSearchInput');
    const fontDropdown = document.getElementById('fontDropdown');

    const styleNode = getStyleNodeAtSelection(activeFieldEl);
    const cs = getComputedStyle(styleNode);
    const sizeNum = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    const matchedFont = findFontEntryByCss(cs.fontFamily);

    if (targetBadge) {
      targetBadge.textContent = activeFieldEl.dataset.fieldLabel || 'العنوان';
    }
    if (fontSizeInput && document.activeElement !== fontSizeInput && !Number.isNaN(sizeNum)) {
      fontSizeInput.value = String(sizeNum);
    }
    if (fontSizeSelect) {
      const matchOpt = Array.from(fontSizeSelect.options).find(
        (opt) => Math.abs(parseFloat(opt.value) - sizeNum) < 0.05
      );
      fontSizeSelect.value = matchOpt ? matchOpt.value : '';
    }
    if (
      fontSearchInput &&
      fontDropdown &&
      fontDropdown.hidden &&
      document.activeElement !== fontSearchInput
    ) {
      fontSearchInput.value =
        matchedFont.name === DEFAULT_FONT_NAME
          ? `${DEFAULT_FONT_NAME} (الافتراضي)`
          : matchedFont.name;
    }
  }

  function setActiveField(el) {
    const card = document.getElementById('card');
    if (!card || !el || !card.contains(el)) return;
    if (activeFieldEl && activeFieldEl !== el) {
      activeFieldEl.classList.remove('is-active-field');
    }
    activeFieldEl = el;
    if (isEditing) {
      activeFieldEl.classList.add('is-active-field');
    }
    syncToolbarFromSelection();
  }

  function cleanEmptyStyleSpans(rootEl) {
    rootEl.querySelectorAll('[data-style-span]').forEach((sp) => {
      if (!sp.textContent) {
        sp.remove();
        return;
      }
      if (!sp.style.fontFamily && !sp.style.fontSize) {
        const parent = sp.parentNode;
        while (sp.firstChild) parent.insertBefore(sp.firstChild, sp);
        parent.removeChild(sp);
      }
    });
    rootEl.normalize();
  }

  function applyStyleToSelection(prop, value) {
    if (!isEditing) return;
    const card = document.getElementById('card');
    const targetEl =
      activeFieldEl && card.contains(activeFieldEl)
        ? activeFieldEl
        : document.getElementById('cardTitle');
    if (!targetEl) return;

    setActiveField(targetEl);
    const fieldId = targetEl.dataset.field;
    const totalLen = targetEl.textContent.length;

    const hasSubSelection =
      savedRange &&
      targetEl.contains(savedRange.commonAncestorContainer) &&
      !savedRange.collapsed &&
      savedRange.toString().length > 0 &&
      savedRange.toString().length < totalLen;

    if (hasSubSelection) {
      const selLen = savedRange.toString().length;
      const ancEl =
        savedRange.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? savedRange.commonAncestorContainer
          : savedRange.commonAncestorContainer.parentElement;
      const existingSpan = ancEl ? ancEl.closest('[data-style-span]') : null;

      if (existingSpan && targetEl.contains(existingSpan) && existingSpan.textContent.length === selLen) {
        existingSpan.style[prop] = value;
        savedRange = document.createRange();
        savedRange.selectNodeContents(existingSpan);
      } else {
        const frag = savedRange.extractContents();
        frag.querySelectorAll('[data-style-span]').forEach((nested) => {
          nested.style[prop] = '';
        });
        const sp = document.createElement('span');
        sp.setAttribute('data-style-span', '1');
        sp.style[prop] = value;
        sp.appendChild(frag);
        cleanEmptyStyleSpans(sp);
        savedRange.insertNode(sp);
        savedRange = document.createRange();
        savedRange.selectNodeContents(sp);

        const sel = window.getSelection();
        if (sel && document.activeElement === targetEl) {
          sel.removeAllRanges();
          sel.addRange(savedRange);
        }
      }

      cleanEmptyStyleSpans(targetEl);
      if (fieldId) {
        fieldStyles[fieldId] = fieldStyles[fieldId] || {};
        fieldStyles[fieldId].html = targetEl.innerHTML;
      }
    } else {
      targetEl.style[prop] = value;
      targetEl.querySelectorAll('[data-style-span]').forEach((sp) => {
        sp.style[prop] = '';
      });
      cleanEmptyStyleSpans(targetEl);
      if (fieldId) {
        fieldStyles[fieldId] = fieldStyles[fieldId] || {};
        fieldStyles[fieldId][prop] = value;
        if (targetEl.querySelector('[data-style-span]')) {
          fieldStyles[fieldId].html = targetEl.innerHTML;
        } else {
          delete fieldStyles[fieldId].html;
        }
      }
    }

    saveStateToStorage();
    syncToolbarFromSelection();
  }

  function resetActiveFieldStyle() {
    if (!isEditing || !activeFieldEl) return;
    const fieldId = activeFieldEl.dataset.field;
    activeFieldEl.style.fontFamily = '';
    activeFieldEl.style.fontSize = '';
    const plainText = activeFieldEl.textContent;
    activeFieldEl.textContent = plainText;
    savedRange = null;
    if (fieldId && fieldStyles[fieldId]) {
      delete fieldStyles[fieldId];
    }
    saveStateToStorage();
    syncToolbarFromSelection();
  }

  function initFontToolbar() {
    const card = document.getElementById('card');
    const fontPicker = document.getElementById('fontPicker');
    const fontSearchInput = document.getElementById('fontSearchInput');
    const fontPickerToggle = document.getElementById('fontPickerToggle');
    const fontDropdown = document.getElementById('fontDropdown');
    const fontList = document.getElementById('fontList');
    const fontSizeInput = document.getElementById('fontSizeInput');
    const fontSizeSelect = document.getElementById('fontSizeSelect');
    const fontSizeDecBtn = document.getElementById('fontSizeDecBtn');
    const fontSizeIncBtn = document.getElementById('fontSizeIncBtn');
    const resetFieldStyleBtn = document.getElementById('resetFieldStyleBtn');

    if (!fontPicker || !fontSearchInput || !fontDropdown || !fontList) return;

    let searchLoadTimer = null;
    let scrollLoadTimer = null;

    function loadVisibleFontItems() {
      const items = fontList.querySelectorAll('.font-option');
      const top = fontList.scrollTop - 80;
      const bottom = fontList.scrollTop + fontList.clientHeight + 180;
      items.forEach((li) => {
        if (li.offsetTop + li.offsetHeight >= top && li.offsetTop <= bottom) {
          ensureFontLoaded(li.dataset.fontName);
        }
      });
    }

    function getActiveFontName() {
      if (!activeFieldEl) return DEFAULT_FONT_NAME;
      const styleNode = getStyleNodeAtSelection(activeFieldEl);
      return findFontEntryByCss(getComputedStyle(styleNode).fontFamily).name;
    }

    function filterCatalog(query) {
      const q = (query || '').trim().toLowerCase();
      if (!q) return FONT_CATALOG;
      return FONT_CATALOG.filter((entry) => {
        return (
          entry.name.toLowerCase().includes(q) ||
          entry.label.toLowerCase().includes(q) ||
          entry.tag.toLowerCase().includes(q) ||
          entry.keywords.toLowerCase().includes(q)
        );
      });
    }

    function renderFontList(query, shouldPreloadMatches) {
      const matches = filterCatalog(query);
      const activeName = getActiveFontName();
      fontList.innerHTML = '';

      if (matches.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'font-empty';
        empty.textContent = 'لا توجد خطوط مطابقة للبحث';
        fontList.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      matches.forEach((entry) => {
        const li = document.createElement('li');
        li.className = 'font-option';
        if (entry.name === activeName) li.classList.add('is-selected');
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', entry.name === activeName ? 'true' : 'false');
        li.dataset.fontName = entry.name;

        const meta = document.createElement('div');
        meta.className = 'font-option-meta';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'font-option-name';
        nameSpan.textContent = entry.name;

        const tagSpan = document.createElement('span');
        tagSpan.className = 'font-option-tag';
        tagSpan.textContent = entry.tag;

        meta.appendChild(nameSpan);
        meta.appendChild(tagSpan);

        const preview = document.createElement('span');
        preview.className = 'font-option-preview';
        preview.style.fontFamily = getFontCssStack(entry);
        preview.textContent = entry.tag.includes('أردو') ? 'نستعليق اردو / عربي' : 'نموذج خط عربي';

        li.appendChild(meta);
        li.appendChild(preview);

        li.addEventListener('mousedown', (e) => {
          e.preventDefault();
        });

        li.addEventListener('click', () => {
          const stack = getFontCssStack(entry);
          ensureFontLoaded(entry.name);
          applyStyleToSelection('fontFamily', stack);
          closeDropdown();
          syncToolbarFromSelection();
        });

        frag.appendChild(li);
      });
      fontList.appendChild(frag);

      if (shouldPreloadMatches) {
        clearTimeout(searchLoadTimer);
        searchLoadTimer = setTimeout(() => {
          matches.slice(0, 16).forEach((entry) => {
            if (entry.source === 'google') ensureFontLoaded(entry.name);
          });
        }, 60);
      }

      requestAnimationFrame(loadVisibleFontItems);
    }

    function openDropdown(showAll) {
      fontDropdown.hidden = false;
      fontSearchInput.setAttribute('aria-expanded', 'true');
      renderFontList(showAll ? '' : fontSearchInput.value, !showAll);
      const selected = fontList.querySelector('.font-option.is-selected');
      if (selected && showAll) {
        selected.scrollIntoView({ block: 'nearest' });
      }
    }

    function closeDropdown() {
      if (fontDropdown.hidden) return;
      fontDropdown.hidden = true;
      fontSearchInput.setAttribute('aria-expanded', 'false');
      syncToolbarFromSelection();
    }

    fontSearchInput.addEventListener('focus', () => {
      openDropdown(true);
      fontSearchInput.select();
    });

    fontSearchInput.addEventListener('click', () => {
      if (fontDropdown.hidden) {
        openDropdown(true);
        fontSearchInput.select();
      }
    });

    fontSearchInput.addEventListener('input', () => {
      fontDropdown.hidden = false;
      fontSearchInput.setAttribute('aria-expanded', 'true');
      renderFontList(fontSearchInput.value, true);
    });

    fontSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDropdown();
        fontSearchInput.blur();
      } else if (e.key === 'Enter') {
        const firstOpt = fontList.querySelector('.font-option');
        if (firstOpt) {
          e.preventDefault();
          firstOpt.click();
        }
      }
    });

    fontPickerToggle.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });

    fontPickerToggle.addEventListener('click', () => {
      if (fontDropdown.hidden) {
        fontSearchInput.focus();
      } else {
        closeDropdown();
      }
    });

    fontList.addEventListener('scroll', () => {
      clearTimeout(scrollLoadTimer);
      scrollLoadTimer = setTimeout(loadVisibleFontItems, 80);
    });

    document.addEventListener('pointerdown', (e) => {
      if (!fontPicker.contains(e.target)) {
        closeDropdown();
      }
    });

    function applyFontSizeValue(raw) {
      const val = parseFloat(raw);
      if (Number.isNaN(val)) return;
      const clamped = Math.min(96, Math.max(10, Math.round(val * 10) / 10));
      applyStyleToSelection('fontSize', `${clamped}px`);
      fontSizeInput.value = String(clamped);
    }

    fontSizeInput.addEventListener('input', () => {
      applyFontSizeValue(fontSizeInput.value);
    });

    fontSizeInput.addEventListener('change', () => {
      applyFontSizeValue(fontSizeInput.value);
    });

    fontSizeSelect.addEventListener('change', () => {
      if (fontSizeSelect.value) {
        applyFontSizeValue(fontSizeSelect.value);
      }
    });

    [fontSizeDecBtn, fontSizeIncBtn, resetFieldStyleBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('mousedown', (e) => e.preventDefault());
    });

    fontSizeDecBtn.addEventListener('click', () => {
      const cur = parseFloat(fontSizeInput.value) || 28;
      applyFontSizeValue(cur - 1);
    });

    fontSizeIncBtn.addEventListener('click', () => {
      const cur = parseFloat(fontSizeInput.value) || 28;
      applyFontSizeValue(cur + 1);
    });

    resetFieldStyleBtn.addEventListener('click', () => {
      resetActiveFieldStyle();
    });

    function captureCardSelection() {
      if (!isEditing) return;
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const rng = sel.getRangeAt(0);
        const anc = rng.commonAncestorContainer;
        const el = anc.nodeType === Node.ELEMENT_NODE ? anc : anc.parentElement;
        const fieldEl = el ? el.closest('[data-field]') : null;
        if (fieldEl && card.contains(fieldEl)) {
          savedRange = rng.cloneRange();
          setActiveField(fieldEl);
          return;
        }
      }
      const activeEl = document.activeElement;
      const focusedField = activeEl && activeEl.closest ? activeEl.closest('[data-field]') : null;
      if (focusedField && card.contains(focusedField)) {
        setActiveField(focusedField);
      }
    }

    card.addEventListener('focusin', (e) => {
      if (!isEditing) return;
      const fieldEl = e.target.closest ? e.target.closest('[data-field]') : null;
      if (fieldEl && card.contains(fieldEl)) {
        setActiveField(fieldEl);
      }
    });
    card.addEventListener('mouseup', captureCardSelection);
    card.addEventListener('keyup', captureCardSelection);
    document.addEventListener('selectionchange', () => {
      if (!isEditing) return;
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      const rng = sel.getRangeAt(0);
      const anc = rng.commonAncestorContainer;
      const el = anc.nodeType === Node.ELEMENT_NODE ? anc : anc.parentElement;
      if (el && card.contains(el)) {
        captureCardSelection();
      }
    });
  }

  // --- Toolbar Controls & Responsive Scaling ---
  function initControls() {
    const editBtn = document.getElementById('editBtn');
    const resetBtn = document.getElementById('resetBtn');
    const downloadBtn = document.getElementById('downloadPngBtn');
    const qrInput = document.getElementById('qrUrlInput');

    initFontToolbar();

    editBtn.addEventListener('click', () => {
      isEditing = !isEditing;
      applyEditableState();
      if (isEditing) {
        const titleEl = document.getElementById('cardTitle');
        setActiveField(titleEl);
        titleEl.focus();
      }
    });

    resetBtn.addEventListener('click', () => {
      cardData = cloneDefaultData();
      fieldStyles = {};
      qrCustomUrl = false;
      savedRange = null;
      activeFieldEl = null;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
      renderCard();
      const fontDropdownEl = document.getElementById('fontDropdown');
      if (fontDropdownEl) fontDropdownEl.hidden = true;
      const fontSearchEl = document.getElementById('fontSearchInput');
      if (fontSearchEl) fontSearchEl.setAttribute('aria-expanded', 'false');
      if (isEditing) {
        const titleEl = document.getElementById('cardTitle');
        setActiveField(titleEl);
      } else {
        syncToolbarFromSelection();
      }
    });

    downloadBtn.addEventListener('click', () => {
      downloadCardPng();
    });

    qrInput.addEventListener('input', () => {
      if (!setQrUrl(qrInput.value, true)) return;
      saveStateToStorage();
    });
    qrInput.addEventListener('blur', () => {
      // Show the exact link that is encoded, including an automatically added scheme.
      qrInput.value = cardData.qrUrl;
    });
  }

  function updateScale() {
    const card = document.getElementById('card');
    const viewport = document.getElementById('cardViewport');
    if (!card || !viewport) return;
    viewport.style.width = '100%';
    const vw = document.documentElement.clientWidth;
    const scale = Math.min(1, vw / CARD_WIDTH);
    viewport.style.width = `${CARD_WIDTH * scale}px`;
    viewport.style.height = `${CARD_HEIGHT * scale}px`;
    card.style.transform = scale < 1 ? `scale(${scale})` : 'none';
  }

  // Expose helper for automated verification if needed
  window.__cardApp = {
    encodeQR,
    renderCardPngBytes,
    getData: () => cardData,
    getFonts: () => FONT_CATALOG,
    getFieldStyles: () => fieldStyles,
    loadGoogleFont: ensureFontLoaded,
  };

  loadStateFromStorage();
  renderCard();
  initControls();
  updateScale();
  window.addEventListener('resize', updateScale);
})();
