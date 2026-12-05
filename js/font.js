/*
 * Bitmap 5x7 pixel font with French accents, rendered through per-colour glyph caches.
 * Glyph rows are written as 5-bit strings (1 = pixel). Rows 0-6 sit above the baseline,
 * rows 7-8 are descenders. Accented letters are composed from a base glyph and a mark.
 */
const Font = (() => {
  const glyphs = {};
  const ADV = 6; // horizontal advance per char (5 px + 1 px spacing)
  const LINE = 11; // line height

  function def(ch, rows, yOff = 0) {
    glyphs[ch] = { rows: rows.split(' '), yOff };
  }

  // Uppercase
  def('A', '01110 10001 10001 11111 10001 10001 10001');
  def('B', '11110 10001 10001 11110 10001 10001 11110');
  def('C', '01110 10001 10000 10000 10000 10001 01110');
  def('D', '11110 10001 10001 10001 10001 10001 11110');
  def('E', '11111 10000 10000 11110 10000 10000 11111');
  def('F', '11111 10000 10000 11110 10000 10000 10000');
  def('G', '01110 10001 10000 10111 10001 10001 01111');
  def('H', '10001 10001 10001 11111 10001 10001 10001');
  def('I', '01110 00100 00100 00100 00100 00100 01110');
  def('J', '00111 00010 00010 00010 00010 10010 01100');
  def('K', '10001 10010 10100 11000 10100 10010 10001');
  def('L', '10000 10000 10000 10000 10000 10000 11111');
  def('M', '10001 11011 10101 10101 10001 10001 10001');
  def('N', '10001 10001 11001 10101 10011 10001 10001');
  def('O', '01110 10001 10001 10001 10001 10001 01110');
  def('P', '11110 10001 10001 11110 10000 10000 10000');
  def('Q', '01110 10001 10001 10001 10101 10010 01101');
  def('R', '11110 10001 10001 11110 10100 10010 10001');
  def('S', '01111 10000 10000 01110 00001 00001 11110');
  def('T', '11111 00100 00100 00100 00100 00100 00100');
  def('U', '10001 10001 10001 10001 10001 10001 01110');
  def('V', '10001 10001 10001 10001 10001 01010 00100');
  def('W', '10001 10001 10001 10101 10101 10101 01010');
  def('X', '10001 10001 01010 00100 01010 10001 10001');
  def('Y', '10001 10001 01010 00100 00100 00100 00100');
  def('Z', '11111 00001 00010 00100 01000 10000 11111');

  // Lowercase
  def('a', '00000 00000 01110 00001 01111 10001 01111');
  def('b', '10000 10000 10110 11001 10001 10001 11110');
  def('c', '00000 00000 01110 10000 10000 10001 01110');
  def('d', '00001 00001 01101 10011 10001 10001 01111');
  def('e', '00000 00000 01110 10001 11111 10000 01110');
  def('f', '00110 01001 01000 11100 01000 01000 01000');
  def('g', '00000 00000 01111 10001 10001 10001 01111 00001 01110');
  def('h', '10000 10000 10110 11001 10001 10001 10001');
  def('i', '00100 00000 01100 00100 00100 00100 01110');
  def('j', '00010 00000 00110 00010 00010 00010 00010 10010 01100');
  def('k', '10000 10000 10010 10100 11000 10100 10010');
  def('l', '01100 00100 00100 00100 00100 00100 01110');
  def('m', '00000 00000 11010 10101 10101 10101 10101');
  def('n', '00000 00000 10110 11001 10001 10001 10001');
  def('o', '00000 00000 01110 10001 10001 10001 01110');
  def('p', '00000 00000 11110 10001 10001 10001 11110 10000 10000');
  def('q', '00000 00000 01111 10001 10001 10001 01111 00001 00001');
  def('r', '00000 00000 10110 11001 10000 10000 10000');
  def('s', '00000 00000 01111 10000 01110 00001 11110');
  def('t', '01000 01000 11100 01000 01000 01001 00110');
  def('u', '00000 00000 10001 10001 10001 10011 01101');
  def('v', '00000 00000 10001 10001 10001 01010 00100');
  def('w', '00000 00000 10001 10001 10101 10101 01010');
  def('x', '00000 00000 10001 01010 00100 01010 10001');
  def('y', '00000 00000 10001 10001 10001 10001 01111 00001 01110');
  def('z', '00000 00000 11111 00010 00100 01000 11111');
  def('ı', '00000 00000 01100 00100 00100 00100 01110'); // dotless i (base for î, ï)
  def('œ', '00000 00000 01010 10101 10111 10100 01011');

  // Digits
  def('0', '01110 10001 10011 10101 11001 10001 01110');
  def('1', '00100 01100 00100 00100 00100 00100 01110');
  def('2', '01110 10001 00001 00010 00100 01000 11111');
  def('3', '11111 00010 00100 00010 00001 10001 01110');
  def('4', '00010 00110 01010 10010 11111 00010 00010');
  def('5', '11111 10000 11110 00001 00001 10001 01110');
  def('6', '00110 01000 10000 11110 10001 10001 01110');
  def('7', '11111 00001 00010 00100 01000 01000 01000');
  def('8', '01110 10001 10001 01110 10001 10001 01110');
  def('9', '01110 10001 10001 01111 00001 00010 01100');

  // Punctuation and symbols
  def(' ', '00000 00000 00000 00000 00000 00000 00000');
  def('!', '00100 00100 00100 00100 00100 00000 00100');
  def('?', '01110 10001 00001 00010 00100 00000 00100');
  def('.', '00000 00000 00000 00000 00000 01100 01100');
  def(',', '00000 00000 00000 00000 01100 00100 01000');
  def(':', '00000 01100 01100 00000 01100 01100 00000');
  def(';', '00000 01100 01100 00000 01100 00100 01000');
  def("'", '00100 00100 01000 00000 00000 00000 00000');
  def('"', '01010 01010 01010 00000 00000 00000 00000');
  def('-', '00000 00000 00000 01110 00000 00000 00000');
  def('+', '00000 00100 00100 11111 00100 00100 00000');
  def('=', '00000 00000 11111 00000 11111 00000 00000');
  def('/', '00001 00001 00010 00100 01000 10000 10000');
  def('(', '00010 00100 01000 01000 01000 00100 00010');
  def(')', '01000 00100 00010 00010 00010 00100 01000');
  def('[', '01110 01000 01000 01000 01000 01000 01110');
  def(']', '01110 00010 00010 00010 00010 00010 01110');
  def('*', '00000 00100 10101 01110 10101 00100 00000');
  def('%', '11000 11001 00010 00100 01000 10011 00011');
  def('&', '01100 10010 10100 01000 10101 10010 01101');
  def('#', '01010 01010 11111 01010 11111 01010 01010');
  def('<', '00010 00100 01000 10000 01000 00100 00010');
  def('>', '01000 00100 00010 00001 00010 00100 01000');
  def('_', '00000 00000 00000 00000 00000 00000 11111');
  def('«', '00000 00101 01010 10100 01010 00101 00000');
  def('»', '00000 10100 01010 00101 01010 10100 00000');
  def('…', '00000 00000 00000 00000 00000 00000 10101');
  def('°', '01100 10010 10010 01100 00000 00000 00000');
  def('•', '00000 00000 01110 01110 01110 00000 00000');
  def('×', '00000 10001 01010 00100 01010 10001 00000');
  // Icons
  def('♥', '00000 01010 11111 11111 01110 00100 00000');
  def('★', '00100 00100 11111 01110 01010 10001 00000');
  def('✨', '00100 10101 01110 11011 01110 10101 00100');
  def('🔒', '01110 10001 10001 11111 11011 11011 11111');
  def('→', '00000 00100 00010 11111 00010 00100 00000');
  def('←', '00000 00100 01000 11111 01000 00100 00000');
  def('▶', '01000 01100 01110 01111 01110 01100 01000');
  def('◀', '00010 00110 01110 11110 01110 00110 00010');
  def('▲', '00000 00100 01110 11111 00000 00000 00000');
  def('▼', '00000 00000 11111 01110 00100 00000 00000');
  def('♪', '00110 00101 00100 00100 01100 11100 01100');

  // Accent composition
  const MARKS = {
    acute: ['00010', '00100'],
    grave: ['01000', '00100'],
    circ: ['00100', '01010'],
    trema: ['00000', '01010'],
  };
  function lower(ch, base, mark) {
    const rows = glyphs[base].rows.slice();
    rows[0] = MARKS[mark][0];
    rows[1] = MARKS[mark][1];
    glyphs[ch] = { rows, yOff: 0 };
  }
  function upper(ch, base, mark) {
    glyphs[ch] = { rows: MARKS[mark].concat(glyphs[base].rows), yOff: -2 };
  }
  lower('à', 'a', 'grave'); lower('â', 'a', 'circ'); lower('ä', 'a', 'trema');
  lower('é', 'e', 'acute'); lower('è', 'e', 'grave'); lower('ê', 'e', 'circ'); lower('ë', 'e', 'trema');
  lower('î', 'ı', 'circ'); lower('ï', 'ı', 'trema');
  lower('ô', 'o', 'circ'); lower('ö', 'o', 'trema');
  lower('ù', 'u', 'grave'); lower('û', 'u', 'circ'); lower('ü', 'u', 'trema');
  upper('À', 'A', 'grave'); upper('Â', 'A', 'circ'); upper('É', 'E', 'acute'); upper('È', 'E', 'grave');
  upper('Ê', 'E', 'circ'); upper('Î', 'I', 'circ'); upper('Ô', 'O', 'circ'); upper('Ù', 'U', 'grave');
  upper('Û', 'U', 'circ');
  glyphs['ç'] = { rows: glyphs.c.rows.concat(['00100', '01000']), yOff: 0 };
  glyphs['Ç'] = { rows: glyphs.C.rows.concat(['00100', '01000']), yOff: 0 };
  const ALIASES = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', ' ': ' ', 'Œ': 'œ' };

  // Glyph cache: one small canvas per (char, colour).
  const cache = new Map();
  function glyphCanvas(ch, color) {
    const key = ch + '|' + color;
    let c = cache.get(key);
    if (c) return c;
    const g = glyphs[ch] || glyphs['?'];
    c = document.createElement('canvas');
    c.width = 5;
    c.height = g.rows.length;
    const x = c.getContext('2d');
    x.fillStyle = color;
    g.rows.forEach((row, y) => {
      for (let i = 0; i < 5; i++) if (row[i] === '1') x.fillRect(i, y, 1, 1);
    });
    c.yOff = g.yOff;
    cache.set(key, c);
    return c;
  }

  function normalize(text) {
    let out = '';
    for (const ch of String(text)) out += ALIASES[ch] || ch;
    return out;
  }

  /** Width in pixels of a single line. */
  function width(text, scale = 1) {
    const n = [...normalize(text)].length;
    return n ? (n * ADV - 1) * scale : 0;
  }

  /**
   * Draw a single line. opts: color, scale, align ('left'|'center'|'right'),
   * shadow (colour), rainbow (bool), wave (amplitude in px).
   */
  function draw(ctx, text, x, y, opts = {}) {
    const scale = opts.scale || 1;
    const chars = [...normalize(text)];
    let cx = x;
    const w = width(text, scale);
    if (opts.align === 'center') cx = Math.round(x - w / 2);
    else if (opts.align === 'right') cx = Math.round(x - w);
    const t = performance.now() / 1000;
    chars.forEach((ch, i) => {
      if (ch !== ' ') {
        const dy = opts.wave ? Math.round(Math.sin(t * 6 + i * 0.6) * opts.wave) : 0;
        let color = opts.color || '#fff';
        if (opts.rainbow) color = RAINBOW[(i + Math.floor(t * 8)) % RAINBOW.length];
        if (opts.shadow) {
          const s = glyphCanvas(ch, opts.shadow);
          ctx.drawImage(s, cx + scale, y + (s.yOff + 1) * scale + dy, 5 * scale, s.height * scale);
        }
        const g = glyphCanvas(ch, color);
        ctx.drawImage(g, cx, y + g.yOff * scale + dy, 5 * scale, g.height * scale);
      }
      cx += ADV * scale;
    });
  }

  /** Word-wrap text into lines of at most maxChars characters. Honours '\n'. */
  function wrap(text, maxChars) {
    const out = [];
    normalize(text).split('\n').forEach((para) => {
      let line = '';
      para.split(' ').forEach((word) => {
        if (!line.length) line = word;
        else if ([...line].length + 1 + [...word].length <= maxChars) line += ' ' + word;
        else {
          out.push(line);
          line = word;
        }
      });
      out.push(line);
    });
    return out;
  }

  /** Draw several lines; returns the total height used. */
  function drawLines(ctx, lines, x, y, opts = {}) {
    const lh = (opts.lineHeight || LINE) * (opts.scale || 1);
    lines.forEach((l, i) => draw(ctx, l, x, y + i * lh, opts));
    return lines.length * lh;
  }

  return { draw, drawLines, width, wrap, ADV, LINE };
})();
