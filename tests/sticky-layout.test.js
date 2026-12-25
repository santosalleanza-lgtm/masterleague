const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const premium = read('shared/premium.css');
const themes = read('shared/themes.css');
const platform = read('plataforma/index.html');

assert.ok(!premium.includes('.topbar,.main-nav,.app,.footer,main,header,footer{position:relative'),
  'premium.css não transforma topo/menu sticky em relative');
assert.match(premium, /\.topbar,\.main-nav\{position:sticky\}/,
  'premium.css preserva topo e menu fixos');
assert.match(themes, /--ml-topbar-height:55px;--ml-main-nav-height:55px/,
  'alturas das barras são explícitas');
assert.match(themes, /html\[data-theme\] \.topbar\{\s*position:sticky;top:0;z-index:30/,
  'topbar fica fixa no topo');
assert.match(themes, /html\[data-theme\] \.main-nav\{\s*position:sticky;top:var\(--ml-topbar-height\);z-index:29/,
  'menu fixa logo abaixo da topbar, sem deslocamento sobre o conteúdo');
assert.match(themes, /scroll-padding-top:calc\(var\(--ml-topbar-height\) \+ var\(--ml-main-nav-height\) \+ 12px\)/,
  'rolagem reserva espaço para as duas barras');
assert.match(themes, /scroll-margin-top:calc\(var\(--ml-topbar-height\) \+ var\(--ml-main-nav-height\) \+ 12px\)/,
  'cards e títulos param abaixo das barras fixas');
assert.match(themes, /@media\(max-width:480px\)\{[\s\S]*?--ml-main-nav-height:78px/,
  'mobile reserva a altura real do menu em duas linhas');
assert.ok(!themes.includes('top:53px'), 'offset antigo e impreciso foi removido');
assert.ok(platform.includes('shared/themes.css?v=20261225220000'), 'themes.css versionado');
assert.ok(platform.includes('shared/premium.css?v=20261225220000'), 'premium.css versionado');

console.log('sticky-layout.test.js OK');
