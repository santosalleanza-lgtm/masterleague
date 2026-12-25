'use strict';
const assert = require('assert');
const fs = require('fs');

const themes = require('../shared/themes.js');
const css = fs.readFileSync('shared/themes.css', 'utf8');
const platform = fs.readFileSync('plataforma/index.html', 'utf8');
const app = fs.readFileSync('plataforma/app.js', 'utf8');
const sales = fs.readFileSync('vendas/index.html', 'utf8');
const management = fs.readFileSync('gestao/index.html', 'utf8');

const IDS = ['azul', 'verde', 'roxo'];
assert.deepStrictEqual(themes.THEMES.map(t => t.id), IDS, 'três cores simples');
assert.strictEqual(themes.DEFAULT_THEME, 'azul');
assert.strictEqual(themes.normalize('roxo'), 'roxo');
/* Temas antigos migram para a cor mais próxima. */
assert.strictEqual(themes.normalize('arcade-2002'), 'azul');
assert.strictEqual(themes.normalize('neon-arena'), 'roxo');
assert.strictEqual(themes.normalize('estadio-realista'), 'verde');
assert.strictEqual(themes.normalize('retro-pixel'), 'verde');
assert.strictEqual(themes.normalize('arena-neon'), 'roxo');
assert.strictEqual(themes.normalize('quadra-classica'), 'verde');
assert.strictEqual(themes.normalize('qualquer-coisa'), 'azul');

/* Só a paleta muda: sem fonte/display/densidade por tema. */
IDS.forEach(id => {
  const block = css.match(new RegExp('html\\[data-theme="' + id + '"\\]\\{([\\s\\S]*?)\\n\\}'));
  assert(block, 'paleta de ' + id);
  ['--bg:', '--surface:', '--text:', '--muted:', '--accent:', '--hero:']
    .forEach(token => assert(block[1].includes(token), id + ' define ' + token));
  assert(!block[1].includes('--ml-font'), id + ' não muda fonte');
  assert(!block[1].includes('--ml-btn-min'), id + ' não muda tamanho de botão');
});
assert(!css.includes('Impact'), 'sem fonte exagerada');
assert(!css.includes('clip-path:polygon'), 'sem botão inclinado');
assert(css.includes('font-family:system-ui'), 'fonte do aparelho');
assert(css.includes('min-height:38px'), 'botões menores e consistentes');
assert(css.includes('opacity:.035'), 'bolas de fundo discretas');
assert(css.includes('prefers-reduced-motion:reduce'), 'respeita movimento reduzido');

/* Contraste mínimo das paletas (WCAG AA para texto normal). */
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

/* Seletor simples: 3 linhas com bolinha de cor, sem prévia gigante. */
assert(platform.includes('data-theme-toggle') && platform.includes('data-theme-panel'));
IDS.forEach(id => assert(platform.includes('data-theme-choice="' + id + '"'), 'opção ' + id));
assert(!platform.includes('theme-preview'), 'prévia exagerada saiu');
assert(!platform.includes('Escolha seu jogo'), 'painel simplificado');
assert(platform.includes('role="radiogroup"') && platform.includes('aria-checked="true"'));
assert(app.includes('MLThemes.readSaved') && app.includes('MLThemes.initPicker'));
[platform, sales, management].forEach(page => {
  assert(page.includes('shared/themes.css?v='), 'themes.css carregado');
  assert(page.includes('shared/themes.js?v='), 'themes.js carregado no head');
});
assert(sales.includes('3 cores') && !sales.includes('4 temas'));
assert(sales.includes('MLThemes.apply(window, t.id)'), 'vendas troca a cor de verdade');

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
assert.strictEqual(themes.apply(fakeWin, 'roxo'), 'roxo');
assert.strictEqual(fakeDoc.documentElement.attrs['data-theme'], 'roxo');
assert.strictEqual(saved[themes.STORAGE_KEY], 'roxo');
assert.strictEqual(saved[themes.LEGACY_STORAGE_KEY], 'roxo');
assert.strictEqual(themes.readSaved(fakeWin), 'roxo');
assert.strictEqual(themes.apply(fakeWin, 'neon-arena'), 'roxo', 'tema antigo migra ao aplicar');

console.log('themes.test.js OK');
