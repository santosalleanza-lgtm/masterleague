/*
 * tests/auth.test.js — fluxo de identificação da MasterLeague (Node).
 * Roda com: npm test
 * Cobre: criar conta com código de ativação (Robert/Liga Prime), entrar,
 * senha errada, código errado, e-mail duplicado, cliente travado pela
 * Gestão, código de equipe do seed e competições públicas do visitante.
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PCAuth = require('../shared/auth.js');

// Carrega o seed como no navegador (window.PCSeed).
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'shared', 'seed.js'), 'utf8'),
  sandbox
);
const seed = () => JSON.parse(JSON.stringify(sandbox.window.PCSeed()));

(async function main() {
  // --- Criar conta: código atual do Robert vincula a Liga Prime ---
  const state = seed();
  const robert = state.clients[0];
  assert.strictEqual(robert.name, 'Liga Prime');
  assert.strictEqual(robert.active, true);

  const created = await PCAuth.registerLocal(state, {
    name: 'Robert Almeida',
    email: 'Robert@Exemplo.com',
    password: 'senha-teste-123',
    activationCode: robert.accessCode.toLowerCase() // caixa não importa
  });
  assert.strictEqual(created.client.id, robert.id, 'conta vinculada à Liga Prime');
  assert.strictEqual(created.account.email, 'robert@exemplo.com');
  assert.strictEqual(created.account.provider, 'local');
  assert.ok(created.account.passwordHash.startsWith('sha256$'), 'hash SHA-256 com salt');
  assert.ok(!JSON.stringify(state.accounts).includes('senha-teste-123'),
    'senha nunca em texto puro');

  // --- Entrar com e-mail + senha ---
  const logged = await PCAuth.loginLocal(state, {
    email: 'robert@exemplo.com', password: 'senha-teste-123'
  });
  assert.strictEqual(logged.client.name, 'Liga Prime');

  // --- Senha errada não entra ---
  await assert.rejects(
    PCAuth.loginLocal(state, { email: 'robert@exemplo.com', password: 'errada-123' }),
    /Senha incorreta/
  );

  // --- E-mail duplicado / código já ativado por outro e-mail ---
  await assert.rejects(
    PCAuth.registerLocal(state, {
      name: 'Outro', email: 'robert@exemplo.com',
      password: 'outra-senha-1', activationCode: robert.accessCode
    }),
    /já tem conta/
  );
  await assert.rejects(
    PCAuth.registerLocal(state, {
      name: 'Outro', email: 'outro@exemplo.com',
      password: 'outra-senha-1', activationCode: robert.accessCode
    }),
    /já foi ativado/
  );

  // --- Código de ativação errado / senha curta / e-mail inválido ---
  const fresh = seed();
  await assert.rejects(
    PCAuth.registerLocal(fresh, {
      name: 'X', email: 'x@exemplo.com', password: 'senha-ok-1',
      activationCode: 'ORG-XXXX-XXXX-XXXX'
    }),
    /Código de ativação não encontrado/
  );
  await assert.rejects(
    PCAuth.registerLocal(fresh, {
      name: 'X', email: 'x@exemplo.com', password: '123',
      activationCode: fresh.clients[0].accessCode
    }),
    /pelo menos 6/
  );
  await assert.rejects(
    PCAuth.registerLocal(fresh, {
      name: 'X', email: 'sem-arroba', password: 'senha-ok-1',
      activationCode: fresh.clients[0].accessCode
    }),
    /e-mail válido/
  );
  assert.strictEqual(fresh.accounts.length, 0, 'nada criado nas tentativas inválidas');

  // --- Gestão trava: não cria conta nem entra; libera: volta a entrar ---
  const locked = seed();
  locked.clients[0].active = false;
  await assert.rejects(
    PCAuth.registerLocal(locked, {
      name: 'Robert Almeida', email: 'robert@exemplo.com',
      password: 'senha-teste-123', activationCode: locked.clients[0].accessCode
    }),
    /Acesso travado/
  );
  state.clients[0].active = false; // travou depois da conta criada
  await assert.rejects(
    PCAuth.loginLocal(state, { email: 'robert@exemplo.com', password: 'senha-teste-123' }),
    /Acesso travado/
  );
  state.clients[0].active = true; // Gestão liberou
  const relogged = await PCAuth.loginLocal(state, {
    email: 'robert@exemplo.com', password: 'senha-teste-123'
  });
  assert.strictEqual(relogged.client.id, robert.id);

  // --- Equipe: código do elenco do seed resolve para a equipe ---
  const team = state.teams.find(
    (t) => PCAuth.normCode(t.accessCode) === 'EQUIPE-DEMO-01'
  );
  assert.ok(team, 'equipe do seed tem accessCode');
  assert.strictEqual(team.competitionId, 'comp-liga-prime-demo');

  // --- Visitante: competições públicas visíveis sem conta ---
  const publicComps = state.competitions.filter((c) => c.public !== false);
  assert.ok(publicComps.some((c) => c.name === 'Liga Prime'));

  // --- Treinador: conta vinculada pelo código do elenco ---
  const trainer = await PCAuth.registerTrainerLocal(state, {
    name: 'Treinador Caracas', email: 'treinador@exemplo.com',
    password: 'senha-treinador-1', teamCode: team.accessCode.toLowerCase()
  });
  assert.strictEqual(trainer.account.role, 'treinador');
  assert.strictEqual(trainer.team.id, team.id);
  assert.ok(trainer.account.passwordHash.startsWith('sha256$'));
  assert.ok(!JSON.stringify(state.accounts).includes('senha-treinador-1'));
  const trainerLogged = await PCAuth.loginTrainerLocal(state, {
    email: 'treinador@exemplo.com', password: 'senha-treinador-1'
  });
  assert.strictEqual(trainerLogged.team.id, team.id);
  // Conta de treinador não entra como organizador e vice-versa.
  await assert.rejects(
    PCAuth.loginLocal(state, { email: 'treinador@exemplo.com', password: 'senha-treinador-1' }),
    /conta de treinador/
  );
  await assert.rejects(
    PCAuth.loginTrainerLocal(state, { email: 'robert@exemplo.com', password: 'senha-teste-123' }),
    /conta de organizador/
  );
  await assert.rejects(
    PCAuth.registerTrainerLocal(state, {
      name: 'X', email: 'x2@exemplo.com', password: 'senha-ok-1', teamCode: 'XXXX-XXXX-XXXX'
    }),
    /Código do elenco não encontrado/
  );
  // Cliente travado também trava o treinador.
  state.clients[0].active = false;
  await assert.rejects(
    PCAuth.loginTrainerLocal(state, { email: 'treinador@exemplo.com', password: 'senha-treinador-1' }),
    /Acesso travado/
  );
  state.clients[0].active = true;

  console.log('auth.test.js: todos os fluxos OK (organizador, treinador, equipe, visitante, trava/libera)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
