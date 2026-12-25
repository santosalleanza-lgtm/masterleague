'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const app = fs.readFileSync('plataforma/app.js', 'utf8');
const css = fs.readFileSync('plataforma/styles.css', 'utf8');
const premium = fs.readFileSync('shared/premium.css', 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync('shared/tournament.js', 'utf8'), sandbox);
vm.runInNewContext(fs.readFileSync('shared/seed.js', 'utf8'), sandbox);
const state = sandbox.window.PCSeed();
const auth = require('../shared/auth.js');

// Código do elenco: 6 caracteres, único, antigo aceito na transição.
assert(state.teams.length > 0);
state.teams.forEach(t => assert.match(t.accessCode, /^[A-Z0-9]{6}$/, t.name));
assert.strictEqual(new Set(state.teams.map(t => t.accessCode)).size, state.teams.length);
const caracas = state.teams.find(t => t.name === 'Caracas' && t.competitionId === 'comp-liga-prime-demo');
assert.strictEqual(caracas.accessCode, 'MLDE01');
assert(caracas.legacyAccessCodes.includes('EQUIPE-DEMO-01'));
assert(app.includes('for (var i = 0; i < 6; i++)'), 'gerador novo tem 6 caracteres');
assert(app.includes('legacyAccessCodes'), 'migração guarda código antigo');
assert(app.includes('teamCodeMatches'), 'login aceita novo e antigo');
assert(app.includes("'••••••'"), 'código oculto por padrão');
assert(app.includes('team-toggle-code') && app.includes('👁️ Mostrar'), 'olho mostra o código');
assert(app.includes('Link direto oculto junto com o código'), 'link não vaza o código');
assert(!app.includes("'Equipe criada ✅ Código do elenco: '"), 'toast de criação não expõe código');
assert(!app.includes("'Novo código gerado: '"), 'toast de regeneração não expõe código');

(async () => {
  const r = await auth.registerTrainerLocal(state, {
    name: 'Treinador Transição', email: 'transicao@exemplo.com',
    password: 'senha-teste-123', teamCode: 'equipe-demo-01'
  });
  assert.strictEqual(r.team.id, caracas.id, 'código antigo entra na transição');

  // Tema padrão game + contraste + bolas ao fundo + 3D nos menus.
  assert(premium.includes('ml-balls-drift'), 'bolas de futebol se movendo ao fundo');
  assert(premium.includes('body::before'), 'camada de fundo');
  assert(premium.includes('.btn,.nav-btn,.tab-btn,.chip,.menu-item'), 'padrão único de menus/botões');
  assert(premium.includes('linear-gradient(180deg,#173a75'), 'botão game azul-marinho');
  assert(premium.includes('.app h1,.app h2,.app h3,.app h4{color:var(--text'), 'títulos com contraste do tema');
  assert(premium.includes('ml-screen-in'), 'transição 3D ao trocar de tela/menu');
  assert(premium.includes('prefers-reduced-motion:reduce'), 'respeita movimento reduzido');

  // Escalação: quadra de futsal + elenco inteiro, reserva registra lance.
  const ligaPlayers = state.players.filter(p => p.competitionId === 'comp-liga-prime-demo');
  assert(ligaPlayers.some(p => p.lineup === 'titular'));
  assert(ligaPlayers.some(p => p.lineup === 'reserva'), 'seed tem reservas');
  assert(app.includes('futsal-court') && app.includes('court-goal'), 'quadra de futsal');
  assert(app.includes('Banco de reservas') && app.includes('bench-player game-player'));
  assert(app.includes('Reservas — também registram lance'), 'reserva visível no lançamento');
  assert(app.includes("section('▶ Titulares'") && app.includes("section('🪑 Reservas"));
  assert(css.includes('.player-quick,.bench-player{min-height:38px'), 'botões de atleta menores');
  console.log('code-theme-lineup.test.js OK');
})().catch(e => { console.error(e); process.exit(1); });
