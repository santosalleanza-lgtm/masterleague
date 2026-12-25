'use strict';
const assert = require('assert');
const fs = require('fs');

const themes = require('../shared/themes.js');
const css = fs.readFileSync('shared/themes.css', 'utf8');
const platform = fs.readFileSync('plataforma/index.html', 'utf8');
const app = fs.readFileSync('plataforma/app.js', 'utf8');
const sales = fs.readFileSync('vendas/index.html', 'utf8');
const management = fs.readFileSync('gestao/index.html', 'utf8');

const IDS = ['arcade-2002', 'neon-arena', 'estadio-realista', 'retro-pixel'];
assert.deepStrictEqual(themes.THEMES.map(t => t.id), IDS, 'quatro temas completos');
assert.strictEqual(themes.DEFAULT_THEME, 'arcade-2002');
assert.strictEqual(themes.normalize('neon-arena'), 'neon-arena');
assert.strictEqual(themes.normalize('arena-neon'), 'neon-arena', 'ambiente antigo migra');
assert.strictEqual(themes.normalize('quadra-classica'), 'estadio-realista');
assert.strictEqual(themes.normalize('qualquer-coisa'), 'arcade-2002');

/* Cada tema muda fonte, botão, card, densidade, tabela e fundo. */
IDS.forEach(id => {
  const block = css.match(new RegExp('html\\[data-theme="' + id + '"\\]\\{([\\s\\S]*?)\\n\\}'));
  assert(block, 'variáveis de ' + id);
  ['--ml-font:', '--ml-display:', '--ml-card-pad:', '--ml-btn-min:',
   '--ml-radius-card:', '--ml-radius-btn:', '--ml-card-bg:', '--ml-btn-bg:',
   '--ml-btn-active-bg:', '--ml-table-head-bg:', '--ml-ball-opacity:']
    .forEach(token => assert(block[1].includes(token), id + ' define ' + token));
  assert(css.includes('html[data-theme="' + id + '"] .btn'), id + ' muda botões');
  assert(css.includes('[data-preview="' + id + '"] .theme-preview'), id + ' tem prévia fiel');
});
assert(css.includes('Impact,Haettenschweiler'), 'Arcade usa fonte condensada');
assert(css.includes('Georgia,"Times New Roman"'), 'Realista usa fonte clássica');
assert(css.includes('"Courier New",ui-monospace'), 'Pixel usa fonte de terminal');
assert(css.includes('clip-path:polygon(9px 0'), 'Arcade inclina botões');
assert(css.includes('html[data-theme="neon-arena"] .main-nav'), 'Neon muda o menu');
assert(css.includes('html[data-theme="estadio-realista"] tbody tr:nth-child(even)'),
  'Realista muda a tabela');
assert(css.includes('html[data-theme="retro-pixel"] th,html[data-theme="retro-pixel"] td'),
  'Pixel muda a grade da tabela');
assert(css.includes('ml-theme-flip'), 'transição 3D ao trocar tema');
assert(css.includes('prefers-reduced-motion:reduce'), 'respeita movimento reduzido');

/* Contraste mínimo das paletas principais (WCAG AA para texto normal). */
function luminance(hex) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function variable(id, name) {
  const block = css.match(new RegExp('html\\[data-theme="' + id + '"\\]\\{([\\s\\S]*?)\\n\\}'))[1];
  return block.match(new RegExp(name + ':(#[0-9a-f]{6})', 'i'))[1];
}
IDS.forEach(id => {
  assert(contrast(variable(id, '--text'), variable(id, '--bg')) >= 4.5, id + ' texto/fundo AA');
  assert(contrast(variable(id, '--muted'), variable(id, '--bg')) >= 4.5, id + ' muted/fundo AA');
  assert(contrast(variable(id, '--text'), variable(id, '--surface')) >= 4.5, id + ' texto/card AA');
});

/* Seletor visual, salvo no aparelho e compartilhado entre as páginas. */
assert(platform.includes('data-theme-toggle') && platform.includes('data-theme-panel'));
IDS.forEach(id => {
  assert(platform.includes('data-theme-choice="' + id + '"'), 'opção ' + id);
  assert(platform.includes('data-preview="' + id + '"'), 'prévia ' + id);
});
assert(platform.includes('role="radiogroup"') && platform.includes('aria-checked="true"'));
assert(!platform.includes('id="themeSelect"'), 'select antigo saiu');
assert(app.includes('MLThemes.readSaved') && app.includes('MLThemes.initPicker'));
[platform, sales, management].forEach(page => {
  assert(page.includes('shared/themes.css?v='), 'themes.css carregado');
  assert(page.includes('shared/themes.js?v='), 'themes.js carregado no head');
});
assert(sales.includes('4 temas videogame') && !sales.includes('6 ambientes'));
assert(sales.includes('MLThemes.apply(window, t.id)'), 'vendas troca o tema de verdade');

/* Aplicar salva nas duas chaves e marca o documento. */
const saved = {};
const classes = new Set();
const fakeDoc = {
  documentElement: {
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k] || null; },
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); }
    },
    offsetWidth: 100
  },
  body: { setAttribute() {} },
  querySelectorAll() { return []; }
};
const fakeWin = {
  document: fakeDoc,
  localStorage: {
    getItem(k) { return saved[k] || null; },
    setItem(k, v) { saved[k] = v; }
  },
  matchMedia() { return { matches: true }; },
  clearTimeout() {},
  setTimeout() { return 1; }
};
assert.strictEqual(themes.apply(fakeWin, 'retro-pixel'), 'retro-pixel');
assert.strictEqual(fakeDoc.documentElement.attrs['data-theme'], 'retro-pixel');
assert.strictEqual(saved[themes.STORAGE_KEY], 'retro-pixel');
assert.strictEqual(saved[themes.LEGACY_STORAGE_KEY], 'retro-pixel');
assert.strictEqual(themes.readSaved(fakeWin), 'retro-pixel');

console.log('themes.test.js OK');
