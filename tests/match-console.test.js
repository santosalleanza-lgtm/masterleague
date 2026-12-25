'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const tournamentSrc = fs.readFileSync('shared/tournament.js', 'utf8');
const seedSrc = fs.readFileSync('shared/seed.js', 'utf8');
const appSrc = fs.readFileSync('plataforma/app.js', 'utf8');
const css = fs.readFileSync('plataforma/styles.css', 'utf8');

const sandbox = { window: {} };
vm.runInNewContext(tournamentSrc, sandbox);
vm.runInNewContext(seedSrc, sandbox);
const state = sandbox.window.PCSeed();

// Taça João Weren: equipes SUB9/SUB11 na Quadra Mayer, escudo generalizado.
const taca = state.competitions.find(c => c.id === 'comp-taca-joao-weren');
assert(taca && /Quadra Mayer/.test(taca.venue));
const tacaTeams = state.teams.filter(t => t.competitionId === taca.id);
assert.strictEqual(tacaTeams.filter(t => t.category === 'SUB9').length, 12); // simulação 4 grupos de 3
assert.strictEqual(tacaTeams.filter(t => t.category === 'SUB11').length, 12);
assert(tacaTeams.some(t => t.name === 'Alleanza' && t.category === 'SUB9'));
assert(tacaTeams.every(t => t.logoMode === 'gerado' && t.schoolId));
assert(state.schools.filter(s => s.clientId === 'admin').length >= 7);

// Bug "Equipe removida": seed usa homeId/awayId e todo jogo referencia equipe real.
const teamIds = new Set(state.teams.map(t => t.id));
assert(state.matches.length > 0);
state.matches.forEach(m => {
  assert(teamIds.has(m.homeId) || (m.phase === 'mata-mata' && m.homeSlot), 'mandante existe ou placeholder: ' + m.id);
  assert(teamIds.has(m.awayId) || (m.phase === 'mata-mata' && m.awaySlot), 'visitante existe ou placeholder: ' + m.id);
  assert(!('homeTeamId' in m) && !('awayTeamId' in m));
  assert.strictEqual(m.durationMin, 40);
});
assert(!appSrc.includes("'Equipe removida'"), 'tela nunca exibe Equipe removida');
assert(appSrc.includes('m.homeId = m.homeTeamId'), 'migração de estado antigo');
assert(appSrc.includes('homeOk && awayOk'), 'jogo órfão descartado, placeholder do mata-mata mantido');

// Logo generalizada nos cadastros de escola/equipe.
assert(appSrc.includes('Escudo generalizado (gerado pelo nome)'));
assert(appSrc.includes("team.logoMode === 'gerado'"));

// Layout do jogo + lançamento em um clique + craque.
['match-top', 'match-versus', 'quick-menu', 'lineups-side', 'quick-event', 'quick-type',
 'Craque do jogo', 'data-clock', 'Duração'].forEach(token => {
  assert(appSrc.includes(token), 'app contém ' + token);
});
['gol', 'amarelo', 'vermelho', 'falta', 'craque'].forEach(type => {
  assert(appSrc.includes("'" + type + "'"), 'lançamento ' + type);
});
assert(css.includes('.lineups-side{display:grid;grid-template-columns:1fr 1fr'));
assert(css.includes('.match-versus{display:grid;grid-template-columns:1fr auto 1fr'));

console.log('match-console.test.js OK');
