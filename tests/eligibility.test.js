const assert = require('assert');
const fs = require('fs');
const E = require('../shared/eligibility.js');

// Exemplo do Aimoré: nasceu 2015, SUB9, competição 2026/27 => alerta.
assert(E.ageIssue({ birth: '2015-06-01', category: 'SUB9' }, { seasonYear: 2026 }));
assert(E.ageIssue({ birth: '2015-06-01', category: 'SUB9' }, { startDate: '2027-03-06' }));
assert.strictEqual(E.ageIssue({ birth: '2015-06-01', category: 'SUB9' }, { seasonYear: 2026 }).ageInYear, 11);
// Dentro da idade e formatos de categoria.
assert.strictEqual(E.ageIssue({ birth: '2018-01-01', category: 'Sub-9' }, { seasonYear: 2027 }), null);
assert.strictEqual(E.categoryLimit('SUB 15'), 15);
assert.strictEqual(E.competitionYear({ startDate: '2027-03-06' }), 2027);
assert.strictEqual(E.competitionYear({ seasonYear: 2028, startDate: '2027-03-06' }), 2028);
// Exceção do organizador destrava; sem exceção bloqueia carteirinha.
assert(E.ageBlocked({ birth: '2015-01-01', category: 'SUB9' }, { seasonYear: 2027 }));
assert(!E.ageBlocked({ birth: '2015-01-01', category: 'SUB9', ageExceptionApproved: true }, { seasonYear: 2027 }));
// Ativo/inativo.
assert(E.teamActive({}));
assert(!E.teamActive({ activeInCompetition: false }));
assert(!E.teamActive({ status: 'desistente' }));

const app = fs.readFileSync('plataforma/app.js', 'utf8');
for (const needle of ['Gerenciamento por categoria', 'org-team-category', 'Enviar código no WhatsApp',
  'Compartilhar código', 'team-toggle-active', 'Ativa na competição', 'Inativa na competição',
  'age-exception-approve', 'Carteirinha bloqueada por idade', 'ALERTA DE IDADE',
  'compTeams(compId, category).filter(teamActive)', 'compTeams(comp3.id, category).filter(teamActive)',
  'Ano da competição (regra de idade)']) assert(app.includes(needle), needle);
const css = fs.readFileSync('plataforma/styles.css', 'utf8');
assert(css.includes('.category-menu') && css.includes('.age-alert') && css.includes('.age-blocked'));
assert(fs.readFileSync('plataforma/index.html', 'utf8').includes('shared/eligibility.js'));
console.log('eligibility.test.js OK');
