/*
 * shared/auth.js — Identificação do organizador na MasterLeague.
 *
 * Expõe window.PCAuth (navegador) e module.exports (Node, para testes):
 *   normEmail(v), normCode(v), validEmail(v)
 *   hashPassword(senha, salt?) -> Promise<'sha256$salt$hex'>
 *   verifyPassword(senha, hash) -> Promise<boolean>
 *   findClientByActivation(clients, codigo) -> client|null
 *   registerLocal(state, {name,email,password,activationCode}) -> Promise<{account,client}>
 *   loginLocal(state, {email,password}) -> Promise<{account,client}>
 *   registerTrainerLocal(state, {name,email,password,teamCode}) -> Promise<{account,team}>
 *   loginTrainerLocal(state, {email,password}) -> Promise<{account,team}>
 *   clientForAccount(state, account) -> client|null
 *
 * Senha NUNCA é guardada em texto puro: só hash SHA-256 com salt aleatório
 * por conta. Isto é o fallback local/demo (GitHub Pages). Em produção, quem
 * autentica é o Firebase Auth (e-mail/senha) e quem protege os dados são
 * firestore.rules — o hash local não substitui isso.
 *
 * Conta: { id, role: 'organizador'|'treinador', clientId (organizador),
 *          teamId/competitionId (treinador), name, email,
 *          provider: 'local'|'firebase', passwordHash? (só local),
 *          authUid? (só firebase), createdAt }
 * Treinador cria conta com o código do elenco da equipe dele; vários
 * treinadores podem ter conta na mesma equipe (e-mail único no app).
 * O código de ativação é o accessCode do cliente gerado na Gestão e
 * entregue após a venda; criar a conta vincula e-mail <-> cliente.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.PCAuth = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function normEmail(v) { return String(v || '').trim().toLowerCase(); }
  function normCode(v) { return String(v || '').trim().toUpperCase().replace(/\s+/g, ''); }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normEmail(v)); }

  function randomHex(bytes) {
    var arr = new Uint8Array(bytes);
    var c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
    if (c) c.getRandomValues(arr);
    else for (var i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(arr, function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }

  function sha256Hex(text) {
    // Navegador / Node >= 19: WebCrypto.
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
      var data = new TextEncoder().encode(text);
      return crypto.subtle.digest('SHA-256', data).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return ('0' + b.toString(16)).slice(-2);
        }).join('');
      });
    }
    // Node antigo: módulo crypto (só existe fora do navegador).
    try {
      var nodeCrypto = eval('require')('crypto'); // eslint-disable-line no-eval
      return Promise.resolve(nodeCrypto.createHash('sha256').update(text).digest('hex'));
    } catch (e) {
      return Promise.reject(new Error('SHA-256 indisponível neste navegador.'));
    }
  }

  function hashPassword(password, salt) {
    var s = salt || randomHex(16);
    return sha256Hex(s + '::' + String(password || '')).then(function (hex) {
      return 'sha256$' + s + '$' + hex;
    });
  }

  function verifyPassword(password, stored) {
    var parts = String(stored || '').split('$');
    if (parts.length !== 3 || parts[0] !== 'sha256') return Promise.resolve(false);
    return hashPassword(password, parts[1]).then(function (h) { return h === stored; });
  }

  function accountsOf(state) {
    if (!state.accounts) state.accounts = [];
    return state.accounts;
  }
  function findClientByActivation(clients, code) {
    var c = normCode(code);
    if (!c) return null;
    return (clients || []).filter(function (x) { return normCode(x.accessCode) === c; })[0] || null;
  }
  function findAccountByEmail(state, email) {
    var e = normEmail(email);
    return accountsOf(state).filter(function (a) { return normEmail(a.email) === e; })[0] || null;
  }
  function clientForAccount(state, account) {
    if (!account) return null;
    return (state.clients || []).filter(function (c) { return c.id === account.clientId; })[0] || null;
  }
  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + randomHex(6);
  }
  function fail(msg) { var e = new Error(msg); e.isAuthError = true; return e; }

  // Valida os dados do cadastro e devolve o cliente do código de ativação.
  // Usado antes de criar usuário no Firebase Auth e no fallback local.
  function validateRegistration(state, input) {
    var name = String((input && input.name) || '').trim();
    var email = normEmail(input && input.email);
    var password = String((input && input.password) || '');
    if (!name) throw fail('Informe seu nome.');
    if (!validEmail(email)) throw fail('Informe um e-mail válido.');
    if (password.length < 6) throw fail('A senha precisa ter pelo menos 6 caracteres.');
    var client = findClientByActivation(state.clients, input && input.activationCode);
    if (!client) throw fail('Código de ativação não encontrado. Confira o código entregue após a compra.');
    if (client.active === false) {
      throw fail('🔒 Acesso travado: a organização ' + client.name +
        ' está inativa. Fale com a MKT Prosp para liberar.');
    }
    if (findAccountByEmail(state, email)) {
      throw fail('Este e-mail já tem conta. Use “Entrar” com sua senha.');
    }
    var linked = accountsOf(state).filter(function (a) { return a.role !== 'treinador' && a.clientId === client.id; })[0];
    if (linked && normEmail(linked.email) !== email) {
      throw fail('Este código já foi ativado com outro e-mail. Entre com ele ou fale com a MKT Prosp.');
    }
    return { name: name, email: email, password: password, client: client };
  }

  function registerLocal(state, input) {
    var v;
    try { v = validateRegistration(state, input); }
    catch (e) { return Promise.reject(e); }
    return hashPassword(v.password).then(function (hash) {
      var account = {
        id: uid('conta'),
        role: 'organizador',
        clientId: v.client.id,
        name: v.name,
        email: v.email,
        provider: 'local',
        passwordHash: hash,
        authUid: '',
        createdAt: new Date().toISOString()
      };
      accountsOf(state).push(account);
      if (!v.client.responsible) v.client.responsible = v.name;
      return { account: account, client: v.client };
    });
  }

  function loginLocal(state, input) {
    var email = normEmail(input && input.email);
    var password = String((input && input.password) || '');
    if (!validEmail(email) || !password) {
      return Promise.reject(fail('Informe e-mail e senha.'));
    }
    var account = findAccountByEmail(state, email);
    if (account && account.role === 'treinador') {
      return Promise.reject(fail('Esta é uma conta de treinador. Volte e entre pelo perfil “Treinador”.'));
    }
    if (!account || account.provider !== 'local' || !account.passwordHash) {
      return Promise.reject(fail('Conta não encontrada neste aparelho. Se ainda não criou, use “Criar conta” com seu código de ativação.'));
    }
    return verifyPassword(password, account.passwordHash).then(function (ok) {
      if (!ok) throw fail('Senha incorreta. Confira e tente de novo.');
      var client = clientForAccount(state, account);
      if (!client) throw fail('Sua conta não está vinculada a uma organização. Fale com a MKT Prosp.');
      if (client.active === false) {
        throw fail('🔒 Acesso travado: a organização ' + client.name +
          ' está inativa. Fale com a MKT Prosp para liberar.');
      }
      return { account: account, client: client };
    });
  }

  /* ================= Treinador (conta da equipe) ================= */
  function findTeamByCode(state, code) {
    var c = normCode(code);
    if (!c) return null;
    return (state.teams || []).filter(function (t) {
      var codes = [t.accessCode || t.code].concat(t.legacyAccessCodes || []);
      return codes.some(function (x) { return normCode(x) === c; });
    })[0] || null;
  }
  function teamForAccount(state, account) {
    if (!account) return null;
    return (state.teams || []).filter(function (t) { return t.id === account.teamId; })[0] || null;
  }
  function assertTeamClientActive(state, team) {
    var client = (state.clients || []).filter(function (c) { return c.id === team.clientId; })[0];
    if (client && client.active === false) {
      throw fail('🔒 Acesso travado: a organização ' + client.name +
        ' está inativa. Fale com o organizador ou com a MKT Prosp.');
    }
    return client || null;
  }
  function registerTrainerLocal(state, input) {
    var name = String((input && input.name) || '').trim();
    var email = normEmail(input && input.email);
    var password = String((input && input.password) || '');
    var team;
    try {
      if (!name) throw fail('Informe seu nome.');
      if (!validEmail(email)) throw fail('Informe um e-mail válido.');
      if (password.length < 6) throw fail('A senha precisa ter pelo menos 6 caracteres.');
      team = findTeamByCode(state, input && input.teamCode);
      if (!team) throw fail('Código do elenco não encontrado. Confira o código com o organizador.');
      assertTeamClientActive(state, team);
      if (findAccountByEmail(state, email)) {
        throw fail('Este e-mail já tem conta. Use “Entrar” com sua senha.');
      }
    } catch (e) { return Promise.reject(e); }
    return hashPassword(password).then(function (hash) {
      var account = {
        id: uid('conta'),
        role: 'treinador',
        clientId: '',
        teamId: team.id,
        competitionId: team.competitionId || '',
        name: name,
        email: email,
        provider: 'local',
        passwordHash: hash,
        authUid: '',
        createdAt: new Date().toISOString()
      };
      accountsOf(state).push(account);
      return { account: account, team: team };
    });
  }
  function loginTrainerLocal(state, input) {
    var email = normEmail(input && input.email);
    var password = String((input && input.password) || '');
    if (!validEmail(email) || !password) {
      return Promise.reject(fail('Informe e-mail e senha.'));
    }
    var account = findAccountByEmail(state, email);
    if (account && account.role !== 'treinador') {
      return Promise.reject(fail('Esta é uma conta de organizador. Volte e entre pelo perfil “Organizador”.'));
    }
    if (!account || account.provider !== 'local' || !account.passwordHash) {
      return Promise.reject(fail('Conta de treinador não encontrada neste aparelho. Crie a conta com o código do elenco ou entre só com o código.'));
    }
    return verifyPassword(password, account.passwordHash).then(function (ok) {
      if (!ok) throw fail('Senha incorreta. Confira e tente de novo.');
      var team = teamForAccount(state, account);
      if (!team) throw fail('Sua conta não está vinculada a uma equipe. Fale com o organizador.');
      assertTeamClientActive(state, team);
      return { account: account, team: team };
    });
  }


  return {
    normEmail: normEmail,
    normCode: normCode,
    validEmail: validEmail,
    hashPassword: hashPassword,
    verifyPassword: verifyPassword,
    findClientByActivation: findClientByActivation,
    findAccountByEmail: findAccountByEmail,
    clientForAccount: clientForAccount,
    validateRegistration: validateRegistration,
    registerLocal: registerLocal,
    loginLocal: loginLocal,
    findTeamByCode: findTeamByCode,
    teamForAccount: teamForAccount,
    registerTrainerLocal: registerTrainerLocal,
    loginTrainerLocal: loginTrainerLocal
  };
});
