const assert = require('assert');
const fs = require('fs');
const R = require('../shared/roster.js');

const players = Array.from({ length: 15 }, (_, i) => ({ id: 'p' + i, teamId: 't1' }));
assert.strictEqual(R.DEFAULT_LIMIT, 15);
assert.strictEqual(R.limit({}), 15);
assert.strictEqual(R.limit({ maxPlayersPerTeam: 20 }), 20);
assert.strictEqual(R.limit({ maxPlayersPerTeam: 0 }), 15);
assert.deepStrictEqual(R.status({}, players, 't1'), {
  count: 15, limit: 15, remaining: 0, excess: 0, full: true, over: false, near: false
});
assert.strictEqual(R.canAdd({}, players, 't1', null), false, 'novo atleta bloqueado em 15/15');
assert.strictEqual(R.canAdd({}, players, 't1', players[0]), true, 'editar inscrito continua permitido');
assert.strictEqual(R.canAdd({}, players, 't1', { id: 'x', teamId: 'outra' }), false, 'transferência para equipe cheia bloqueada');
assert.strictEqual(R.canAdd({ maxPlayersPerTeam: 16 }, players, 't1', null), true, 'organizador pode aumentar');
assert.strictEqual(R.status({}, players.slice(0, 13), 't1').near, true);
assert.strictEqual(R.status({ maxPlayersPerTeam: 10 }, players, 't1').excess, 5);
assert(R.blockedMessage({}, players, { id: 't1', name: 'Caracas' }).includes('15/15'));

const app = fs.readFileSync('plataforma/app.js', 'utf8');
for (const needle of [
  'Limite de atletas por equipe', 'maxPlayersPerTeam', 'rosterCounterHTML',
  'rosterLimitAlertHTML', 'MLRoster.canAdd', 'Limite de atletas atingido',
  'Fechar o elenco</strong> significa que a equipe não consegue adicionar nem editar atletas até o organizador reabrir',
  'A equipe não poderá adicionar nem editar atletas até o organizador reabrir',
  'Meu elenco (\' + players.length + \'/\' + rosterLimit(comp)'
]) assert(app.includes(needle), needle);
assert(fs.readFileSync('plataforma/index.html', 'utf8').includes('shared/roster.js'));
assert(fs.readFileSync('shared/seed.js', 'utf8').includes('maxPlayersPerTeam: 15'));
console.log('roster-limit.test.js OK');
