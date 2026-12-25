/* Liga Extremo Sul SUB17: seed, migração antiga e códigos ocultos. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const sandbox = { window: {}, console };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'shared/tournament.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'shared/seed.js'), 'utf8'), sandbox);

const expectedTeams = [
  'B.S.F.C.',
  'Sport Club Black Show',
  'Escolinha Barcelona Para Todos',
  'Cia da Criança',
  'Escolinha Craque Rock Gol',
  'Defensor Futsal',
  'Escola de Futebol Gol de Craque',
  'Lokomotiv Viamão',
  'PJ Football Club',
  'Santa Fé',
  'São Vicente Gravataí'
];
const clone = value => JSON.parse(JSON.stringify(value));
const state = sandbox.PCSeed();
const client = state.clients.find(c => c.id === 'cliente-liga-extremo-sul');
const comp = state.competitions.find(c => c.id === 'comp-liga-extremo-sul-sub17-2026');
assert(client, 'cliente Liga Extremo Sul cadastrado');
assert.strictEqual(client.name, 'Liga Extremo Sul');
assert.strictEqual(client.responsible, 'Marco Antonio Silva Anacleto');
assert.strictEqual(client.contact, '@ligaextremosul');
assert.strictEqual(client.active, true, 'cliente liberado para equipes/treinadores');
assert.strictEqual(client.accessCode, '', 'sem código de ativação inventado');
assert.strictEqual(client.salePaid, false, 'sem venda inventada');
assert(comp, 'competição Liga Extremo Sul cadastrada');
assert.strictEqual(comp.clientId, client.id);
assert.strictEqual(comp.name, 'Liga Extremo Sul — Futsal Metropolitano 2026');
assert.strictEqual(comp.organizerName, 'Marco Antonio Silva Anacleto');
assert.strictEqual(comp.organizerContact, '@ligaextremosul');
assert.deepStrictEqual([...comp.categories], ['SUB17']);
assert.strictEqual(comp.seasonYear, 2026);
assert.strictEqual(comp.slots, 11, 'vagas refletem só as 11 nomeadas');
assert.strictEqual(comp.maxPlayersPerTeam, 15);
assert.strictEqual(comp.public, true);

const teams = state.teams.filter(t => t.competitionId === comp.id);
assert.deepStrictEqual([...teams.map(t => t.name)], expectedTeams, 'somente as 11 equipes nomeadas, na ordem');
assert.strictEqual(new Set(teams.map(t => t.id)).size, 11, 'ids únicos');
assert.strictEqual(new Set(state.teams.map(t => t.accessCode)).size, state.teams.length,
  'códigos de elenco únicos em toda a plataforma');
teams.forEach((team, index) => {
  assert.strictEqual(team.clientId, client.id, team.name + ': cliente');
  assert.strictEqual(team.category, 'SUB17', team.name + ': categoria');
  assert.strictEqual(team.logoMode, 'gerado', team.name + ': escudo generalizado');
  assert.strictEqual(team.logoUrl, '', team.name + ': sem logo inventada');
  assert.strictEqual(team.activeInCompetition, true, team.name + ': ativa');
  assert.strictEqual(team.rosterOpen, true, team.name + ': elenco aberto');
  assert.strictEqual(team.public, true, team.name + ': pública');
  assert.match(team.accessCode, /^[A-Z0-9]{6}$/, team.name + ': código de 6 caracteres');
  assert.strictEqual(team.accessCode, 'MLES' + String(index + 1).padStart(2, '0'));
  const school = state.schools.find(s => s.id === team.schoolId);
  assert(school, team.name + ': escola vinculada');
  assert.strictEqual(school.clientId, client.id);
  assert.strictEqual(school.name, team.name);
  assert.strictEqual(school.logoMode, 'gerado', team.name + ': escola com escudo generalizado');
  assert.strictEqual(school.logoUrl, '');
});
assert.strictEqual(state.players.filter(p => p.competitionId === comp.id).length, 0,
  'nenhum atleta inventado');
assert.strictEqual(state.matches.filter(m => m.competitionId === comp.id).length, 0,
  'nenhum jogo inventado');

/* Estado antigo sem o cadastro: migra uma vez e é idempotente. */
const oldState = clone(state);
oldState.clients = oldState.clients.filter(c => c.id !== client.id);
oldState.competitions = oldState.competitions.filter(c => c.id !== comp.id);
oldState.teams = oldState.teams.filter(t => t.competitionId !== comp.id);
oldState.schools = oldState.schools.filter(s => s.clientId !== client.id);
sandbox.PCLigaExtremoSul.ensure(oldState);
sandbox.PCLigaExtremoSul.ensure(oldState);
assert.strictEqual(oldState.clients.filter(c => c.id === client.id).length, 1, 'migração não duplica cliente');
assert.strictEqual(oldState.competitions.filter(c => c.id === comp.id).length, 1, 'migração não duplica competição');
assert.deepStrictEqual(
  [...oldState.teams.filter(t => t.competitionId === comp.id).map(t => t.name)],
  expectedTeams,
  'migração cadastra as 11 equipes'
);
assert.strictEqual(oldState.schools.filter(s => s.clientId === client.id).length, 11,
  'migração cadastra 11 escolas');

/* Edições existentes e colisão de código são preservadas/resolvidas. */
const edited = clone(state);
const editedComp = edited.competitions.find(c => c.id === comp.id);
editedComp.venue = 'Local editado pelo organizador';
editedComp.format = 'Formato editado';
const editedTeam = edited.teams.find(t => t.competitionId === comp.id && t.name === 'Santa Fé');
editedTeam.accessCode = 'ABC123';
editedTeam.logoMode = 'enviado';
editedTeam.logoUrl = 'https://exemplo.invalid/santa-fe.png';
editedTeam.activeInCompetition = false;
editedTeam.rosterOpen = false;
edited.teams.push({
  id: 'equipe-colisao-codigo', clientId: 'outro-cliente', competitionId: 'outra-competicao',
  schoolId: '', name: 'Equipe Colisão', category: 'SUB17', accessCode: 'MLES01',
  legacyAccessCodes: [], logoUrl: '', logoMode: 'gerado', activeInCompetition: true, public: true
});
const firstTeam = edited.teams.find(t => t.competitionId === comp.id && t.name === 'B.S.F.C.');
firstTeam.accessCode = 'CODIGO-LONGO-ANTIGO';
sandbox.PCLigaExtremoSul.ensure(edited);
const editedTeams = edited.teams.filter(t => t.competitionId === comp.id);
assert.strictEqual(editedTeams.length, 11, 'migração parcial não duplica equipes');
assert.strictEqual(editedComp.venue, 'Local editado pelo organizador');
assert.strictEqual(editedComp.format, 'Formato editado');
assert.strictEqual(editedTeam.accessCode, 'ABC123', 'código editado preservado');
assert.strictEqual(editedTeam.logoMode, 'enviado', 'logo enviada preservada');
assert.strictEqual(editedTeam.activeInCompetition, false, 'inatividade preservada');
assert.strictEqual(editedTeam.rosterOpen, false, 'elenco fechado preservado');
assert.match(firstTeam.accessCode, /^[A-Z0-9]{6}$/, 'código longo vira curto');
assert.notStrictEqual(firstTeam.accessCode, 'MLES01', 'colisão com outra equipe é evitada');
assert(firstTeam.legacyAccessCodes.includes('CODIGO-LONGO-ANTIGO'), 'código antigo aceito na transição');
assert.strictEqual(new Set(edited.teams.map(t => t.accessCode)).size, edited.teams.length,
  'todos os códigos seguem únicos após migração');

/* Exclusão posterior da competição é respeitada pelo marcador. */
const deleted = clone(state);
deleted.competitions = deleted.competitions.filter(c => c.id !== comp.id);
deleted.teams = deleted.teams.filter(t => t.competitionId !== comp.id);
sandbox.PCLigaExtremoSul.ensure(deleted);
assert(!deleted.competitions.some(c => c.id === comp.id), 'competição excluída não ressuscita');
assert.strictEqual(deleted.teams.filter(t => t.competitionId === comp.id).length, 0);

/* Interface: migração ligada, organizador visível e código oculto. */
const app = fs.readFileSync(path.join(root, 'plataforma/app.js'), 'utf8');
const gestao = fs.readFileSync(path.join(root, 'gestao/app.js'), 'utf8');
const platformIndex = fs.readFileSync(path.join(root, 'plataforma/index.html'), 'utf8');
assert(app.includes('window.PCLigaExtremoSul.ensure(base)'), 'plataforma migra estado antigo');
assert(gestao.includes('window.PCLigaExtremoSul.ensure(state)'), 'gestão migra estado antigo');
assert(app.includes('comp.organizerName') && app.includes('comp.organizerContact'),
  'organizador aparece no cabeçalho público');
assert(app.includes("'••••••'") && app.includes('team-toggle-code'),
  'código de elenco continua oculto até tocar no olho');
assert(platformIndex.includes('shared/seed.js?v=20261225220000'), 'seed versionado');

console.log('liga-extremo-sul.test.js: SUB17, 11 equipes, migração e códigos OK');
