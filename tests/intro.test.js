/* Abertura MasterLeague: boas-vindas cinematográfica -> credenciais com abas (sem pergunta). */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('plataforma/app.js');
const css = read('plataforma/styles.css');
const pages = ['index.html', 'plataforma/index.html', 'gestao/index.html', 'vendas/index.html'].map(read);

assert.ok(app.includes('Bem-vindo à'), 'cartão de boas-vindas');
assert.ok(app.includes('ml-welcome-card'), 'cartão quadrado central');
assert.ok(app.includes('intro-skip'), 'pula com toque');
assert.ok(!app.includes('Quem é você?'), 'sem etapa de pergunta de perfil');
assert.ok(!app.includes('renderProfileChoice'), 'sem tela intermediária de perfil');
assert.ok(app.includes('Entrar na MasterLeague'), 'tela única de credenciais');
['Organizador', 'Treinador', 'Administrador'].forEach((t) =>
  assert.ok(app.includes(t), 'aba ' + t));
assert.ok(app.includes('profile-tabs') && app.includes('role="tablist"'),
  'abas de perfil na tela de credenciais');
assert.ok(app.includes('data-action="profile-tab"') && app.includes('aria-selected'),
  'aba troca o perfil sem sair das credenciais');
assert.ok(!app.includes("introStage = 'profile'"), 'nenhum estágio intermediário de perfil');
assert.ok(app.includes('auth-login'), 'credenciais organizador');
assert.ok(app.includes('trainer-login'), 'credenciais treinador (conta)');
assert.ok(app.includes('team-login'), 'treinador só com código');
assert.ok(app.includes('admin-login'), 'credenciais administrador');
assert.ok(app.includes('Só quero acompanhar como visitante'), 'visitante discreto');
assert.ok(app.includes('prefers-reduced-motion: reduce'), 'reduced-motion no JS');
assert.ok(app.includes('3400'), 'transição automática da abertura');
assert.ok(css.includes('@keyframes ml-cinematic'), 'transição cinematográfica 3D');
assert.ok(css.includes('aspect-ratio:1'), 'cartão quadrado');
assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'), 'reduced-motion no CSS');
assert.ok(css.includes('.profile-tabs') && css.includes('.profile-tab.active'), 'abas de perfil estilizadas');
assert.ok(!app.includes('ml-intro-seen'), 'sem trava de sessão: abertura toda vez sem login');
assert.ok(app.includes("introStage: 'welcome'"), 'abertura é o estágio inicial');
assert.ok(app.includes('orgClient() || currentTeam()'), 'só pula a abertura com login ativo');
pages.forEach((html, i) => {
  assert.ok(html.includes('http-equiv="Cache-Control"') && html.includes('no-store'),
    'meta no-cache na página ' + i);
  assert.ok(/\?v=\d{14}/.test(html), 'assets versionados (?v=timestamp) na página ' + i);
});
console.log('intro.test.js: abertura, abas, credenciais e anti-cache OK');
