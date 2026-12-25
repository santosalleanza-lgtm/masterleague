/* Mascote MasterLeague: goleiro original, olhar segue ponteiro, 3 cenários. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('shared/mascot.js');
const css = read('shared/mascot.css');
const app = read('plataforma/app.js');
const vendas = read('vendas/index.html');
const plat = read('plataforma/index.html');

['dia', 'por-do-sol', 'noite'].forEach((s) => {
  assert.ok(js.includes("id: '" + s + "'"), 'cenário ' + s + ' no JS');
  assert.ok(css.includes('[data-scene="' + s + '"]'), 'cenário ' + s + ' no CSS');
});
assert.ok(js.includes('ml-head') && js.includes('ml-pupils'), 'cabeça/olhos separados no SVG');
assert.ok(css.includes('var(--look-x)') && css.includes('var(--head-r)'),
  'olhar/cabeça movidos por variáveis CSS');
assert.ok(js.includes("addEventListener('pointermove'") &&
  js.includes("addEventListener('pointerdown'"), 'segue cursor e toque');
assert.ok(js.includes('ml-scene-btn') && js.includes('Acender refletores'),
  'botão troca cenário até refletores');
assert.ok(css.includes('@keyframes ml-letterbox') && css.includes('@keyframes ml-sweep'),
  'transição cinematográfica letterbox + varredura');
assert.ok(css.includes('prefers-reduced-motion'), 'reduced-motion respeitado');
assert.ok((app.match(/data-ml-mascot/g) || []).length >= 2,
  'mascote na abertura e nas credenciais');
assert.ok(vendas.includes('data-ml-mascot'), 'mascote no hero de vendas');
assert.ok(plat.includes('shared/mascot.js') && plat.includes('shared/mascot.css'),
  'assets do mascote na plataforma');
assert.ok(vendas.includes('shared/mascot.js') && vendas.includes('shared/mascot.css'),
  'assets do mascote em vendas');
assert.ok(/mascot\.js\?v=\d{14}/.test(plat) && /mascot\.css\?v=\d{14}/.test(vendas),
  'assets versionados');
/* preços/login intactos */
assert.ok(vendas.includes('R$ 390') && vendas.includes('R$ 149/mês') &&
  vendas.includes('R$ 299/mês'), 'preços mantidos');
assert.ok(app.includes('auth-login') && app.includes('trainer-login') &&
  app.includes('admin-login'), 'login mantido');
console.log('mascot.test.js: mascote, olhar, cenários e transição OK');
