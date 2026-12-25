/* Grupos + mata-mata, Organograma, escudo clicável e escalação filtrada. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'shared/tournament.js'));
const app = fs.readFileSync(path.join(root, 'plataforma/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'plataforma/styles.css'), 'utf8');
const index = fs.readFileSync(path.join(root, 'plataforma/index.html'), 'utf8');

/* --- Gerador reutilizável: 12 equipes, 4 grupos, 2 classificados --- */
const teamIds = Array.from({ length: 12 }, (_, i) => 't' + (i + 1));
const built = T.build({ teamIds, groupCount: 4, qualifiersPerGroup: 2 });
assert.strictEqual(built.groups.length, 4, '4 grupos');
assert.ok(built.groups.every(g => g.teamIds.length === 3), '3 equipes por grupo');
const groupMatches = built.matches.filter(m => m.phase === 'grupos');
const knockout = built.matches.filter(m => m.phase === 'mata-mata');
assert.strictEqual(groupMatches.length, 12, 'jogos entre elas: 3 por grupo');
assert.strictEqual(knockout.length, 7, 'quartas(4) + semifinais(2) + final(1)');
const qf = knockout.filter(m => m.bracketKey.startsWith('QF'));
assert.deepStrictEqual(qf.map(m => m.homeSlot.label + ' x ' + m.awaySlot.label),
  ['1º A x 2º D', '1º B x 2º C', '1º C x 2º B', '1º D x 2º A'], 'quartas cruzadas com placeholder');
assert.deepStrictEqual(knockout.filter(m => m.bracketKey.startsWith('SF'))
  .map(m => m.homeSlot.label + ' x ' + m.awaySlot.label),
  ['Vencedor QF1 x Vencedor QF2', 'Vencedor QF3 x Vencedor QF4'], 'semifinais placeholder');
assert.strictEqual(knockout.find(m => m.bracketKey === 'F').homeSlot.label, 'Vencedor SF1', 'final placeholder');
assert.throws(() => T.build({ teamIds: teamIds.slice(0, 6), groupCount: 4, qualifiersPerGroup: 2 }),
  /insuficientes/, 'equipes insuficientes barradas');

/* --- Classificados automáticos: placeholder só vira equipe no fim do grupo --- */
let matches = built.matches.map(m => ({ ...m, category: 'SUB9', competitionId: 'c1', status: 'agendado', homeScore: null, awayScore: null }));
let resolved = T.resolveMatches(matches, []);
assert.ok(resolved.filter(m => m.phase === 'mata-mata').every(m => !m.homeId && !m.awayId),
  'antes dos grupos, mata-mata só placeholder');
// Mandante vence todos os jogos de grupo por 2x0.
matches = matches.map(m => m.phase === 'grupos' ? { ...m, status: 'encerrado', homeScore: 2, awayScore: 0 } : m);
resolved = T.resolveMatches(matches, []);
const qfResolved = resolved.filter(m => m.bracketKey.startsWith('QF'));
assert.ok(qfResolved.every(m => m.homeId && m.awayId), 'quartas preenchidas ao fim dos grupos');
const groupA = T.standings(T.groupTeamIds(matches, 'SUB9', 'A'),
  matches.filter(m => m.phase === 'grupos' && m.group === 'A'), []);
assert.strictEqual(qfResolved[0].homeId, groupA[0].teamId, '1º A entra na QF1');
// Vencedores avançam até a final; empate não avança.
matches = resolved.map(m => m.bracketKey.startsWith('QF')
  ? { ...m, status: 'encerrado', homeScore: 1, awayScore: 0 } : m);
resolved = T.resolveMatches(matches, []);
assert.ok(resolved.filter(m => m.bracketKey.startsWith('SF')).every(m => m.homeId && m.awayId),
  'semifinais preenchidas pelos vencedores das quartas');
matches = resolved.map(m => m.bracketKey.startsWith('SF')
  ? { ...m, status: 'encerrado', homeScore: 3, awayScore: 1 } : m);
resolved = T.resolveMatches(matches, []);
const final = resolved.find(m => m.bracketKey === 'F');
assert.ok(final.homeId && final.awayId && final.homeId !== final.awayId, 'finalistas definidos');
assert.strictEqual(T.winnerOf({ status: 'encerrado', homeId: 'a', awayId: 'b', homeScore: 1, awayScore: 1 }), '',
  'empate no mata-mata não inventa vencedor');

/* --- Seed: simulação Taça João Weren 4 grupos + mata-mata por categoria --- */
const sandbox = { window: {}, console };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'shared/tournament.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'shared/seed.js'), 'utf8'), sandbox);
const state = sandbox.PCSeed();
const taca = state.competitions.find(c => c.id === 'comp-taca-joao-weren');
assert.strictEqual(taca.format, 'Grupos + mata-mata', 'Taça em grupos + mata-mata');
assert.strictEqual(taca.groupCount, 4, 'Taça com 4 grupos');
['SUB9', 'SUB11'].forEach(cat => {
  const teams = state.teams.filter(t => t.competitionId === taca.id && t.category === cat);
  assert.strictEqual(teams.length, 12, cat + ': 12 equipes (4 grupos de 3)');
  assert.strictEqual(teams.filter(t => t.simulated).length, 8, cat + ': simulação marcada');
  const ms = state.matches.filter(m => m.competitionId === taca.id && m.category === cat);
  assert.strictEqual(ms.filter(m => m.phase === 'grupos').length, 12, cat + ': jogos de grupo');
  assert.strictEqual(ms.filter(m => m.phase === 'mata-mata').length, 7, cat + ': quartas/semi/final');
  assert.deepStrictEqual([...new Set(ms.filter(m => m.phase === 'grupos').map(m => m.group))].sort(),
    ['A', 'B', 'C', 'D'], cat + ': grupos A-D');
  assert.ok(ms.filter(m => m.phase === 'mata-mata').every(m => !m.homeId && m.homeSlot && m.awaySlot),
    cat + ': mata-mata nasce placeholder');
});

/* --- Tela: escudo clicável, escalação filtrada, Organograma --- */
assert.ok(app.includes('function crestButtonHTML'), 'escudo vira botão');
assert.ok(app.includes('Toque num escudo para ver a escalação'), 'hint do escudo clicável');
assert.ok(app.includes("ui.publicCategory = el.getAttribute('data-category')"),
  'clique no escudo filtra pela categoria da equipe');
assert.ok(app.includes('Escalação por equipe e categoria'), 'sem categoria, seletor (não mostra tudo)');
assert.ok(app.includes('pl.teamId===team.id&&(!pl.category||pl.category===team.category)'),
  'elenco filtrado por equipe + categoria');
assert.ok(app.includes("['organograma','🗂️','Organograma']"), 'aba Organograma do visitante');
assert.ok(app.includes("['organograma', '🗂️', 'Organograma']"), 'aba Organograma do organizador');
assert.ok(app.includes('function organogramHTML') && app.includes('Mata-mata — quem disputa contra quem'),
  'campo Organograma com chave');
assert.ok(app.includes('generate-groups-knockout') && app.includes('Gerar grupos + mata-mata'),
  'gerador reutilizável no organizador');
assert.ok(app.includes('Aguardando classificados'), 'placeholder não opera placar');
assert.ok(index.includes('shared/tournament.js?v=20261225082146'), 'tournament.js versionado na página');
assert.ok(css.includes('.bracket{') && css.includes('.crest-btn{') && css.includes('.lineup-picker{'),
  'CSS do organograma/escudo/escalação');
console.log('tournament.test.js: grupos+mata-mata, organograma e escalação filtrada OK');
