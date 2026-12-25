/* MasterLeague MKT Prosp — app estático (sem preço no app).
   Contrato compartilhado (../shared/): window.PCSeed() e
   window.PCStore = { mode, load():Promise<state>, save(state):Promise, upload(path,file):Promise<url> }.
   Se shared/ ainda não existir, usa um fallback demo local para o app não quebrar. */
(function () {
  'use strict';

  /* ================= Fallbacks do contrato compartilhado ================= */
  var EMPTY = function () {
    return { clients: [], accounts: [], competitions: [], teams: [], schools: [], players: [], documents: [], matches: [], events: [], payments: [] };
  };
  if (typeof window.PCSeed !== 'function') {
    window.PCSeed = function () { return EMPTY(); };
  }
  if (!window.PCStore || typeof window.PCStore.load !== 'function') {
    window.PCStore = {
      mode: 'demo',
      load: function () {
        try {
          var raw = localStorage.getItem('pc-state-demo');
          if (raw) return Promise.resolve(JSON.parse(raw));
        } catch (e) { /* segue para o seed */ }
        return Promise.resolve(window.PCSeed());
      },
      save: function (state) {
        try { localStorage.setItem('pc-state-demo', JSON.stringify(state)); } catch (e) { /* sem espaço: ignora */ }
        return Promise.resolve();
      },
      upload: function (path, file) { return fileToDataURL(file); }
    };
  }

  /* ================= Utilidades ================= */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  function byId(list, id) { return (list || []).filter(function (x) { return x && x.id === id; })[0] || null; }
  function normCode(v) { return String(v || '').trim().toUpperCase().replace(/\s+/g, ''); }
  var TEAM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function teamCodeMatches(team, code) {
    var wanted = normCode(code);
    if (!team || !wanted) return false;
    return [team.accessCode || team.code].concat(team.legacyAccessCodes || [])
      .some(function (x) { return normCode(x) === wanted; });
  }
  function genTeamCode(state) {
    var code;
    do {
      code = '';
      for (var i = 0; i < 6; i++) code += TEAM_CODE_CHARS[Math.floor(Math.random() * TEAM_CODE_CHARS.length)];
    } while ((state.teams || []).some(function (t) { return teamCodeMatches(t, code); }));
    return code;
  }
  function migratedTeamCode(team, used) {
    var old = normCode(team.accessCode || team.code);
    var demo = old.match(/^EQUIPE-(DEMO|TACA)-(\d{2})$/);
    if (demo) return (demo[1] === 'DEMO' ? 'MLDE' : 'MLTA') + demo[2];
    var seedText = String(team.id || team.name || old);
    var hash = 2166136261;
    for (var i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (var attempt = 0; attempt < 100; attempt++) {
      var n = (hash + attempt * 2654435761) >>> 0;
      var code = '';
      for (var j = 0; j < 6; j++) {
        code += TEAM_CODE_CHARS[n % TEAM_CODE_CHARS.length];
        n = Math.floor(n / TEAM_CODE_CHARS.length) + attempt + j;
      }
      if (!used[code]) return code;
    }
    return genTeamCode({ teams: [] });
  }
  function fmtDate(v) {
    if (!v) return 'Data a definir';
    var dateOnly = String(v).length <= 10;
    var d = new Date(dateOnly ? v + 'T12:00:00' : v);
    if (isNaN(d)) return String(v);
    if (dateOnly) return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function fmtBirth(v) {
    if (!v) return '—';
    var p = String(v).slice(0, 10).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(v);
  }
  function birthMonthYear(v) {
    if (!v) return '—';
    var p = String(v).slice(0, 10).split('-');
    return p.length === 3 ? p[1] + '/' + p[0] : '—';
  }
  function validCPF(value) {
    var cpf = String(value || '').replace(/\D/g, '');
    if (cpf.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(cpf)) return false;
    function digit(len) {
      var sum = 0;
      for (var i = 0; i < len; i++) sum += parseInt(cpf[i], 10) * (len + 1 - i);
      var d = (sum * 10) % 11;
      return d === 10 ? 0 : d;
    }
    return digit(9) === parseInt(cpf[9], 10) && digit(10) === parseInt(cpf[10], 10);
  }
  /* Documento obrigatório; se tiver 11 dígitos, precisa ser CPF válido. */
  function documentError(value) {
    var doc = String(value || '').trim();
    if (!doc) return 'Informe o RG ou CPF do atleta.';
    var digits = doc.replace(/\D/g, '');
    if (digits.length === 11 && !validCPF(digits)) return 'O CPF informado não é válido. Confira os números.';
    return '';
  }
  function fileToDataURL(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  function uploadFile(path, file) {
    if (!file) return Promise.resolve('');
    if (window.PCStore && typeof window.PCStore.upload === 'function') {
      return Promise.resolve(window.PCStore.upload(path, file)).catch(function () { return fileToDataURL(file); });
    }
    return fileToDataURL(file);
  }
  /* Comprime a foto de capa antes de salvar (canvas -> JPEG ~1400px):
     no Firebase vai pro Storage; no demo vira data URL leve no estado. */
  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve) {
      if (!file || !/^image\//.test(file.type || '')) { resolve(file); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var scale = Math.min(1, (maxSide || 1400) / Math.max(img.naturalWidth, img.naturalHeight));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          if (canvas.toBlob) {
            canvas.toBlob(function (blob) { resolve(blob || file); }, 'image/jpeg', quality || 0.72);
          } else resolve(file);
        } catch (e) { URL.revokeObjectURL(url); resolve(file); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }
  /* Fundo fotográfico da competição: foto fraca atrás de véu escuro,
     texto sempre legível por cima. Só aceita data:image, http(s) ou
     caminho relativo simples (sem quebrar o style). */
  function coverStyle(comp) {
    var url = comp && String(comp.coverPhoto || '').trim();
    if (!url || !/^(data:image\/|https?:\/\/|[\w.\/-]+$)/.test(url)) return '';
    return ' style="background-image:linear-gradient(120deg,rgba(4,12,28,.88),rgba(4,12,28,.62) 55%,rgba(4,12,28,.78)),url(&quot;' +
      esc(url.replace(/["\\]/g, '')) + '&quot;)"';
  }
  function safeName(name) { return String(name || 'arquivo').replace(/[^\w.\-]+/g, '_'); }
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
  }

  /* ================= Estado e sessão ================= */
  var state = EMPTY();
  var ui = {
    view: 'inicio',             // inicio | publico (visitante) | organizador | equipe
    introStage: 'welcome', // welcome | credentials — abertura toda vez sem login (sem trava de sessão)
    profile: 'organizador',     // aba ativa: organizador | treinador | administrador
    accountEmail: sessionStorage.getItem('pc-account-email') || '',
    authProvider: sessionStorage.getItem('pc-auth-provider') || '',
    publicCompId: '',
    publicCategory: '',
    publicTab: 'tabela',        // tabela | jogos | artilharia | equipes | escalacao | organograma
    publicSearch: '', publicTeamId: '', publicRoute: false, teamSheetId: '',
    orgClientId: sessionStorage.getItem('pc-org-client') || '',
    orgTab: 'competicoes',      // competicoes | equipes | escolas | jogos | organograma | documentos | carteirinhas | atletas
    orgCompId: '',
    orgCategory: '', orgTeamCategory: '',
    editCompId: '', editTeamId: '', editSchoolId: '', editMatchId: '', editPlayerId: '',
    liveMatchId: '', quickType: 'gol',
    docFilterStatus: '', docFilterType: '', docFilterTeam: '', docSearch: '',
    teamCode: '',
    teamTab: 'elenco',          // elenco | escalacao | tabela | artilharia | outras
    teamEditPlayerId: '',
    lockedClientName: '',
    revealedTeamCodes: {}
  };

  function normalize(s) {
    var base = EMPTY();
    s = s || {};
    Object.keys(base).forEach(function (k) { base[k] = Array.isArray(s[k]) ? s[k] : []; });
    // Compat: seed/estados antigos guardavam o código da equipe em `code`.
    base.teams.forEach(function (t) { if (!t.accessCode && t.code) t.accessCode = t.code; if (t.activeInCompetition == null) t.activeInCompetition = t.status !== 'desistente'; });
    // Código do elenco curto: 6 caracteres. Códigos longos antigos migram
    // para o novo formato, mas continuam aceitos na transição (legacy).
    var usedTeamCodes = {};
    base.teams.forEach(function (t) {
      var current = normCode(t.accessCode);
      if (/^[A-Z0-9]{6}$/.test(current) && !usedTeamCodes[current]) usedTeamCodes[current] = true;
    });
    base.teams.forEach(function (t) {
      var current = normCode(t.accessCode);
      t.legacyAccessCodes = Array.isArray(t.legacyAccessCodes) ? t.legacyAccessCodes : [];
      if (!/^[A-Z0-9]{6}$/.test(current) || base.teams.some(function (x) {
        return x !== t && normCode(x.accessCode) === current && base.teams.indexOf(x) < base.teams.indexOf(t);
      })) {
        if (current && t.legacyAccessCodes.indexOf(current) < 0) t.legacyAccessCodes.push(current);
        t.accessCode = migratedTeamCode(t, usedTeamCodes);
        usedTeamCodes[t.accessCode] = true;
      } else t.accessCode = current;
      delete t.code;
    });
    base.players.forEach(function (pl) { if (!pl.birth && pl.birthDate) pl.birth = pl.birthDate; });
    // Demo antiga só tinha 5 titulares: completa com reservas fictícios
    // para a quadra e o lançamento mostrarem o elenco inteiro.
    base.teams.filter(function (t) { return t.competitionId === 'comp-liga-prime-demo'; }).forEach(function (team, ti) {
      var roster = base.players.filter(function (p) { return p.teamId === team.id; });
      roster.forEach(function (p) { if (!p.lineup) p.lineup = Number(p.number) <= 5 ? 'titular' : 'reserva'; });
      if (!roster.some(function (p) { return p.demo; })) return;
      ['Arthur', 'Bernardo', 'Caio'].forEach(function (name, ri) {
        var number = ri + 6;
        if (roster.some(function (p) { return Number(p.number) === number; })) return;
        base.players.push({
          id: 'atleta-demo-' + (ti + 1) + '-' + number, clientId: team.clientId,
          competitionId: team.competitionId, teamId: team.id,
          name: name + ' Reserva (demo)', birth: '', birthDate: '',
          document: 'DEMO-' + (ti + 1) + '-' + number, category: team.category,
          position: ['Ala', 'Fixo', 'Pivô'][ri], lineup: 'reserva', number: number,
          photoUrl: '', demo: true
        });
      });
    });
    // Capa de exemplo da Liga Prime para estados salvos antes do coverPhoto.
    base.competitions.forEach(function (c) {
      if (c.id === 'comp-liga-prime-demo' && !c.coverPhoto) c.coverPhoto = 'assets/liga-prime-cover.jpg';
      if (!(Number(c.maxPlayersPerTeam) >= 1)) c.maxPlayersPerTeam = 15;
    });
    // Taça João Weren: garante escolas/equipes SUB9/SUB11 em estados antigos
    // e a simulação 4 grupos + mata-mata por categoria (equipes de
    // simulação marcadas simulated:true, com selo na tela).
    var taca = base.competitions.filter(function (c) { return c.id === 'comp-taca-joao-weren'; })[0];
    if (taca) {
      if (!taca.venue) taca.venue = 'Quadra Mayer — Alvorada/RS';
      if (!Array.isArray(taca.categories) || !taca.categories.length) taca.categories = ['SUB9', 'SUB11'];
      var slugify = function (name) {
        return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      };
      var tacaDefs = [['Caracas','SUB9'],['Arecuja','SUB9'],['Atlético Baixada','SUB9'],['Alleanza','SUB9'],
       ['Projeto Porto Novo','SUB11'],['AFCA','SUB11'],['Scuola Calcio Roma','SUB11'],['Alleanza','SUB11']];
      ['SUB9', 'SUB11'].forEach(function (cat) {
        ['Falcões', 'Águias', 'Tubarões', 'Leões', 'Tigres', 'Lobos', 'Panteras', 'Guerreiros']
          .forEach(function (name) { tacaDefs.push([name, cat, true]); });
      });
      tacaDefs.forEach(function (def, i) {
        var slug = slugify(def[0]);
        var schoolId = 'escola-' + slug + '-taca';
        if (!base.schools.some(function (x) { return x.id === schoolId; })) {
          base.schools.push({ id: schoolId, clientId: 'admin', name: def[0], contact: '', logoUrl: '', logoMode: 'gerado' });
        }
        var teamId = 'equipe-' + slug + '-taca-' + def[1].toLowerCase();
        if (!base.teams.some(function (x) { return x.id === teamId; })) {
          base.teams.push({ id: teamId, clientId: 'admin', competitionId: taca.id, schoolId: schoolId,
            name: def[0], category: def[1], accessCode: 'MLTA' + String(i + 1).padStart(2, '0'), legacyAccessCodes: ['EQUIPE-TACA-' + String(i + 1).padStart(2, '0')],
            coach: '', contact: '', logoUrl: '', logoMode: 'gerado', activeInCompetition: true,
            simulated: !!def[2], public: true });
        }
      });
      if (!taca.groupsSimulationSeeded && window.MLTournament &&
          !base.matches.some(function (m) { return m.competitionId === taca.id; })) {
        taca.format = 'Grupos + mata-mata';
        taca.groupCount = 4; taca.qualifiersPerGroup = 2; taca.slots = 24;
        taca.simulationNote = 'Simulação: 4 grupos por categoria; equipes marcadas como simulação completam a chave.';
        ['SUB9', 'SUB11'].forEach(function (cat, ci) {
          var catTeams = base.teams.filter(function (t) {
            return t.competitionId === taca.id && t.category === cat;
          });
          var built = window.MLTournament.build({
            teamIds: catTeams.map(function (t) { return t.id; }),
            groupCount: 4, qualifiersPerGroup: 2
          });
          window.MLTournament.schedule(built.matches, {
            startDate: taca.startDate || '2027-03-06', venue: taca.venue,
            durationMin: 40, firstHour: ci === 0 ? 9 : 14
          });
          built.matches.forEach(function (spec, mi) {
            base.matches.push({
              id: 'jogo-taca-' + cat.toLowerCase() + '-' + (spec.phase === 'grupos'
                ? 'grupo-' + spec.group.toLowerCase() + '-r' + spec.round + '-' + mi
                : spec.bracketKey.toLowerCase()),
              clientId: 'admin', competitionId: taca.id, category: cat,
              phase: spec.phase, group: spec.group, round: spec.round,
              bracketKey: spec.bracketKey, stageLabel: spec.stageLabel,
              homeId: spec.homeId, awayId: spec.awayId,
              homeSlot: spec.homeSlot, awaySlot: spec.awaySlot,
              date: spec.date, time: spec.time, venue: spec.venue,
              durationMin: spec.durationMin, startedAt: '', starPlayerId: '', starTeamId: '',
              homeScore: null, awayScore: null, status: 'agendado',
              simulated: true, public: true
            });
          });
        });
        taca.groupsSimulationSeeded = true;
      }
    }
    // Liga Extremo Sul SUB17: estados salvos antes do cadastro ganham
    // cliente, competição, escolas e as 11 equipes nomeadas, sem duplicar
    // nem sobrescrever edições/códigos já existentes.
    if (window.PCLigaExtremoSul) window.PCLigaExtremoSul.ensure(base);
    // Bug "Equipe removida": seed antigo usava homeTeamId/awayTeamId e a tela
    // lia homeId/awayId. Migra os campos e descarta jogo órfão (equipe que
    // não existe mais nunca aparece jogando), junto com os lances dele.
    base.matches.forEach(function (m) {
      if (!m.homeId && m.homeTeamId) m.homeId = m.homeTeamId;
      if (!m.awayId && m.awayTeamId) m.awayId = m.awayTeamId;
      delete m.homeTeamId; delete m.awayTeamId;
      if (!m.durationMin) m.durationMin = 40;
    });
    if (base.teams.length) {
      var teamIds = {}; base.teams.forEach(function (t) { teamIds[t.id] = true; });
      var compIds = {}; base.competitions.forEach(function (c) { compIds[c.id] = true; });
      base.matches = base.matches.filter(function (m) {
        var homeOk = teamIds[m.homeId] || (m.phase === 'mata-mata' && m.homeSlot);
        var awayOk = teamIds[m.awayId] || (m.phase === 'mata-mata' && m.awaySlot);
        return homeOk && awayOk && (!m.competitionId || compIds[m.competitionId]);
      });
      var matchIds = {}; base.matches.forEach(function (m) { matchIds[m.id] = true; });
      base.events = base.events.filter(function (e) { return matchIds[e.matchId] && teamIds[e.teamId]; });
    }
    if (window.MLTournament) base.matches = window.MLTournament.resolveMatches(base.matches, base.events);
    return base;
  }
  /* Classificados/vencedores do mata-mata: recalcula a cada render para o
     placeholder (1º A, Vencedor QF1) virar equipe assim que a fase fecha. */
  function resolveTournament() {
    if (window.MLTournament) state.matches = window.MLTournament.resolveMatches(state.matches, state.events);
  }
  function matchSideTeam(m, side) { return byId(state.teams, side === 'home' ? m.homeId : m.awayId); }
  function matchSideName(m, side) {
    var team = matchSideTeam(m, side);
    if (team) return team.name;
    var slot = side === 'home' ? m.homeSlot : m.awaySlot;
    return slot && slot.label ? slot.label : 'A definir';
  }
  function matchReady(m) { return !!(m && matchSideTeam(m, 'home') && matchSideTeam(m, 'away')); }
  /* Contas locais (fallback demo): espelho no localStorage para o login
     funcionar no GitHub Pages mesmo se o save remoto falhar. Sem senha em
     texto puro — só o hash de shared/auth.js. */
  function persistLocalAccounts() {
    try { localStorage.setItem('pc_accounts_v1', JSON.stringify(state.accounts || [])); } catch (e) { /* ignora */ }
  }
  function mergeLocalAccounts() {
    try {
      var saved = JSON.parse(localStorage.getItem('pc_accounts_v1') || '[]');
      (Array.isArray(saved) ? saved : []).forEach(function (a) {
        if (a && a.email && !state.accounts.some(function (x) {
          return window.PCAuth.normEmail(x.email) === window.PCAuth.normEmail(a.email);
        })) state.accounts.push(a);
      });
    } catch (e) { /* ignora */ }
  }
  function saveQuiet() {
    persistLocalAccounts();
    return Promise.resolve(window.PCStore.save(state)).catch(function (err) {
      console.warn('PCStore.save (auth)', err && err.message);
    });
  }
  function save() {
    return Promise.resolve(window.PCStore.save(state)).catch(function (err) {
      console.error('PCStore.save', err);
      toast('Não consegui salvar agora. Confira a conexão e tente de novo.');
    });
  }
  function mutate(fn, msg) {
    fn();
    return save().then(function () { render(); if (msg) toast(msg); });
  }

  /* ================= Consultas derivadas ================= */
  function clientCompetitions(clientId) {
    return state.competitions.filter(function (c) { return c.clientId === clientId; });
  }
  function compTeams(compId, category) {
    return state.teams.filter(function (t) {
      return t.competitionId === compId && (!category || t.category === category);
    });
  }
  function compCategories(comp) {
    if (!comp) return [];
    var cats = Array.isArray(comp.categories) ? comp.categories.filter(Boolean) : [];
    if (!cats.length) {
      compTeams(comp.id).forEach(function (t) { if (t.category && cats.indexOf(t.category) < 0) cats.push(t.category); });
    }
    return cats;
  }
  function teamActive(t) { return window.MLEligibility ? window.MLEligibility.teamActive(t) : !!t && t.activeInCompetition !== false; }
  function ageIssue(player, comp) { return window.MLEligibility ? window.MLEligibility.ageIssue(player, comp || byId(state.competitions, player && player.competitionId)) : null; }
  function ageBlocked(player, comp) { return window.MLEligibility ? window.MLEligibility.ageBlocked(player, comp || byId(state.competitions, player && player.competitionId)) : false; }
  function rosterLimit(comp) { return window.MLRoster ? window.MLRoster.limit(comp) : 15; }
  function rosterStatus(comp, teamId) {
    if (window.MLRoster) return window.MLRoster.status(comp, state.players, teamId);
    var count = state.players.filter(function (p) { return p.teamId === teamId; }).length;
    return { count: count, limit: 15, remaining: Math.max(0, 15 - count), excess: Math.max(0, count - 15), full: count >= 15, over: count > 15, near: count < 15 && 15 - count <= 2 };
  }
  function rosterCounterHTML(comp, teamId, prefix) {
    var r = rosterStatus(comp, teamId);
    var cls = r.over || r.full ? 'bad' : r.near ? 'warn' : 'ok';
    var note = r.over ? ' · ⚠️ ' + r.excess + ' acima do limite'
      : r.full ? ' · 🚫 limite atingido'
      : r.near ? ' · ⚠️ restam ' + r.remaining + ' vaga(s)' : '';
    return '<span class="badge ' + cls + ' roster-counter" title="Limite de atletas por equipe definido pelo organizador">' +
      esc(prefix || 'Atletas') + ': ' + r.count + '/' + r.limit + note + '</span>';
  }
  function rosterLimitAlertHTML(comp, team) {
    var r = rosterStatus(comp, team.id);
    if (r.over) return '<div class="alert locked" role="alert">⚠️ <strong>Elenco acima do limite:</strong> ' +
      r.count + '/' + r.limit + ' atletas (' + r.excess + ' a mais). Ninguém foi removido, mas novos cadastros ficam bloqueados até excluir atleta(s) ou o organizador aumentar o limite.</div>';
    if (r.full) return '<div class="alert locked" role="alert">🚫 <strong>Limite de atletas atingido:</strong> ' +
      r.count + '/' + r.limit + '. Para cadastrar outro, exclua um atleta ou peça ao organizador para aumentar o limite da competição.</div>';
    if (r.near) return '<div class="alert" role="alert">⚠️ <strong>Elenco quase cheio:</strong> ' +
      r.count + '/' + r.limit + ' atletas. Restam ' + r.remaining + ' vaga(s).</div>';
    return '';
  }
  function ageAlertHTML(player, comp, orgActions) {
    var issue = ageIssue(player, comp);
    if (!issue) return '';
    if (player.ageExceptionApproved) return '<div class="age-alert exception">' + esc(issue.message) +
      ' <strong>Exceção aprovada pelo organizador.</strong>' +
      (orgActions ? ' <button type="button" class="btn small-btn" data-action="age-exception-revoke" data-id="' + esc(player.id) + '">Revogar exceção</button>' : '') + '</div>';
    return '<div class="age-alert" role="alert">' + esc(issue.message) +
      ' <strong>Inscrição em alerta e carteirinha bloqueada</strong> até corrigir a categoria/nascimento ou o organizador aprovar exceção.' +
      (orgActions ? ' <button type="button" class="btn small-btn primary" data-action="age-exception-approve" data-id="' + esc(player.id) + '">Aprovar exceção</button>' : '') + '</div>';
  }
  function teamName(id) { var t = byId(state.teams, id); return t ? t.name : 'Equipe'; }
  function teamLogo(team) {
    if (!team || team.logoMode === 'gerado') return '';
    if (team.logo || team.logoUrl) return team.logo || team.logoUrl;
    var school = team.schoolId ? byId(state.schools, team.schoolId) : null;
    return school && school.logoMode !== 'gerado' ? (school.logo || school.logoUrl || '') : '';
  }
  function crestHTML(team, cls) {
    if (!team) return '';
    var copy = {}; Object.keys(team).forEach(function(k){copy[k]=team[k]}); copy.logo = teamLogo(team);
    return window.MLCrest ? window.MLCrest.html(copy, cls || 'crest-sm') : '';
  }
  function crestSVGFor(team) {
    if (!team) return '';
    var logo = teamLogo(team);
    if (logo) return { url: logo };
    return window.MLCrest ? window.MLCrest.svg(team.name) : '';
  }
  function crestWallHTML(compId) {
    return window.MLCrest ? window.MLCrest.watermark(compTeams(compId).map(function(t){
      var c={};Object.keys(t).forEach(function(k){c[k]=t[k]});c.logo=teamLogo(t);return c;
    })) : '';
  }
  /* Escudo clicável: abre a escalação daquela equipe já filtrada pela
     categoria dela (pedido do Aimoré — clicar no escudo não fazia nada). */
  function crestButtonHTML(team, cls) {
    return '<button type="button" class="crest-btn' + (ui.publicTeamId === team.id && ui.publicTab === 'escalacao' ? ' active' : '') +
      '" data-action="public-team-lineup" data-id="' + esc(team.id) + '" data-category="' + esc(team.category || '') +
      '" title="Ver escalação — ' + esc(team.name) + (team.category ? ' (' + esc(team.category) + ')' : '') +
      '" aria-label="Ver escalação de ' + esc(team.name) + (team.category ? ', categoria ' + esc(team.category) : '') + '">' +
      crestHTML(team, cls || '') + '</button>';
  }
  function heroCrestsHTML(compId) {
    var teams = ui.publicCategory ? compTeams(compId, ui.publicCategory) : compTeams(compId).slice(0, 12);
    if (!teams.length) return '';
    return '<p class="hero-crests-hint">Toque num escudo para ver a escalação da equipe</p>' +
      '<div class="hero-crests" aria-label="Equipes participantes — toque para ver a escalação">' +
      teams.map(function (t) { return crestButtonHTML(t, ''); }).join('') + '</div>';
  }
  function playerName(id) { var p = byId(state.players, id); return p ? (p.nickname || p.name) : 'Atleta'; }
  function matchElapsedMin(m) {
    if (!m || !m.startedAt) return 0;
    var ms = Date.now() - Number(m.startedAt);
    return ms > 0 ? Math.floor(ms / 60000) : 0;
  }
  function matchClock(m) {
    var total = m && m.startedAt ? Math.max(0, Math.floor((Date.now() - Number(m.startedAt)) / 1000)) : 0;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
  var MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  function matchDateObj(m) {
    if (!m || !m.date) return null;
    var s = String(m.date);
    var t = /^\d{1,2}:\d{2}$/.test(String(m.time || '')) ? String(m.time).padStart(5, '0') : '12:00';
    var d = new Date(s.length <= 10 ? s + 'T' + t + ':00' : s);
    return isNaN(d) ? null : d;
  }
  /* "Sáb, 14 mar · 11:00" — sem a hora falsa 12:00 de data sem horário. */
  function matchWhen(m) {
    var d = matchDateObj(m);
    if (!d) return m && m.time ? 'Data a definir · ' + m.time : 'Data a definir';
    var hasTime = String(m.date).indexOf('T') >= 0 || !!m.time;
    return WEEKDAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] +
      (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '') +
      (hasTime ? ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '');
  }
  /* Contagem regressiva amigável para jogo agendado: Hoje, Amanhã, em 3 dias. */
  function matchCountdown(m) {
    var d = matchDateObj(m);
    if (!d || m.status !== 'agendado') return '';
    var a = new Date(); a.setHours(0, 0, 0, 0);
    var b = new Date(d); b.setHours(0, 0, 0, 0);
    var days = Math.round((b - a) / 86400000);
    if (days < 0) return '';
    if (days === 0) return 'Hoje';
    if (days === 1) return 'Amanhã';
    return 'Em ' + days + ' dias';
  }

  /* Classificação: 3/1/0, vitórias, SG, GP, menos vermelhos, menos amarelos.
     Inclui parcial de jogo ao vivo (marcado com •). */
  function standings(compId, category) {
    var rows = {};
    compTeams(compId, category).filter(teamActive).forEach(function (t) {
      rows[t.id] = { team: t, pts: 0, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, yellow: 0, red: 0, live: false };
    });
    state.matches.forEach(function (m) {
      if (m.competitionId !== compId) return;
      if (m.phase === 'mata-mata') return;
      if (category && m.category && m.category !== category) return;
      if (m.status !== 'encerrado' && m.status !== 'ao-vivo') return;
      var home = rows[m.homeId], away = rows[m.awayId];
      if (!home || !away) return;
      var hs = Number(m.homeScore) || 0, as = Number(m.awayScore) || 0;
      home.played++; away.played++;
      home.gf += hs; home.ga += as; away.gf += as; away.ga += hs;
      if (m.status === 'ao-vivo') { home.live = true; away.live = true; }
      if (hs > as) { home.wins++; home.pts += 3; away.losses++; }
      else if (hs < as) { away.wins++; away.pts += 3; home.losses++; }
      else { home.draws++; away.draws++; home.pts++; away.pts++; }
    });
    state.events.forEach(function (e) {
      if (e.competitionId !== compId) return;
      var row = rows[e.teamId];
      if (!row) return;
      if (e.type === 'amarelo') row.yellow++;
      if (e.type === 'vermelho') row.red++;
    });
    return Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) {
      return b.pts - a.pts || b.wins - a.wins || (b.gf - b.ga) - (a.gf - a.ga) ||
        b.gf - a.gf || a.red - b.red || a.yellow - b.yellow ||
        String(a.team.name).localeCompare(String(b.team.name), 'pt-BR');
    });
  }
  function scorers(compId, category) {
    var map = {};
    state.events.forEach(function (e) {
      if (e.competitionId !== compId || e.type !== 'gol') return;
      var player = byId(state.players, e.playerId);
      if (category && player && player.category && player.category !== category) return;
      var key = e.playerId || ('sem-atleta-' + e.teamId);
      if (!map[key]) map[key] = { player: player, teamId: e.teamId, goals: 0 };
      map[key].goals++;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return b.goals - a.goals || playerName(a.player && a.player.id).localeCompare(playerName(b.player && b.player.id), 'pt-BR');
    });
  }
  function highlights(compId, category) {
    var table = standings(compId, category);
    var played = table.filter(function (r) { return r.played > 0; });
    var top = scorers(compId, category)[0] || null;
    function best(list, cmp) { return list.slice().sort(cmp)[0] || null; }
    var keeperRow = best(played, function (a, b) {
      return (a.ga / a.played) - (b.ga / b.played) || a.ga - b.ga || b.played - a.played;
    });
    var stars = {};
    state.matches.forEach(function (m) {
      if (m.competitionId !== compId || !m.starPlayerId) return;
      if (category && m.category && m.category !== category) return;
      stars[m.starPlayerId] = (stars[m.starPlayerId] || 0) + 1;
    });
    var starId = Object.keys(stars).sort(function (a, b) { return stars[b] - stars[a]; })[0];
    var starPlayer = starId ? byId(state.players, starId) : null;
    return {
      scorer: top,
      keeper: keeperRow ? { row: keeperRow, player: teamGoalkeeper(keeperRow.team.id) } : null,
      star: starId ? { player: starPlayer, id: starId, count: stars[starId] } : null,
      attack: best(played, function (a, b) { return b.gf - a.gf || b.pts - a.pts; }),
      defense: best(played, function (a, b) { return a.ga - b.ga || b.pts - a.pts; }),
      fairPlay: best(table, function (a, b) {
        return (a.red * 3 + a.yellow) - (b.red * 3 + b.yellow) || b.played - a.played;
      })
    };
  }
  function teamGoalkeeper(teamId) {
    return state.players.filter(function (pl) {
      return pl.teamId === teamId && /goleir/i.test(String(pl.position || ''));
    }).sort(function (a, b) { return (Number(a.number) || 99) - (Number(b.number) || 99); })[0] || null;
  }
  /* Últimos 5 resultados da equipe (mais recente por último): V / E / D. */
  function teamForm(compId, teamId, limit) {
    return state.matches.filter(function (m) {
      return m.competitionId === compId && m.status === 'encerrado' && (m.homeId === teamId || m.awayId === teamId);
    }).sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || '')) || (Number(a.round) || 0) - (Number(b.round) || 0);
    }).slice(-(limit || 5)).map(function (m) {
      var home = m.homeId === teamId;
      var gf = Number(home ? m.homeScore : m.awayScore) || 0, ga = Number(home ? m.awayScore : m.homeScore) || 0;
      return { r: gf > ga ? 'V' : gf < ga ? 'D' : 'E', m: m, gf: gf, ga: ga };
    });
  }
  function formHTML(compId, teamId) {
    var f = teamForm(compId, teamId, 5);
    if (!f.length) return '<span class="form-empty">—</span>';
    return '<span class="form-row" aria-label="Últimos jogos">' + f.map(function (x) {
      var opp = x.m.homeId === teamId ? x.m.awayId : x.m.homeId;
      return '<i class="form-' + x.r + '" title="' + esc(x.r + ' ' + x.gf + '×' + x.ga + ' contra ' + teamName(opp)) + '">' + x.r + '</i>';
    }).join('') + '</span>';
  }
  function playerDocs(playerId) {
    return state.documents.filter(function (d) { return d.playerId === playerId; });
  }
  function docStatus(playerId, type) {
    var docs = playerDocs(playerId).filter(function (d) { return d.type === type; });
    if (docs.some(function (d) { return d.status === 'aprovado'; })) return 'aprovado';
    if (docs.some(function (d) { return d.status === 'pendente'; })) return 'pendente';
    if (docs.length) return 'recusado';
    return 'faltando';
  }
  function cardEligible(player) {
    return !!(player && !ageBlocked(player) && player.photo &&
      docStatus(player.id, 'frente') === 'aprovado' &&
      docStatus(player.id, 'verso') === 'aprovado');
  }

  /* ================= Peças de tela reutilizáveis ================= */
  function statusBadge(status) {
    if (status === 'ao-vivo') return '<span class="badge live">● AO VIVO</span>';
    if (status === 'encerrado') return '<span class="badge">Encerrado</span>';
    return '<span class="badge warn">Agendado</span>';
  }
  function docBadge(status) {
    var map = { aprovado: ['ok', 'Aprovado'], pendente: ['warn', 'Pendente'], recusado: ['bad', 'Recusado'], faltando: ['', 'Faltando'] };
    var m = map[status] || map.faltando;
    return '<span class="badge ' + m[0] + '">' + m[1] + '</span>';
  }
  function categoryChips(comp, current, action) {
    var cats = compCategories(comp);
    if (!cats.length) return '';
    var html = '<div class="chips" role="group" aria-label="Categorias">';
    html += '<button type="button" class="chip' + (!current ? ' active' : '') + '" data-action="' + action + '" data-category="">Todas</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="chip' + (current === c ? ' active' : '') + '" data-action="' + action + '" data-category="' + esc(c) + '">' + esc(c) + '</button>';
    });
    return html + '</div>';
  }
  function standingsHTML(compId, category) {
    var rows = standings(compId, category);
    if (!rows.length) return '<div class="empty">Nenhuma equipe nesta categoria ainda.</div>';
    var anyLive = rows.some(function (r) { return r.live; });
    var html = '';
    if (anyLive) html += '<div class="alert">⚽ Tem jogo <strong>ao vivo</strong>: a tabela abaixo já inclui o placar parcial (equipes marcadas com •).</div>';
    html += '<div class="table-wrap"><table><thead><tr>' +
      '<th>#</th><th class="team">Equipe</th><th>Pts</th><th>J</th><th>V</th><th>E</th><th>D</th>' +
      '<th class="col-x">GP</th><th class="col-x">GC</th><th>SG</th><th class="col-form">Últimos</th>' +
      '<th class="col-x" title="Cartões amarelos">🟨</th><th class="col-x" title="Cartões vermelhos">🟥</th>' +
      '</tr></thead><tbody>';
    rows.forEach(function (r, i) {
      html += '<tr' + (i === 0 ? ' class="leader"' : '') + '>' +
        '<td><span class="pos">' + (i + 1) + '</span></td>' +
        '<td class="team"><button type="button" class="team-link" data-action="team-profile" data-id="' + esc(r.team.id) + '">' +
          crestHTML(r.team) + '<span>' + esc(r.team.name) + '</span></button>' + (r.live ? ' <span class="badge live">• ao vivo</span>' : '') + '</td>' +
        '<td class="col-pts"><strong>' + r.pts + '</strong></td><td>' + r.played + '</td><td>' + r.wins + '</td>' +
        '<td>' + r.draws + '</td><td>' + r.losses + '</td><td class="col-x">' + r.gf + '</td><td class="col-x">' + r.ga + '</td>' +
        '<td>' + (r.gf - r.ga > 0 ? '+' : '') + (r.gf - r.ga) + '</td><td class="col-form">' + formHTML(compId, r.team.id) + '</td>' +
        '<td class="col-x">' + r.yellow + '</td><td class="col-x">' + r.red + '</td></tr>';
    });
    return html + '</tbody></table></div>' +
      '<p class="muted small">Critérios: pontos (vitória 3 · empate 1), vitórias, saldo de gols, gols marcados e menos cartões.</p>';
  }
  function eventLabel(e) {
    var icons = { gol: '⚽ Gol', amarelo: '🟨 Amarelo', vermelho: '🟥 Vermelho', falta: '✋ Falta', craque: '⭐ Craque do jogo' };
    return (icons[e.type] || e.type) + ' — ' + esc(playerName(e.playerId)) +
      ' (' + esc(teamName(e.teamId)) + ')' + (e.minute != null && e.minute !== '' ? ' · ' + esc(e.minute) + "'" : '');
  }
  function matchesHTML(compId, category) {
    var list = state.matches.filter(function (m) {
      return m.competitionId === compId && (!category || !m.category || m.category === category);
    }).sort(function (a, b) {
      var order = { 'ao-vivo': 0, agendado: 1, encerrado: 2 };
      return (order[a.status] - order[b.status]) ||
        String(a.date || '9999').localeCompare(String(b.date || '9999')) ||
        (Number(a.round) || 0) - (Number(b.round) || 0);
    });
    if (!list.length) return '<div class="empty">Nenhum jogo cadastrado ainda.</div>';
    return list.map(function (m) {
      var evs = state.events.filter(function (e) { return e.matchId === m.id; })
        .sort(function (a, b) { return (Number(a.minute) || 0) - (Number(b.minute) || 0); });
      var played = m.status === 'ao-vivo' || m.status === 'encerrado';
      var homeTeam=byId(state.teams,m.homeId),awayTeam=byId(state.teams,m.awayId);
      return '<div class="match">' +
        '<div class="match-top"><span>🗓️ ' + esc(matchWhen(m)) + '</span><span>⏱️ ' + esc(m.durationMin || 40) + ' min</span>' +
          (m.status === 'ao-vivo' ? '<span class="match-clock" data-clock data-started="' + esc(m.startedAt || '') + '">' + matchClock(m) + '</span>' : '') +
          statusBadge(m.status) + (m.category ? '<span class="badge">' + esc(m.category) + '</span>' : '') +
          (m.stageLabel ? '<span class="badge">' + esc(m.stageLabel) + '</span>' : (m.round ? '<span>Rodada ' + esc(m.round) + '</span>' : '')) + '</div>' +
        '<div class="team-side">' + (homeTeam ? crestButtonHTML(homeTeam, 'crest-lg') : '<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>') + '<div class="team-name">' + esc(matchSideName(m, 'home')) + '</div></div>' +
        '<div class="score">' + (played ? (Number(m.homeScore) || 0) + ' × ' + (Number(m.awayScore) || 0) : '×') + '</div>' +
        '<div class="team-side away">' + (awayTeam ? crestButtonHTML(awayTeam, 'crest-lg') : '<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>') + '<div class="team-name away">' + esc(matchSideName(m, 'away')) + '</div></div>' +
        '<div class="meta">' + (m.venue ? '<span>📍 ' + esc(m.venue) + '</span>' : '') +
          (m.starPlayerId ? '<span>⭐ Craque: ' + esc(playerName(m.starPlayerId)) + '</span>' : '') + '</div>' +
        (evs.length ? '<ul class="events-list">' + evs.map(function (e) { return '<li>' + eventLabel(e) + '</li>'; }).join('') + '</ul>' : '') +
        (m.status === 'encerrado' && matchReady(m) ? '<div class="match-actions"><button type="button" class="btn small-btn" data-action="share-art" data-kind="match" data-id="' + esc(m.id) + '">🖼️ Arte do resultado</button></div>' : '') +
        '</div>';
    }).join('');
  }
  function scorersHTML(compId, category) {
    var list = scorers(compId, category);
    if (!list.length) return '<div class="empty">Ainda não há gols registrados.</div>';
    var html = '<div class="table-wrap"><table style="min-width:420px"><thead><tr><th>#</th><th class="team">Atleta</th><th class="team">Equipe</th><th>Gols</th></tr></thead><tbody>';
    list.forEach(function (s, i) {
      html += '<tr' + (i === 0 ? ' class="leader"' : '') + '><td><span class="pos">' + (i + 1) + '</span></td>' +
        '<td class="team">' + (i === 0 ? '👟 ' : '') + esc(s.player ? (s.player.nickname || s.player.name) : 'Atleta') +
        (s.player && s.player.number ? ' <span class="muted">nº ' + esc(s.player.number) + '</span>' : '') + '</td>' +
        '<td class="team">' + crestHTML(byId(state.teams,s.teamId)) + esc(teamName(s.teamId)) + '</td><td><strong>' + s.goals + '</strong></td></tr>';
    });
    return html + '</tbody></table></div>';
  }
  function highlightsCardsHTML(compId, category) {
    var h = highlights(compId, category);
    function card(icon, title, name, detail, cls) {
      return '<div class="card highlight' + (cls ? ' ' + cls : '') + '"><span class="big" aria-hidden="true">' + icon + '</span>' +
        '<span class="muted small hl-title">' + title + '</span><strong>' + esc(name || '—') + '</strong>' +
        '<span class="muted small">' + esc(detail || 'Aguardando jogos') + '</span></div>';
    }
    var k = h.keeper;
    return '<div class="grid grid-3 highlights-grid">' +
      card('👟', 'Artilheiro', h.scorer ? playerName(h.scorer.player && h.scorer.player.id) : '',
        h.scorer ? h.scorer.goals + ' gol(s) · ' + teamName(h.scorer.teamId) : '', 'hl-gold') +
      card('🧤', 'Goleiro menos vazado', k ? (k.player ? (k.player.nickname || k.player.name) : k.row.team.name) : '',
        k ? (k.player ? k.row.team.name + ' · ' : '') + k.row.ga + ' gol(s) sofridos em ' + k.row.played + ' jogo(s)' : '') +
      card('⭐', 'Craque da competição', h.star ? playerName(h.star.id) : '',
        h.star ? h.star.count + 'x craque do jogo' + (h.star.player ? ' · ' + teamName(h.star.player.teamId) : '') : 'Aguardando o craque do jogo') +
      card('🔥', 'Melhor ataque', h.attack && h.attack.team.name,
        h.attack ? h.attack.gf + ' gol(s) marcados' : '') +
      (function () {
        var big = state.matches.filter(function (m) {
          return m.competitionId === compId && m.status === 'encerrado' && (!category || !m.category || m.category === category) && matchReady(m);
        }).sort(function (a, b) {
          var da = Math.abs((Number(a.homeScore) || 0) - (Number(a.awayScore) || 0)), db = Math.abs((Number(b.homeScore) || 0) - (Number(b.awayScore) || 0));
          return db - da || ((Number(b.homeScore) || 0) + (Number(b.awayScore) || 0)) - ((Number(a.homeScore) || 0) + (Number(a.awayScore) || 0));
        })[0];
        return card('📈', 'Maior placar', big ? teamName(big.homeId) + ' ' + (Number(big.homeScore) || 0) + ' × ' + (Number(big.awayScore) || 0) + ' ' + teamName(big.awayId) : '',
          big ? matchWhen(big) : '');
      })() +
      card('🤝', 'Fair play', h.fairPlay && h.fairPlay.team.name,
        h.fairPlay ? h.fairPlay.yellow + ' amarelo(s) · ' + h.fairPlay.red + ' vermelho(s)' : '') +
      '</div>';
  }
  /* Destaques sempre por categoria: misturar Sub-9 com Sub-15 não faz sentido. */
  function highlightsHTML(compId, category) {
    var comp = byId(state.competitions, compId);
    var cats = category ? [category] : (comp ? compCategories(comp) : []);
    if (!cats.length) return '<h2>⭐ Destaques</h2>' + highlightsCardsHTML(compId, '');
    return '<h2>⭐ Destaques</h2>' + cats.map(function (c) {
      return (cats.length > 1 ? '<h3 class="cat-heading"><span class="badge">' + esc(c) + '</span></h3>' : '') + highlightsCardsHTML(compId, c);
    }).join('');
  }
  /* Números da competição para a faixa do topo. */
  function compStats(comp) {
    var ms = state.matches.filter(function (m) { return m.competitionId === comp.id; });
    var done = ms.filter(function (m) { return m.status === 'encerrado'; });
    var goals = done.reduce(function (n, m) { return n + (Number(m.homeScore) || 0) + (Number(m.awayScore) || 0); }, 0);
    return { teams: compTeams(comp.id).length, played: done.length, total: ms.length, goals: goals,
      avg: done.length ? (goals / done.length).toFixed(1).replace('.', ',') : '0' };
  }
  function compStatsHTML(comp) {
    var st = compStats(comp);
    var items = [[st.teams, 'Equipes'], [st.played + '/' + st.total, 'Jogos'], [st.goals, 'Gols'], [st.avg, 'Gols/jogo']];
    return '<div class="stat-strip">' + items.map(function (x) {
      return '<div class="stat-cell"><strong>' + esc(x[0]) + '</strong><span>' + x[1] + '</span></div>';
    }).join('') + '</div>';
  }
  function compHeaderHTML(comp, menuHTML) {
    var client = byId(state.clients, comp.clientId);
    return '<div class="hero comp-hero' + (comp.coverPhoto ? ' has-cover' : '') + '"' + coverStyle(comp) + '>' +
      crestWallHTML(comp.id) + '<div class="hero-content">' +
      '<p class="hero-kicker">' + esc(comp.modality || 'Competição') + (comp.seasonYear ? ' · ' + esc(comp.seasonYear) : '') +
        (comp.status === 'em_andamento' ? ' · <span class="live-pill">Em andamento</span>' : comp.status === 'inscricoes' ? ' · <span class="live-pill soft">Inscrições abertas</span>' : '') + '</p>' +
      '<h1>' + esc(comp.name) + '</h1>' +
      '<p class="hero-meta">' + [comp.venue ? '📍 ' + comp.venue : '', comp.format,
        comp.slots ? comp.slots + ' vagas' : '',
        comp.organizerName
          ? 'Organização: ' + comp.organizerName + (comp.organizerContact ? ' (' + comp.organizerContact + ')' : '')
          : client ? 'Organização: ' + client.name : '']
        .filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</p>' +
      (compCategories(comp).length ? '<p class="hero-cats">' + compCategories(comp).map(function (c) { return '<span class="badge">' + esc(c) + '</span>'; }).join('') + '</p>' : '') +
      compStatsHTML(comp) +
      heroCrestsHTML(comp.id) + (menuHTML || '') + '</div></div>';
  }
  /* Menu compacto em grade: tudo visível, sem rolagem lateral escondida. */
  function menuGridHTML(tabs, active, action, label) {
    return '<nav class="menu-grid" aria-label="' + esc(label || 'Menu') + '">' + tabs.map(function (t) {
      return '<button type="button" class="menu-item' + (active === t[0] ? ' active' : '') +
        '" data-action="' + action + '" data-tab="' + t[0] + '" aria-current="' + (active === t[0]) + '">' +
        '<span class="menu-icon" aria-hidden="true">' + t[1] + '</span><span>' + t[2] + '</span></button>';
    }).join('') + '</nav>';
  }

  /* ================= Tela inicial / identificação ================= */
  function authFormsHTML() {
    return '<div class="grid auth-grid">' +
      '<div class="card auth-card"><h2 style="margin-top:0">🔐 Entrar</h2>' +
      '<p class="muted small">Já criou sua conta? Entre com e-mail e senha.</p>' +
      '<form data-form="auth-login">' +
      '<div class="field"><label for="loginEmail">E-mail <span class="req">*</span></label>' +
      '<input id="loginEmail" name="email" type="email" autocomplete="username" placeholder="voce@exemplo.com" required></div>' +
      '<div class="field"><label for="loginPassword">Senha <span class="req">*</span></label>' +
      '<input id="loginPassword" name="password" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%">Entrar</button></form></div>' +
      '<div class="card auth-card"><h2 style="margin-top:0">✨ Criar conta</h2>' +
      '<p class="muted small">Primeiro acesso do organizador: crie seu usuário com o código de ativação entregue após a compra.</p>' +
      '<form data-form="auth-register">' +
      '<div class="field"><label for="regName">Seu nome <span class="req">*</span></label>' +
      '<input id="regName" name="name" type="text" autocomplete="name" required></div>' +
      '<div class="field"><label for="regEmail">E-mail <span class="req">*</span></label>' +
      '<input id="regEmail" name="email" type="email" autocomplete="username" placeholder="voce@exemplo.com" required></div>' +
      '<div class="field"><label for="regPassword">Crie uma senha <span class="req">*</span></label>' +
      '<input id="regPassword" name="password" type="password" autocomplete="new-password" minlength="6" required></div>' +
      '<div class="field"><label for="regCode">Código de ativação <span class="req">*</span></label>' +
      '<input id="regCode" name="activationCode" type="text" autocomplete="off" autocapitalize="characters" placeholder="ORG-XXXX-XXXX-XXXX" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%">Criar conta e entrar</button></form></div>' +
      '</div>';
  }
  /* ================= Abertura cinematográfica + credenciais =================
     Fluxo pedido pelo Aimoré: cartão quadrado de boas-vindas com
     transição cinematográfica (escudos de fundo, zoom/fade 3D, pula com
     toque) -> direto para a tela única de credenciais, com abas
     Organizador / Treinador / Administrador (sem etapa de pergunta).
     Visitante fica discreto embaixo. */
  var introTimer = null;
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function scheduleIntro() {
    clearTimeout(introTimer); introTimer = null;
    if (ui.view !== 'inicio' || ui.introStage !== 'welcome') return;
    if (reducedMotion()) return; // sem animação: cartão estático, avança no toque
    introTimer = setTimeout(function () {
      if (ui.view === 'inicio' && ui.introStage === 'welcome') {
        ui.introStage = 'credentials';
        render();
      }
    }, 3400);
  }
  document.addEventListener('ml-mascot-interact', function () {
    clearTimeout(introTimer); introTimer = null; // interagindo com o mascote: não avança sozinho
  });
  function skipIntro() {
    clearTimeout(introTimer); introTimer = null;
    ui.introStage = 'credentials';
    render();
  }
  function allCrestsWallHTML() {
    var teams = state.teams.slice(0, 9).map(function (t) {
      var c = {}; Object.keys(t).forEach(function (k) { c[k] = t[k]; });
      c.logo = teamLogo(t); return c;
    });
    return window.MLCrest ? window.MLCrest.watermark(teams) : '';
  }
  function visitorLinkHTML() {
    return '<p class="visitor-link"><button type="button" class="link-btn" data-action="go-visitor">' +
      '👀 Só quero acompanhar como visitante</button></p>';
  }
  function renderWelcome() {
    return '<section class="ml-intro" aria-label="Boas-vindas à MasterLeague">' +
      allCrestsWallHTML() +
      '<div data-ml-mascot aria-label="Mascote goleiro interativo da MasterLeague no estádio"></div>' +
      '<div class="ml-intro-glow" aria-hidden="true"></div>' +
      '<button type="button" class="ml-welcome-card" data-action="intro-skip" ' +
      'aria-label="Bem-vindo à MasterLeague. Toque para continuar.">' +
      '<span class="ml-welcome-ring" aria-hidden="true"></span>' +
      '<span class="ml-welcome-mark" aria-hidden="true">🏆</span>' +
      '<span class="ml-welcome-kicker">MKT Prosp apresenta</span>' +
      '<span class="ml-welcome-title">Bem-vindo à<br><strong>MasterLeague</strong></span>' +
      '<span class="ml-welcome-sub">Tabela · jogos ao vivo · artilharia · elencos · carteirinhas</span>' +
      '<span class="ml-game-menu" aria-hidden="true"><b>▶ Entrar</b><span>Competições</span><span>Ao vivo</span></span>' +
      '<span class="ml-welcome-tap">Toque para entrar →</span>' +
      '<span class="ml-welcome-progress" aria-hidden="true"><i></i></span>' +
      '</button>' +
      visitorLinkHTML() +
      '</section>';
  }
  function profileTabsHTML() {
    var tabs = [
      ['organizador', '🗂️', 'Organizador'],
      ['treinador', '👕', 'Treinador'],
      ['administrador', '🛡️', 'Administrador']
    ];
    return '<div class="profile-tabs" role="tablist" aria-label="Tipo de acesso">' +
      tabs.map(function (t) {
        var active = ui.profile === t[0];
        return '<button type="button" role="tab" class="profile-tab' + (active ? ' active' : '') +
          '" data-action="profile-tab" data-profile="' + t[0] + '" aria-selected="' + active + '">' +
          '<span aria-hidden="true">' + t[1] + '</span> ' + t[2] + '</button>';
      }).join('') + '</div>';
  }
  function trainerFormsHTML() {
    return '<div class="grid auth-grid">' +
      '<div class="card auth-card"><h2 style="margin-top:0">🔐 Entrar com minha conta</h2>' +
      '<p class="muted small">Treinador que já criou conta: e-mail e senha, sem código.</p>' +
      '<form data-form="trainer-login">' +
      '<div class="field"><label for="trainerEmail">E-mail <span class="req">*</span></label>' +
      '<input id="trainerEmail" name="email" type="email" autocomplete="username" placeholder="voce@exemplo.com" required></div>' +
      '<div class="field"><label for="trainerPassword">Senha <span class="req">*</span></label>' +
      '<input id="trainerPassword" name="password" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%">Entrar na minha equipe</button></form></div>' +
      '<div class="card auth-card"><h2 style="margin-top:0">✨ Criar conta de treinador</h2>' +
      '<p class="muted small">Primeiro acesso: crie seu usuário com o código do elenco que o organizador enviou.</p>' +
      '<form data-form="trainer-register">' +
      '<div class="field"><label for="trainerName">Seu nome <span class="req">*</span></label>' +
      '<input id="trainerName" name="name" type="text" autocomplete="name" required></div>' +
      '<div class="field"><label for="trainerRegEmail">E-mail <span class="req">*</span></label>' +
      '<input id="trainerRegEmail" name="email" type="email" autocomplete="username" placeholder="voce@exemplo.com" required></div>' +
      '<div class="field"><label for="trainerRegPassword">Crie uma senha <span class="req">*</span></label>' +
      '<input id="trainerRegPassword" name="password" type="password" autocomplete="new-password" minlength="6" required></div>' +
      '<div class="field"><label for="trainerTeamCode">Código do elenco <span class="req">*</span></label>' +
      '<input id="trainerTeamCode" name="teamCode" type="text" autocomplete="off" autocapitalize="characters" placeholder="ABC123" maxlength="24" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%">Criar conta e entrar</button></form></div>' +
      '<div class="card auth-card"><h2 style="margin-top:0">⚡ Entrar só com o código</h2>' +
      '<p class="muted small">Sem criar conta: digite o código do elenco de 6 caracteres.</p>' +
      '<form data-form="team-login">' +
      '<div class="field"><label for="homeTeamCode">Código do elenco <span class="req">*</span></label>' +
      '<input id="homeTeamCode" name="code" type="text" autocomplete="off" autocapitalize="characters" placeholder="ABC123" maxlength="24" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%">Entrar na minha equipe</button></form></div>' +
      '</div>';
  }
  function adminFormHTML() {
    return '<div class="admin-login-wrap"><div class="card auth-card">' +
      '<h2 style="margin-top:0">🛡️ Gestão MasterLeague</h2>' +
      '<p class="muted small">Área do administrador do app (MKT Prosp): clientes, liberação/trava, venda e manutenção.</p>' +
      '<form data-form="admin-login">' +
      '<div class="field"><label for="adminPassword">Senha de administrador <span class="req">*</span></label>' +
      '<input id="adminPassword" name="password" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%">Entrar na gestão</button></form>' +
      '<p class="muted small">Em produção, o acesso é pelo Firebase Auth com claim de administrador.</p>' +
      '</div></div>';
  }
  function renderCredentials() {
    var titles = {
      organizador: ['🗂️', 'Organizador', 'Entre com e-mail e senha. No primeiro acesso, crie sua conta com o código de ativação.'],
      treinador: ['👕', 'Treinador', 'Entre com sua conta de treinador ou só com o código do elenco da sua equipe.'],
      administrador: ['🛡️', 'Administrador do app', 'Credenciais da Gestão MasterLeague.']
    };
    var t = titles[ui.profile] || titles.organizador;
    var html = '<section class="ml-stage">' + allCrestsWallHTML() +
      '<div data-ml-mascot aria-label="Mascote goleiro interativo da MasterLeague no estádio"></div>' +
      '<div class="ml-stage-head reveal"><p class="ml-kicker">🏆 MasterLeague</p>' +
      '<h1 tabindex="-1" data-stage-title>Entrar na MasterLeague</h1><p>' + t[2] + '</p></div>' +
      profileTabsHTML();
    if (ui.profile === 'treinador') {
      var team = currentTeam();
      if (team) {
        html += '<div class="card"><h2 style="margin-top:0">' + crestHTML(team) + esc(team.name) + '</h2>' +
          '<p class="muted small">Você já está identificado nesta equipe neste aparelho.</p>' +
          '<div class="btn-row"><button type="button" class="btn primary" data-action="go-team">Continuar para minha equipe</button>' +
          '<button type="button" class="btn ghost" data-action="team-logout">Trocar de equipe</button></div></div>';
      }
      html += trainerFormsHTML();
    } else if (ui.profile === 'administrador') {
      html += adminFormHTML();
    } else {
      var client = orgClient();
      var lockedClient = byId(state.clients, ui.orgClientId);
      if (lockedClient && lockedClient.active === false) {
        html += '<div class="alert locked">🔒 <strong>Acesso travado.</strong> A organização <strong>' +
          esc(lockedClient.name) + '</strong> está inativa no momento. Fale com a MKT Prosp para regularizar e liberar o acesso.</div>';
      }
      if (client) {
        html += '<div class="card"><h2 style="margin-top:0">Olá, ' + esc(client.name) + ' 👋</h2>' +
          '<p class="muted small">' + esc(ui.accountEmail || client.responsible || '') + '</p>' +
          '<div class="btn-row"><button type="button" class="btn primary" data-action="go-organizer">Continuar para minha área</button>' +
          '<button type="button" class="btn ghost" data-action="org-logout">Sair</button></div></div>';
      } else {
        html += authFormsHTML();
      }
    }
    return html + visitorLinkHTML() +
      '<p class="visitor-link"><button type="button" class="link-btn subtle" data-action="intro-replay">↺ Rever abertura</button></p></section>';
  }
  function renderHome() {
    if (ui.introStage === 'welcome') return renderWelcome();
    return renderCredentials();
  }


  /* Favoritos locais + rota própria da competição (visitante) */
  function favorites(){try{return JSON.parse(localStorage.getItem('ml-favorites')||'{"competitions":[],"teams":[]}')}catch(e){return{competitions:[],teams:[]}}}
  function toggleFavorite(kind,id){var f=favorites();f[kind]=f[kind]||[];var i=f[kind].indexOf(id);if(i>=0)f[kind].splice(i,1);else f[kind].push(id);try{localStorage.setItem('ml-favorites',JSON.stringify(f))}catch(e){}return i<0}
  function isFavorite(kind,id){return (favorites()[kind]||[]).indexOf(id)>=0}
  function compHash(id){return '#/competicao/'+encodeURIComponent(id)}
  function applyHashRoute(){
    var m=String(location.hash||'').match(/^#\/competicao\/(.+)$/);
    if(m){ui.view='publico';ui.publicRoute=true;ui.publicCompId=decodeURIComponent(m[1]);return true}
    if(location.hash==='#/competicoes'){ui.view='publico';ui.publicRoute=false;return true}
    ui.publicRoute=false;return false;
  }
  function matchTeams(m){return{home:byId(state.teams,m.homeId||m.homeTeamId),away:byId(state.teams,m.awayId||m.awayTeamId)}}
  function publicMatchCard(m,comp){
    var t=matchTeams(m),played=m.status==='ao-vivo'||m.status==='encerrado';
    var cd=matchCountdown(m);
    return '<article class="match game-match'+(m.status==='ao-vivo'?' is-live':'')+'">'+
    '<div class="match-top">'+(cd?'<span class="countdown">'+esc(cd)+'</span>':'')+'<span>🗓️ '+esc(matchWhen(m))+'</span><span>⏱️ '+esc(m.durationMin||40)+' min</span>'+
    (m.status==='ao-vivo'?'<span class="match-clock" data-clock data-started="'+esc(m.startedAt||'')+'">'+matchClock(m)+'</span>':'')+
    statusBadge(m.status)+(m.category?'<span class="badge">'+esc(m.category)+'</span>':'')+
    (m.stageLabel?'<span class="badge">'+esc(m.stageLabel)+'</span>':'')+'</div>'+
    '<div class="team-side">'+(t.home?crestButtonHTML(t.home,'crest-lg'):'<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>')+'<div class="team-name">'+esc(matchSideName(m,'home'))+'</div></div>'+
    '<div class="score">'+(played?(Number(m.homeScore)||0)+' × '+(Number(m.awayScore)||0):'×')+'</div>'+
    '<div class="team-side away">'+(t.away?crestButtonHTML(t.away,'crest-lg'):'<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>')+'<div class="team-name away">'+esc(matchSideName(m,'away'))+'</div></div>'+
    '<div class="meta">'+(comp?'<span>'+esc(comp.name)+'</span>':'')+(m.venue?'<span>📍 '+esc(m.venue)+'</span>':'')+
    (m.starPlayerId?'<span>⭐ Craque: '+esc(playerName(m.starPlayerId))+'</span>':'')+'</div></article>';
  }
  function liveAndNextHTML(){
    var live=state.matches.filter(function(m){return m.status==='ao-vivo'});
    var next=state.matches.filter(function(m){return m.status==='agendado'}).sort(function(a,b){return String(a.date||'9999').localeCompare(String(b.date||'9999'))}).slice(0,3);
    var html='';
    if(live.length)html+='<section class="live-strip"><h2><span class="live-dot"></span> AO VIVO agora</h2>'+live.map(function(m){return publicMatchCard(m,byId(state.competitions,m.competitionId))}).join('')+'</section>';
    if(next.length)html+='<section class="card next-games"><h2 style="margin-top:0">📅 Próximos jogos</h2>'+next.map(function(m){return publicMatchCard(m,byId(state.competitions,m.competitionId))}).join('')+'</section>';
    return html;
  }

  /* ================= Organograma: grupos + mata-mata =================
     Campo da competição (visitante e organizador): grupos com tabela e
     jogos, depois a chave do mata-mata mostrando quem disputa contra quem
     (placeholder 1º A / Vencedor QF1 até classificar). */
  function bracketMatchHTML(m, opts) {
    opts = opts || {};
    var played = m.status === 'ao-vivo' || m.status === 'encerrado';
    var winner = window.MLTournament ? window.MLTournament.winnerOf(m) : '';
    function side(sideName) {
      var team = matchSideTeam(m, sideName);
      var slot = sideName === 'home' ? m.homeSlot : m.awaySlot;
      var inner = (team ? crestHTML(team, 'crest-sm') : '<span class="slot-crest" aria-hidden="true">?</span>') +
        '<span class="bracket-team-name">' + esc(matchSideName(m, sideName)) +
        (team && slot ? '<small>' + esc(slot.label) + '</small>' : '') +
        (team && team.simulated ? '<small>simulação</small>' : '') + '</span>' +
        '<strong class="bracket-score">' + (played ? (Number(sideName === 'home' ? m.homeScore : m.awayScore) || 0) : '–') + '</strong>';
      var cls = 'bracket-side' + (winner && team && winner === team.id ? ' is-winner' : '') + (!team ? ' is-placeholder' : '');
      if (team && opts.clickable !== false) {
        return '<button type="button" class="' + cls + '" data-action="public-team-lineup" data-id="' + esc(team.id) +
          '" data-category="' + esc(team.category || m.category || '') + '" title="Ver escalação — ' + esc(team.name) + '">' + inner + '</button>';
      }
      return '<div class="' + cls + '">' + inner + '</div>';
    }
    return '<article class="bracket-match' + (m.status === 'ao-vivo' ? ' is-live' : '') + '">' +
      '<div class="bracket-match-head"><span>' + esc(m.bracketKey || m.stageLabel || '') + '</span>' +
      statusBadge(m.status) + '</div>' + side('home') + side('away') +
      '<p class="muted small bracket-when">🗓️ ' + esc(matchWhen(m)) + ' · ⏱️ ' + esc(m.durationMin || 40) + ' min' +
      (m.venue ? '<br>📍 ' + esc(m.venue) : '') +
      (m.starPlayerId ? '<br>⭐ Craque: ' + esc(playerName(m.starPlayerId)) : '') + '</p></article>';
  }
  function groupStandingsHTML(comp, category, group, qualifiers, opts) {
    opts = opts || {};
    var ids = window.MLTournament ? window.MLTournament.groupTeamIds(state.matches, category, group) : [];
    var rows = standings(comp.id, category).filter(function (r) { return ids.indexOf(r.team.id) >= 0; });
    var complete = window.MLTournament && window.MLTournament.groupComplete(
      state.matches.filter(function (m) { return m.competitionId === comp.id; }), category, group);
    if (!rows.length) return '<div class="empty">Sem equipes neste grupo.</div>';
    return '<div class="table-wrap"><table class="group-table"><thead><tr><th>#</th><th class="team">Equipe</th>' +
      '<th>Pts</th><th>J</th><th>V</th><th>SG</th></tr></thead><tbody>' +
      rows.map(function (r, i) {
        var qualified = i < qualifiers;
        return '<tr' + (qualified ? ' class="qualified"' : '') + '><td><span class="pos">' + (i + 1) + '</span></td>' +
          '<td class="team">' + (opts.clickable === false
            ? crestHTML(r.team) + esc(r.team.name)
            : '<button type="button" class="team-link" data-action="public-team-lineup" data-id="' + esc(r.team.id) +
              '" data-category="' + esc(r.team.category || category) + '">' + crestHTML(r.team) + esc(r.team.name) + '</button>') +
          (r.team.simulated ? ' <span class="badge">simulação</span>' : '') +
          (qualified ? ' <span class="badge ' + (complete ? 'ok' : 'warn') + '">' +
            (complete ? '✅ classificado' : 'classificando…') + '</span>' : '') +
          (r.live ? ' <span class="badge live">• ao vivo</span>' : '') + '</td>' +
          '<td><strong>' + r.pts + '</strong></td><td>' + r.played + '</td><td>' + r.wins + '</td>' +
          '<td>' + (r.gf - r.ga) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function organogramHTML(comp, category, opts) {
    opts = opts || {};
    var cats = compCategories(comp);
    var cat = category || cats[0] || '';
    var matches = state.matches.filter(function (m) {
      return m.competitionId === comp.id && (m.category || '') === cat;
    });
    var groupMatches = matches.filter(function (m) { return m.phase === 'grupos'; });
    var knockout = matches.filter(function (m) { return m.phase === 'mata-mata'; });
    var qualifiers = Number(comp.qualifiersPerGroup) || 2;
    var html = '<section class="organogram"><div class="card organogram-head"><h2 style="margin-top:0">🗂️ Organograma' +
      (cat ? ' — ' + esc(cat) : '') + '</h2>' +
      '<p class="muted small" style="margin:0">Fase de grupos (tabela e jogos de cada grupo) e depois o mata-mata: ' +
      'quem disputa contra quem nas quartas, semifinais e final. Os ' + qualifiers +
      ' primeiros de cada grupo classificam; enquanto o grupo não termina, a chave mostra <strong>1º A</strong>, <strong>2º B</strong>…</p>' +
      (comp.simulationNote ? '<p class="small"><span class="badge warn">Simulação</span> ' + esc(comp.simulationNote) + '</p>' : '') +
      '</div>';
    if (!groupMatches.length && !knockout.length) {
      return html + '<div class="card empty">Esta categoria ainda não tem grupos + mata-mata gerados.' +
        (opts.organizer ? ' Gere em <strong>Jogos → Gerar grupos + mata-mata</strong>.' : '') + '</div></section>';
    }
    var groups = [];
    groupMatches.forEach(function (m) { if (m.group && groups.indexOf(m.group) < 0) groups.push(m.group); });
    groups.sort();
    html += '<h2>🏟️ Fase de grupos</h2><div class="groups-grid">' + groups.map(function (group) {
      var games = groupMatches.filter(function (m) { return m.group === group; })
        .sort(function (a, b) { return (Number(a.round) || 0) - (Number(b.round) || 0) || String(a.date || '').localeCompare(String(b.date || '')); });
      return '<article class="card group-card"><h3 style="margin-top:0">Grupo ' + esc(group) + '</h3>' +
        groupStandingsHTML(comp, cat, group, qualifiers, opts) +
        '<h4>⚽ Jogos do Grupo ' + esc(group) + '</h4>' +
        games.map(function (m) { return bracketMatchHTML(m, opts); }).join('') + '</article>';
    }).join('') + '</div>';
    if (knockout.length) {
      var rounds = [];
      knockout.forEach(function (m) { if (rounds.indexOf(m.round) < 0) rounds.push(m.round); });
      rounds.sort(function (a, b) { return a - b; });
      var finalMatch = knockout.filter(function (m) { return m.bracketKey === 'F'; })[0];
      var championId = finalMatch && window.MLTournament ? window.MLTournament.winnerOf(finalMatch) : '';
      var champion = championId ? byId(state.teams, championId) : null;
      html += '<h2>🏆 Mata-mata — quem disputa contra quem</h2>' +
        (champion ? '<div class="alert ok champion-line">🏆 <strong>Campeão ' + esc(cat) + ':</strong> ' +
          crestHTML(champion) + '<strong>' + esc(champion.name) + '</strong></div>' : '') +
        '<div class="bracket">' + rounds.map(function (round) {
          var list = knockout.filter(function (m) { return m.round === round; });
          var title = String(list[0].stageLabel || 'Mata-mata').split(' · ')[0];
          return '<section class="bracket-round"><h3>' + esc(title) + '</h3>' +
            list.map(function (m) { return bracketMatchHTML(m, opts); }).join('') + '</section>';
        }).join('<div class="bracket-arrow" aria-hidden="true">➜</div>') + '</div>';
    }
    return html + '</section>';
  }

  function publicTeamsHTML(comp){
    var teams=compTeams(comp.id,ui.publicCategory);
    if(!teams.length)return '<div class="empty">Nenhuma equipe nesta categoria ainda.</div>';
    return '<div class="grid">'+teams.map(function(t){
      var players=state.players.filter(function(pl){return pl.teamId===t.id});
      var fav=isFavorite('teams',t.id);
      var row=standings(comp.id,t.category).filter(function(r){return r.team.id===t.id})[0];
      return '<article class="card team-public-card">'+crestButtonHTML(t,'crest-lg')+'<h3>'+esc(t.name)+(t.simulated?' <span class="badge">simulação</span>':'')+'</h3><p class="muted small">'+esc(t.category||'')+' · '+players.length+' atleta(s)'+(row&&row.played?' · '+row.pts+' pts':'')+'</p>'+
      formHTML(comp.id,t.id)+
      '<div class="btn-row"><button type="button" class="btn primary small-btn" data-action="team-profile" data-id="'+esc(t.id)+'">📊 Perfil da equipe</button>'+
      '<button type="button" class="btn small-btn" data-action="public-team-lineup" data-id="'+esc(t.id)+'">🏟️ Escalação</button>'+
      '<button type="button" class="btn small-btn" data-action="favorite-team" data-id="'+esc(t.id)+'" aria-pressed="'+fav+'">'+(fav?'⭐ Seguindo':'☆ Seguir equipe')+'</button></div></article>';
    }).join('')+'</div>';
  }
  function publicLineupHTML(comp){
    /* Escalação sempre de UMA equipe numa categoria: sem categoria escolhida,
       mostra o seletor por categoria (não despeja todos os times). */
    var cats=compCategories(comp);
    if(!ui.publicCategory){
      return '<div class="card"><h2 style="margin-top:0">🏟️ Escalação por equipe e categoria</h2>'+
        '<p class="muted small">Escolha a categoria e toque no escudo da equipe para ver só a escalação dela.</p>'+
        cats.map(function(cat){
          var list=compTeams(comp.id,cat);
          return '<h3>'+esc(cat)+'</h3><div class="lineup-picker">'+list.map(function(t){
            return '<button type="button" class="lineup-pick" data-action="public-team-lineup" data-id="'+esc(t.id)+
              '" data-category="'+esc(cat)+'">'+crestHTML(t,'crest-lg')+'<strong>'+esc(t.name)+'</strong>'+
              '<span class="muted small">'+esc(cat)+(t.simulated?' · simulação':'')+'</span></button>';
          }).join('')+'</div>';
        }).join('')+'</div>';
    }
    var teams=compTeams(comp.id,ui.publicCategory);
    var team=byId(teams,ui.publicTeamId)||teams[0];
    if(!team)return '<div class="empty">Nenhuma equipe nesta categoria para escalar ainda.</div>';
    ui.publicTeamId=team.id;
    var players=state.players.filter(function(pl){return pl.teamId===team.id&&(!pl.category||pl.category===team.category)});
    return '<div class="lineup-picker" role="group" aria-label="Equipes da categoria '+esc(ui.publicCategory)+'">'+
      teams.map(function(t){
        return '<button type="button" class="lineup-pick'+(t.id===team.id?' active':'')+'" data-action="public-team-lineup" data-id="'+esc(t.id)+
          '" data-category="'+esc(t.category||ui.publicCategory)+'" aria-current="'+(t.id===team.id)+'">'+
          crestHTML(t,'')+'<strong>'+esc(t.name)+'</strong><span class="muted small">'+esc(t.category||'')+'</span></button>';
      }).join('')+'</div>'+
      '<div class="card lineup-head"><h2 style="margin:0">'+crestHTML(team,'crest-lg')+' '+esc(team.name)+
      ' <span class="badge">'+esc(team.category||ui.publicCategory)+'</span>'+
      (team.simulated?' <span class="badge">simulação</span>':'')+'</h2>'+
      '<p class="muted small" style="margin:6px 0 0">Escalação só desta equipe nesta categoria.</p></div>'+
      courtHTML(team,players)+
      '<div class="card lineup-list"><h2 style="margin-top:0">👥 Elenco — '+esc(team.name)+' ('+esc(team.category||ui.publicCategory)+')</h2>'+
      (players.length?players.slice().sort(function(a,b){return(Number(a.number)||999)-(Number(b.number)||999)}).map(function(pl){
        return '<div class="lineup-row"><span class="shirt-num">'+esc(pl.number||'•')+'</span><strong>'+esc(pl.nickname||pl.name)+'</strong><span class="muted small">'+esc(pl.position||'Atleta')+(pl.category?' · '+esc(pl.category):'')+'</span></div>';
      }).join(''):'<div class="empty">Elenco ainda não preenchido.</div>')+'</div>';
  }
  function renderCompetitionPage(comp){
    var fav=isFavorite('competitions',comp.id);
    var html='<section class="comp-page"><div class="comp-page-top"><button type="button" class="btn small-btn game-back" data-action="public-back">← Competições</button>'+
      '<div class="btn-row" style="margin:0"><button type="button" class="btn small-btn" data-action="favorite-comp" data-id="'+esc(comp.id)+'" aria-pressed="'+fav+'">'+(fav?'⭐ Seguindo':'☆ Seguir competição')+'</button>'+
      '<button type="button" class="btn small-btn" data-action="share-comp" data-id="'+esc(comp.id)+'">🔗 Compartilhar</button></div></div>';
    html+=compHeaderHTML(comp,menuGridHTML(
      [['tabela','📊','Tabela'],['jogos','⚽','Jogos'],['organograma','🗂️','Organograma'],
       ['artilharia','👟','Artilharia'],['equipes','👕','Equipes'],['escalacao','🏟️','Escalação']],
      ui.publicTab,'public-tab','Menu da competição'));
    html+=liveAndNextHTMLFor(comp);
    html+=categoryChips(comp,ui.publicCategory,'public-category');
    if(ui.publicTab==='jogos')html+='<div class="card">'+matchesHTML(comp.id,ui.publicCategory)+'</div>';
    else if(ui.publicTab==='artilharia')html+='<div class="card">'+scorersHTML(comp.id,ui.publicCategory)+'</div>';
    else if(ui.publicTab==='equipes')html+=publicTeamsHTML(comp);
    else if(ui.publicTab==='escalacao')html+=publicLineupHTML(comp);
    else if(ui.publicTab==='organograma')html+=organogramHTML(comp,ui.publicCategory||compCategories(comp)[0]||'');
    else html+=standingsBlocksHTML(comp);
    html+=highlightsHTML(comp.id,ui.publicCategory);
    return html+'</section>';
  }
  /* Classificação: sem categoria escolhida, uma tabela por categoria
     (antes "Todas" misturava Sub-9 com Sub-15 numa tabela só). */
  function standingsBlocksHTML(comp){
    var cats=ui.publicCategory?[ui.publicCategory]:compCategories(comp);
    if(!cats.length)cats=[''];
    return cats.map(function(cat){
      return '<section class="card standings-card"><div class="card-head"><h2>📊 Classificação'+(cat?' <span class="badge">'+esc(cat)+'</span>':'')+'</h2>'+
        '<button type="button" class="btn small-btn" data-action="share-art" data-kind="table" data-id="'+esc(comp.id)+'" data-category="'+esc(cat)+'">🖼️ Gerar arte</button></div>'+
        standingsHTML(comp.id,cat)+'</section>';
    }).join('');
  }
  /* Perfil da equipe (painel lateral / folha de baixo no celular). */
  function teamProfileHTML(team){
    var comp=byId(state.competitions,team.competitionId);
    var table=comp?standings(comp.id,team.category):[];
    var pos=-1;table.forEach(function(r,i){if(r.team.id===team.id)pos=i});
    var row=pos>=0?table[pos]:null;
    var games=state.matches.filter(function(m){return m.competitionId===team.competitionId&&(m.homeId===team.id||m.awayId===team.id)});
    var past=games.filter(function(m){return m.status==='encerrado'}).sort(function(a,b){return String(b.date||'').localeCompare(String(a.date||''))});
    var next=games.filter(function(m){return m.status!=='encerrado'}).sort(function(a,b){return String(a.date||'9999').localeCompare(String(b.date||'9999'))});
    var goals={};state.events.forEach(function(e){if(e.teamId===team.id&&e.type==='gol'&&e.playerId)goals[e.playerId]=(goals[e.playerId]||0)+1});
    var top=Object.keys(goals).sort(function(a,b){return goals[b]-goals[a]}).slice(0,3);
    var players=state.players.filter(function(pl){return pl.teamId===team.id});
    var fav=isFavorite('teams',team.id);
    function line(m){
      var home=m.homeId===team.id,opp=byId(state.teams,home?m.awayId:m.homeId);
      var played=m.status==='encerrado'||m.status==='ao-vivo';
      var gf=Number(home?m.homeScore:m.awayScore)||0,ga=Number(home?m.awayScore:m.homeScore)||0;
      var r=m.status==='encerrado'?(gf>ga?'V':gf<ga?'D':'E'):'';
      return '<li class="sheet-game">'+(r?'<i class="form-'+r+'">'+r+'</i>':'<i class="form-N">'+(m.status==='ao-vivo'?'●':'·')+'</i>')+
        '<span class="sheet-opp">'+(opp?crestHTML(opp,'crest-sm'):'')+(home?'x ':'@ ')+esc(opp?opp.name:matchSideName(m,home?'away':'home'))+'</span>'+
        '<span class="sheet-score">'+(played?gf+' × '+ga:esc(matchWhen(m)))+'</span></li>';
    }
    var stats=row?[[row.pts,'Pontos'],[(pos+1)+'º','Posição'],[row.wins+'-'+row.draws+'-'+row.losses,'V-E-D'],[row.gf+':'+row.ga,'Gols']]:[];
    return '<div class="sheet-backdrop" data-action="team-profile-close"></div>'+
      '<aside class="team-sheet" role="dialog" aria-modal="true" aria-label="Perfil da equipe '+esc(team.name)+'">'+
      '<button type="button" class="sheet-close" data-action="team-profile-close" aria-label="Fechar perfil">'+(window.MLIcons?window.MLIcons.svg('close'):'×')+'</button>'+
      '<header class="sheet-head">'+crestHTML(team,'crest-lg')+'<div><h2>'+esc(team.name)+'</h2>'+
      '<p class="muted small">'+[team.category,comp&&comp.name,team.coach?'Técnico: '+team.coach:''].filter(Boolean).map(esc).join(' · ')+'</p>'+
      (team.simulated?'<span class="badge">simulação</span>':'')+'</div></header>'+
      (stats.length?'<div class="stat-strip compact">'+stats.map(function(x){return '<div class="stat-cell"><strong>'+esc(x[0])+'</strong><span>'+x[1]+'</span></div>'}).join('')+'</div>':'')+
      (comp?'<h3>Últimos jogos</h3>'+formHTML(comp.id,team.id):'')+
      (next.length?'<h3>Próximos</h3><ul class="sheet-games">'+next.slice(0,3).map(line).join('')+'</ul>':'')+
      (past.length?'<h3>Resultados</h3><ul class="sheet-games">'+past.slice(0,5).map(line).join('')+'</ul>':'')+
      (top.length?'<h3>Artilheiros da equipe</h3><ul class="sheet-games">'+top.map(function(id){return '<li class="sheet-game"><i class="form-N">'+goals[id]+'</i><span class="sheet-opp">'+esc(playerName(id))+'</span><span class="sheet-score">'+(goals[id]>1?'gols':'gol')+'</span></li>'}).join('')+'</ul>':'')+
      '<p class="muted small">'+players.length+' atleta(s) inscrito(s)</p>'+
      '<div class="btn-row"><button type="button" class="btn primary" data-action="public-team-lineup" data-id="'+esc(team.id)+'" data-category="'+esc(team.category||'')+'">🏟️ Ver escalação</button>'+
      '<button type="button" class="btn" data-action="favorite-team" data-id="'+esc(team.id)+'" aria-pressed="'+fav+'">'+(fav?'⭐ Seguindo':'☆ Seguir equipe')+'</button></div>'+
      '</aside>';
  }
  function liveAndNextHTMLFor(comp){
    var live=state.matches.filter(function(m){return m.competitionId===comp.id&&m.status==='ao-vivo'});
    var next=state.matches.filter(function(m){return m.competitionId===comp.id&&m.status==='agendado'}).sort(function(a,b){return String(a.date||'9999').localeCompare(String(b.date||'9999'))}).slice(0,2);
    var html='';
    if(live.length)html+='<section class="live-strip"><h2><span class="live-dot"></span> AO VIVO</h2>'+live.map(function(m){return publicMatchCard(m,null)}).join('')+'</section>';
    if(next.length)html+='<section class="card next-games"><h2 style="margin-top:0">📅 Próximos jogos</h2>'+next.map(function(m){return publicMatchCard(m,null)}).join('')+'</section>';
    return html;
  }

  /* ================= Área pública ================= */
  function renderPublic() {
    var comps = state.competitions.filter(function (c) { return c.public !== false; });
    if (ui.publicRoute) {
      var routed = byId(comps, ui.publicCompId);
      if (routed) return renderCompetitionPage(routed);
    }
    var q = ui.publicSearch.trim().toLowerCase();
    var visible = comps.filter(function(c){
      if(!q)return true;
      var teams=compTeams(c.id).map(function(t){return t.name}).join(' ');
      return (c.name+' '+(c.modality||'')+' '+(c.venue||'')+' '+(c.organizerName||'')+' '+(c.organizerContact||'')+' '+compCategories(c).join(' ')+' '+teams).toLowerCase().indexOf(q)>=0;
    });
    var html = '<div class="hero stadium-hero">' + (comps[0]?crestWallHTML(comps[0].id):'') +
      '<div class="hero-content"><p class="ml-kicker">● MasterLeague ao vivo</p><h1>🏆 Competições</h1>' +
      '<p>Escolha uma competição para abrir a página dela: tabela, jogos, artilharia, equipes e escalação.</p>'+
      '<div class="game-menu" aria-hidden="true"><span>▶ Tabela</span><span>Jogos</span><span>Artilharia</span><span>Escalação</span></div></div></div>';
    html += liveAndNextHTML();
    html += '<div class="card search-card"><label for="publicSearch">🔎 Buscar competição, equipe ou local</label>'+
      '<input id="publicSearch" type="text" data-input="public-search" placeholder="Ex.: Liga Prime, Alleanza, Stochero" value="'+esc(ui.publicSearch)+'"></div>';
    if (!comps.length) return html + '<div class="card empty">Nenhuma competição pública no momento. Volte em breve!</div>';
    if (!visible.length) return html + '<div class="card empty">Nada encontrado para “'+esc(ui.publicSearch)+'”.</div>';
    html += '<div class="grid">' + visible.map(function (c) {
      var live = state.matches.some(function (m) { return m.competitionId === c.id && m.status === 'ao-vivo'; });
      var fav=isFavorite('competitions',c.id);
      return '<article class="card comp-card game-card' + (c.coverPhoto ? ' has-cover' : '') + '"' + coverStyle(c) + '>' +
        '<button type="button" class="comp-open" data-action="public-open" data-id="' + esc(c.id) + '">' +
        '<h3>' + esc(c.name) + (live ? ' <span class="badge live">● AO VIVO</span>' : '') + '</h3>' +
        '<p class="muted small" style="margin:0">' + [c.modality, c.venue, compCategories(c).join(' · ')].filter(Boolean).map(esc).join(' · ') + '</p>' +
        '<div class="hero-crests">' + compTeams(c.id).slice(0,6).map(function(t){return crestHTML(t,'')}).join('') + '</div>' +
        '<p class="small" style="margin:8px 0 0">' + compTeams(c.id).length + ' equipe(s) · ' +
        state.matches.filter(function (m) { return m.competitionId === c.id; }).length + ' jogo(s) · <strong>Abrir página →</strong></p></button>'+
        '<button type="button" class="btn small-btn" data-action="favorite-comp" data-id="'+esc(c.id)+'" aria-pressed="'+fav+'">'+(fav?'⭐ Seguindo':'☆ Seguir')+'</button></article>';
    }).join('') + '</div>';
    return html;
  }

  /* ================= Organizador ================= */
  function orgClient() {
    var client = byId(state.clients, ui.orgClientId);
    if (client && client.active === false) return null; // travado não opera
    return client;
  }
  function renderOrganizer() {
    var client = orgClient();
    if (!client) {
      var locked = ui.lockedClientName ||
        (byId(state.clients, ui.orgClientId) && byId(state.clients, ui.orgClientId).active === false
          ? byId(state.clients, ui.orgClientId).name : '');
      return '<div class="hero"><h1>🗂️ Área do organizador</h1>' +
        '<p>Entre com e-mail e senha. No primeiro acesso, crie sua conta com o código de ativação entregue após a compra.</p></div>' +
        (locked ? '<div class="alert locked">🔒 <strong>Acesso travado.</strong> A organização <strong>' + esc(locked) +
          '</strong> está inativa no momento e não pode operar a plataforma. Fale com a MKT Prosp para regularizar e liberar o acesso.</div>' : '') +
        authFormsHTML();
    }
    var comps = clientCompetitions(client.id);
    var comp = byId(comps, ui.orgCompId) || comps[0] || null;
    if (comp) ui.orgCompId = comp.id;
    var tabs = [['competicoes', '🏆', 'Competições'], ['equipes', '👕', 'Equipes'], ['escolas', '🏫', 'Escolas'],
      ['jogos', '⚽', 'Jogos'], ['organograma', '🗂️', 'Organograma'], ['atletas', '🧑', 'Atletas'],
      ['documentos', '🪪', 'Documentos'], ['carteirinhas', '🎫', 'Carteirinhas']];
    var html = '<div class="hero"><h1>Olá, ' + esc(client.name) + ' 👋</h1>' +
      '<p>' + [client.responsible ? 'Responsável: ' + client.responsible : '', client.contact]
        .filter(Boolean).map(esc).join(' · ') + '</p>' +
      '<div class="btn-row"><button type="button" class="btn small-btn" data-action="org-logout">Sair</button></div></div>';
    /* Card da competição: seletor + menu fixo em grade no topo, tudo
       visível sem rolar de lado; foto de capa fraca de fundo. */
    html += '<section class="card comp-control' + (comp && comp.coverPhoto ? ' has-cover' : '') + '"' +
      (comp ? coverStyle(comp) : '') + '>';
    if (comps.length) {
      html += '<div class="comp-control-head"><div class="comp-control-title">' +
        '<small>Competição atual</small><strong>' + esc(comp ? comp.name : '') + '</strong></div>' +
        '<label class="comp-select-wrap"><span class="sr-only">Trocar de competição</span>' +
        '<select id="orgCompSelect" data-change="org-comp" aria-label="Trocar de competição">' +
        comps.map(function (c) {
          return '<option value="' + esc(c.id) + '"' + (comp && c.id === comp.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
        }).join('') + '</select></label></div>';
    }
    html += menuGridHTML(tabs, ui.orgTab, 'org-tab', 'Menu do organizador') + '</section>';
    if (ui.orgTab !== 'competicoes' && ui.orgTab !== 'escolas' && !comp) {
      return html + '<div class="card empty">Crie primeiro uma competição na aba <strong>Competições</strong>.</div>';
    }
    if (ui.orgTab === 'competicoes') html += orgCompetitionsHTML(client, comps);
    else if (ui.orgTab === 'equipes') html += orgTeamsHTML(client, comp);
    else if (ui.orgTab === 'escolas') html += orgSchoolsHTML(client);
    else if (ui.orgTab === 'jogos') html += orgMatchesHTML(client, comp);
    else if (ui.orgTab === 'organograma') {
      if (!ui.orgCategory) ui.orgCategory = compCategories(comp)[0] || '';
      html += categoryChips(comp, ui.orgCategory, 'org-category');
      html += organogramHTML(comp, ui.orgCategory, { organizer: true, clickable: false });
    }
    else if (ui.orgTab === 'atletas') html += orgPlayersHTML(client, comp);
    else if (ui.orgTab === 'documentos') html += orgDocumentsHTML(client, comp);
    else if (ui.orgTab === 'carteirinhas') html += orgCardsHTML(client, comp);
    return html;
  }

  function orgCompetitionsHTML(client, comps) {
    var editing = byId(comps, ui.editCompId);
    var c = editing || {};
    var html = '<div class="card"><h2 style="margin-top:0">' + (editing ? '✏️ Editar competição' : '➕ Nova competição') + '</h2>' +
      '<form data-form="comp-save"><input type="hidden" name="id" value="' + esc(c.id || '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label>Nome <span class="req">*</span></label><input name="name" type="text" required value="' + esc(c.name || '') + '" placeholder="Ex.: Copa Escolar de Futsal"></div>' +
      '<div class="field"><label>Modalidade</label><input name="modality" type="text" value="' + esc(c.modality || '') + '" placeholder="Ex.: Futsal"></div>' +
      '<div class="field full"><label>Categorias (separadas por vírgula)</label><input name="categories" type="text" value="' +
        esc((c.categories || []).join(', ')) + '" placeholder="Ex.: Sub-9, Sub-11, Sub-13"></div>' +
      '<div class="field"><label>Data de início</label><input name="startDate" type="date" value="' + esc(String(c.startDate || '').slice(0, 10)) + '"></div>' +
      '<div class="field"><label>Ano da competição (regra de idade)</label><input name="seasonYear" type="number" min="2000" max="2100" value="' + esc(c.seasonYear || '') + '" placeholder="Padrão: ano do início"></div>' +
      '<div class="field"><label>Local</label><input name="venue" type="text" value="' + esc(c.venue || '') + '" placeholder="Quadra / ginásio"></div>' +
      '<div class="field"><label>Formato</label><select name="format">' +
        ['Todos contra todos', 'Todos contra todos + mata-mata', 'Grupos + mata-mata', 'Mata-mata', 'Pontos corridos'].map(function (f) {
          return '<option' + (c.format === f ? ' selected' : '') + '>' + f + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label>Vagas (equipes)</label><input name="slots" type="number" min="0" value="' + esc(c.slots || '') + '"></div>' +
      '<div class="field"><label>Limite de atletas por equipe</label><input name="maxPlayersPerTeam" type="number" min="1" max="99" step="1" value="' + esc(rosterLimit(c)) + '">' +
      '<span class="muted small">Padrão: 15. Ao atingir, equipe e organizador não conseguem cadastrar outro atleta nessa equipe.</span></div>' +
      '<div class="field"><label>Grupos (formato grupos + mata-mata)</label><input name="groupCount" type="number" min="2" max="8" value="' + esc(c.groupCount || 4) + '"></div>' +
      '<div class="field"><label>Classificados por grupo</label><select name="qualifiersPerGroup">' +
        [1, 2, 4].map(function (q) { return '<option value="' + q + '"' + (Number(c.qualifiersPerGroup || 2) === q ? ' selected' : '') + '>' + q + ' por grupo</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>Status</label><select name="status">' +
        [['inscricoes', 'Inscrições abertas'], ['em-andamento', 'Em andamento'], ['encerrada', 'Encerrada']].map(function (s) {
          return '<option value="' + s[0] + '"' + (c.status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field full"><label>Foto de capa da competição (fundo dos cards)</label>' +
      (c.coverPhoto ? '<img class="cover-preview" src="' + esc(c.coverPhoto) + '" alt="Foto de capa atual">' : '') +
      '<input name="coverFile" type="file" accept="image/*">' +
      '<p class="muted small" style="margin:6px 0 0">Aparece fraquinha de fundo, sem cobrir o texto. ' +
      'A foto é comprimida antes de salvar.</p>' +
      (c.coverPhoto ? '<label class="check"><input type="checkbox" name="coverRemove" value="1"> Remover foto de capa</label>' : '') +
      '</div></div><label class="check"><input type="checkbox" name="public" value="1"' + (c.public !== false ? ' checked' : '') +
      '> Visível na área pública</label>' +
      '<div class="btn-row"><button class="btn primary" type="submit">' + (editing ? 'Salvar alterações' : 'Criar competição') + '</button>' +
      (editing ? '<button class="btn ghost" type="button" data-action="comp-edit-cancel">Cancelar</button>' : '') +
      '</div></form></div>';
    html += '<h2>Minhas competições (' + comps.length + ')</h2>';
    if (!comps.length) html += '<div class="card empty">Nenhuma competição criada ainda.</div>';
    html += comps.map(function (comp) {
      return '<div class="card org-comp-card' + (comp.coverPhoto ? ' has-cover' : '') + '"' + coverStyle(comp) +
        '><h3 style="margin-top:0">' + esc(comp.name) + ' ' +
        (comp.public === false ? '<span class="badge warn">Oculta do público</span>' : '<span class="badge ok">Pública</span>') + '</h3>' +
        '<p class="muted small">' + [comp.modality, comp.venue, comp.format,
          compCategories(comp).join(' · '), compTeams(comp.id).length + ' equipe(s)']
          .filter(Boolean).map(esc).join(' · ') + '</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn small-btn" data-action="comp-use" data-id="' + esc(comp.id) + '">Gerenciar</button>' +
        '<button type="button" class="btn small-btn" data-action="comp-edit" data-id="' + esc(comp.id) + '">Editar</button>' +
        '<button type="button" class="btn small-btn danger" data-action="comp-delete" data-id="' + esc(comp.id) + '">Excluir</button>' +
        '</div></div>';
    }).join('');
    return html;
  }

  function teamLink(team) {
    return location.origin + location.pathname + '?elenco=' + encodeURIComponent(team.accessCode || '');
  }
  function teamCodeText(team) {
    return 'Olá! Código do elenco da equipe ' + team.name + (team.category ? ' (' + team.category + ')' : '') +
      ' na MasterLeague: ' + team.accessCode + '\nLink direto: ' + teamLink(team);
  }
  function orgTeamsHTML(client, comp) {
    var allTeams = compTeams(comp.id);
    var catsAll = compCategories(comp);
    if (catsAll.length && catsAll.indexOf(ui.orgTeamCategory) < 0) ui.orgTeamCategory = catsAll[0];
    var teams = ui.orgTeamCategory ? allTeams.filter(function (t) { return t.category === ui.orgTeamCategory; }) : allTeams;
    var schools = state.schools.filter(function (s) { return s.clientId === client.id; });
    var editing = byId(allTeams, ui.editTeamId);
    var t = editing || { category: ui.orgTeamCategory || '' };
    var cats = compCategories(comp);
    var html = '<div class="card"><h2 style="margin-top:0">' + (editing ? '✏️ Editar equipe' : '➕ Nova equipe') + '</h2>' +
      '<form data-form="team-save"><input type="hidden" name="id" value="' + esc(t.id || '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label>Nome da equipe <span class="req">*</span></label><input name="name" type="text" required value="' + esc(t.name || '') + '"></div>' +
      '<div class="field"><label>Categoria</label>' +
        (cats.length
          ? '<select name="category"><option value="">— selecione —</option>' + cats.map(function (cat) {
              return '<option' + (t.category === cat ? ' selected' : '') + '>' + esc(cat) + '</option>';
            }).join('') + '</select>'
          : '<input name="category" type="text" value="' + esc(t.category || '') + '" placeholder="Cadastre categorias na competição">') +
      '</div>' +
      '<div class="field"><label>Escola (reaproveita o logo)</label><select name="schoolId"><option value="">— sem escola —</option>' +
        schools.map(function (s) {
          return '<option value="' + esc(s.id) + '"' + (t.schoolId === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label>Status</label><select name="status">' +
        [['confirmada', 'Confirmada'], ['pendente', 'Pendente'], ['desistente', 'Desistente']].map(function (s) {
          return '<option value="' + s[0] + '"' + (t.status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label>Logo da equipe</label><select name="logoMode">' +
        [['auto', 'Automática: logo enviada ou da escola'], ['gerado', 'Escudo generalizado (gerado pelo nome)'], ['enviado', 'Logo enviada por mim']]
          .map(function (o) { return '<option value="' + o[0] + '"' + ((t.logoMode || 'auto') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select><input name="logoFile" type="file" accept="image/*" aria-label="Enviar logo da equipe">' +
        '<span class="muted small">Sem logo, entra o escudo generalizado com as iniciais.</span></div>' +
      '</div><label class="check"><input type="checkbox" name="rosterOpen" value="1"' + (t.rosterOpen !== false ? ' checked' : '') +
      '> Elenco aberto para preenchimento pela equipe</label>' +
      '<p class="muted small roster-help">🔒 <strong>Fechar o elenco</strong> significa que a equipe não consegue adicionar nem editar atletas até o organizador reabrir. Ela continua podendo consultar tabela, jogos e artilharia.</p>' +
      '<div class="btn-row"><button class="btn primary" type="submit">' + (editing ? 'Salvar equipe' : 'Criar equipe e gerar código') + '</button>' +
      (editing ? '<button class="btn ghost" type="button" data-action="team-edit-cancel">Cancelar</button>' : '') +
      '</div></form></div>';
    html += '<h2>Gerenciamento por categoria</h2><div class="category-menu" role="group" aria-label="Categorias da competição">' +
      catsAll.map(function (cat) {
        var list = allTeams.filter(function (t) { return t.category === cat; });
        var activeCount = list.filter(teamActive).length;
        return '<button type="button" class="category-menu-item' + (ui.orgTeamCategory === cat ? ' active' : '') +
          '" data-action="org-team-category" data-category="' + esc(cat) + '" aria-current="' + (ui.orgTeamCategory === cat) + '">' +
          '<strong>' + esc(cat) + '</strong><span>' + list.length + ' escola(s)/equipe(s) · ' + activeCount + ' ativa(s)</span></button>';
      }).join('') + '</div>';
    html += '<h2>' + esc(ui.orgTeamCategory || 'Equipes') + ' — escolas e equipes (' + teams.length + ')</h2>';
    if (!teams.length) html += '<div class="card empty">Nenhuma equipe ainda. Crie a primeira acima.</div>';
    html += teams.map(function (team) {
      var players = state.players.filter(function (p) { return p.teamId === team.id; }).length;
      return '<div class="card team-manage-card' + (teamActive(team) ? '' : ' is-inactive') + '"><h3 style="margin-top:0">' +
        crestHTML(team, 'crest-sm') + esc(team.name) + ' ' +
        '<span class="badge">' + esc(team.category || 'Sem categoria') + '</span> ' +
        (team.rosterOpen === false ? '<span class="badge bad">Elenco fechado</span>' : '<span class="badge ok">Elenco aberto</span>') + ' ' +
        (teamActive(team) ? '<span class="badge ok">✅ Ativa na competição</span>' : '<span class="badge bad">⛔ Inativa na competição</span>') + '</h3>' +
        '<p class="small muted">' + rosterCounterHTML(comp, team.id) +
        (team.schoolId && byId(state.schools, team.schoolId) ? ' · ' + esc(byId(state.schools, team.schoolId).name) : '') + '</p>' +
        rosterLimitAlertHTML(comp, team) +
        '<p class="muted small roster-help">' + (team.rosterOpen === false
          ? '🔒 Elenco fechado: a equipe não adiciona nem edita atletas até você reabrir.'
          : 'Fechar o elenco impede a equipe de adicionar ou editar atletas até você reabrir.') + '</p>' +
        '<p class="small" style="margin-bottom:4px">Código do elenco (oculto por segurança):</p>' +
        '<div class="code-box code-secret"><span aria-label="' + (ui.revealedTeamCodes[team.id] ? 'Código visível' : 'Código oculto') + '">' +
          esc(ui.revealedTeamCodes[team.id] ? (team.accessCode || '—') : '••••••') + '</span>' +
          '<button type="button" class="btn small-btn code-eye" data-action="team-toggle-code" data-id="' + esc(team.id) +
          '" aria-pressed="' + !!ui.revealedTeamCodes[team.id] + '" aria-label="' +
          (ui.revealedTeamCodes[team.id] ? 'Ocultar código do elenco' : 'Mostrar código do elenco') + '">' +
          (ui.revealedTeamCodes[team.id] ? '🙈 Ocultar' : '👁️ Mostrar') + '</button></div>' +
        '<p class="small muted" style="word-break:break-all">' +
          (ui.revealedTeamCodes[team.id] ? 'Link direto: ' + esc(teamLink(team)) : 'Link direto oculto junto com o código. Use Mostrar, Copiar ou Enviar.') + '</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn small-btn" data-action="team-copy" data-id="' + esc(team.id) + '">📋 Copiar código + link</button>' +
        '<a class="btn small-btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(teamCodeText(team)) + '">💬 Enviar código no WhatsApp</a>' +
        '<button type="button" class="btn small-btn" data-action="team-share-code" data-id="' + esc(team.id) + '">📤 Compartilhar código</button>' +
        '<button type="button" class="btn small-btn' + (teamActive(team) ? ' danger' : ' primary') + '" data-action="team-toggle-active" data-id="' + esc(team.id) + '">' +
          (teamActive(team) ? 'Desativar na competição' : 'Ativar na competição') + '</button>' +
        '<button type="button" class="btn small-btn" data-action="team-toggle-roster" data-id="' + esc(team.id) + '" ' +
          'title="' + (team.rosterOpen === false ? 'Reabre para a equipe adicionar e editar atletas' : 'A equipe não poderá adicionar nem editar atletas até o organizador reabrir') + '" ' +
          'aria-label="' + (team.rosterOpen === false ? 'Abrir elenco para a equipe adicionar e editar atletas' : 'Fechar elenco: a equipe não poderá adicionar nem editar atletas até o organizador reabrir') + '">' +
          (team.rosterOpen === false ? 'Abrir elenco' : 'Fechar elenco') + '</button>' +
        '<button type="button" class="btn small-btn" data-action="team-regen" data-id="' + esc(team.id) + '">Novo código</button>' +
        '<button type="button" class="btn small-btn" data-action="team-edit" data-id="' + esc(team.id) + '">Editar</button>' +
        '<button type="button" class="btn small-btn danger" data-action="team-delete" data-id="' + esc(team.id) + '">Excluir</button>' +
        '</div></div>';
    }).join('');
    return html;
  }

  function orgSchoolsHTML(client) {
    var schools = state.schools.filter(function (s) { return s.clientId === client.id; });
    var editing = byId(schools, ui.editSchoolId);
    var s = editing || {};
    var html = '<div class="card"><h2 style="margin-top:0">' + (editing ? '✏️ Editar escola' : '➕ Nova escola') + '</h2>' +
      '<p class="muted small">Cadastre a escola uma vez: o logo é reaproveitado em todas as equipes dela, em qualquer competição sua.</p>' +
      '<form data-form="school-save"><input type="hidden" name="id" value="' + esc(s.id || '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label>Nome da escola <span class="req">*</span></label><input name="name" type="text" required value="' + esc(s.name || '') + '"></div>' +
      '<div class="field"><label>Logo da escola</label><select name="logoMode">' +
        [['auto', 'Automática: logo enviada'], ['gerado', 'Escudo generalizado (gerado pelo nome)'], ['enviado', 'Logo enviada por mim']]
          .map(function (o) { return '<option value="' + o[0] + '"' + ((s.logoMode || 'auto') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select><input name="logoFile" type="file" accept="image/*" aria-label="Enviar logo da escola">' +
        '<span class="muted small">Sem logo, as equipes usam o escudo generalizado da escola.</span></div>' +
      '</div>' + (s.logo && s.logoMode !== 'gerado' ? '<img class="logo-lg" src="' + esc(s.logo) + '" alt="Logo atual">' : '') +
      '<div class="btn-row"><button class="btn primary" type="submit">' + (editing ? 'Salvar escola' : 'Cadastrar escola') + '</button>' +
      (editing ? '<button class="btn ghost" type="button" data-action="school-edit-cancel">Cancelar</button>' : '') +
      '</div></form></div>';
    html += '<h2>Escolas cadastradas (' + schools.length + ')</h2>';
    if (!schools.length) html += '<div class="card empty">Nenhuma escola cadastrada ainda.</div>';
    html += '<div class="grid">' + schools.map(function (school) {
      var count = state.teams.filter(function (t) { return t.schoolId === school.id; }).length;
      return '<div class="card">' +
        crestHTML({ name: school.name, logo: school.logoMode === 'gerado' ? '' : (school.logo || school.logoUrl || '') }, 'crest-lg') +
        '<h3>' + esc(school.name) + '</h3><p class="muted small">' + count + ' equipe(s) usando esta escola</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn small-btn" data-action="school-edit" data-id="' + esc(school.id) + '">Editar</button>' +
        '<button type="button" class="btn small-btn danger" data-action="school-delete" data-id="' + esc(school.id) + '">Excluir</button>' +
        '</div></div>';
    }).join('') + '</div>';
    return html;
  }

  function teamOptions(teams, selected, comp) {
    return teams.map(function (t) {
      var r = rosterStatus(comp || byId(state.competitions, t.competitionId), t.id);
      return '<option value="' + esc(t.id) + '"' + (selected === t.id ? ' selected' : '') + '>' +
        esc(t.name) + (t.category ? ' (' + esc(t.category) + ')' : '') +
        ' — ' + r.count + '/' + r.limit + ' atletas' + (r.full ? ' · limite atingido' : '') + '</option>';
    }).join('');
  }
  function lineupQuickHTML(team, live) {
    if (!team) return '<div class="lineup-col"><div class="empty">Equipe</div></div>';
    var players = state.players.filter(function (pl) { return pl.teamId === team.id; })
      .sort(function (a, b) {
        var order = { titular: 0, definir: 1, reserva: 2 };
        return (order[a.lineup || 'definir'] - order[b.lineup || 'definir']) ||
          (Number(a.number) || 99) - (Number(b.number) || 99);
      });
    var counts = {};
    state.events.filter(function (e) { return e.matchId === live.id; }).forEach(function (e) {
      counts[e.playerId] = counts[e.playerId] || {};
      counts[e.playerId][e.type] = (counts[e.playerId][e.type] || 0) + 1;
    });
    function playerButton(pl) {
      var c = counts[pl.id] || {};
      var marks = (c.gol ? ' ⚽' + c.gol : '') + (c.amarelo ? ' 🟨' : '') +
        (c.vermelho ? ' 🟥' : '') + (c.falta ? ' ✋' + c.falta : '') +
        (live.starPlayerId === pl.id ? ' ⭐' : '');
      var role = pl.lineup === 'reserva' ? 'Reserva' : pl.lineup === 'titular' ? 'Titular' : 'A definir';
      return '<button type="button" class="player-quick game-player' + (live.starPlayerId === pl.id ? ' is-star' : '') +
        '" data-action="quick-event" data-id="' + esc(pl.id) + '" data-team="' + esc(team.id) +
        '" aria-label="Registrar lance para ' + esc(pl.nickname || pl.name) + ', ' + role.toLowerCase() + '">' +
        '<span class="player-num">' + esc(pl.number || '–') + '</span>' +
        '<span class="player-quick-name">' + esc(pl.nickname || pl.name) +
        '<small>' + esc(pl.position || 'Atleta') + ' · ' + role + '</small></span>' +
        '<span class="player-marks">' + marks + '</span></button>';
    }
    function section(label, list) {
      if (!list.length) return '';
      return '<div class="lineup-section"><h5>' + label + ' (' + list.length + ')</h5>' +
        list.map(playerButton).join('') + '</div>';
    }
    var starters = players.filter(function (pl) { return pl.lineup === 'titular'; });
    var reserves = players.filter(function (pl) { return pl.lineup === 'reserva'; });
    var undefined_ = players.filter(function (pl) { return !pl.lineup || pl.lineup === 'definir'; });
    // Sem marcação nenhuma, os 5 primeiros são a prévia de titulares e o
    // restante continua visível/clicável como banco — ninguém some.
    if (!starters.length && players.length) {
      starters = players.slice(0, 5);
      reserves = players.slice(5);
      undefined_ = [];
    }
    return '<div class="lineup-col"><h4>' + crestHTML(team, 'crest-sm') + esc(team.name) +
      ' <span class="badge">' + players.length + ' atletas</span></h4>' +
      (players.length
        ? section('▶ Titulares', starters) + section('🪑 Reservas — também registram lance', reserves) +
          section('❓ A definir', undefined_)
        : '<div class="empty">Elenco vazio. Cadastre os atletas para lançar em um clique.</div>') + '</div>';
  }
  function orgMatchesHTML(client, comp) {
    var teams = compTeams(comp.id);
    var cats = compCategories(comp);
    var matches = state.matches.filter(function (m) { return m.competitionId === comp.id; });
    var editing = byId(matches, ui.editMatchId);
    var m = editing || {};
    var live = byId(matches, ui.liveMatchId) || matches.filter(function (x) { return x.status === 'ao-vivo'; })[0] || null;
    var html = '';

    /* Tabela automática */
    html += '<div class="card"><h2 style="margin-top:0">🔁 Gerar tabela automática</h2>' +
      '<p class="muted small">Todos contra todos por categoria. Gerar de novo substitui os jogos da categoria escolhida (e os eventos deles).</p>' +
      '<form data-form="generate-fixtures"><div class="form-grid">' +
      '<div class="field"><label>Categoria</label><select name="category">' +
        (cats.length ? cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('')
                     : '<option value="">Todas as equipes</option>') + '</select></div>' +
      '<div class="field"><label>Turnos</label><select name="legs">' +
        '<option value="1">Turno único (só ida)</option><option value="2">Ida e volta</option></select></div>' +
      '<div class="field"><label>Local padrão</label><input name="venue" type="text" value="' + esc(comp.venue || '') + '"></div>' +
      '<div class="field"><label>Duração do jogo (min)</label><input name="durationMin" type="number" min="1" max="200" value="40"></div>' +
      '</div><button class="btn primary" type="submit">Gerar jogos</button></form></div>';

    /* Grupos + mata-mata (gerador reutilizável shared/tournament.js) */
    html += '<div class="card"><h2 style="margin-top:0">🗂️ Gerar grupos + mata-mata</h2>' +
      '<p class="muted small">Divide as equipes ativas da categoria nos grupos, gera os jogos entre elas e a chave ' +
      'do mata-mata (quartas, semifinais e final) com placeholder <strong>1º A</strong>, <strong>2º B</strong>… ' +
      'O classificado entra sozinho quando o grupo termina. Gerar de novo substitui os jogos da categoria.</p>' +
      '<form data-form="generate-groups-knockout"><div class="form-grid">' +
      '<div class="field"><label>Categoria</label><select name="category">' +
        (cats.length ? cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('')
                     : '<option value="">Todas as equipes</option>') + '</select></div>' +
      '<div class="field"><label>Número de grupos</label><input name="groupCount" type="number" min="2" max="8" value="' + esc(comp.groupCount || 4) + '"></div>' +
      '<div class="field"><label>Classificados por grupo</label><select name="qualifiersPerGroup">' +
        [1, 2, 4].map(function (q) { return '<option value="' + q + '"' + (Number(comp.qualifiersPerGroup || 2) === q ? ' selected' : '') + '>' + q + ' por grupo</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Data do primeiro jogo</label><input name="startDate" type="date" value="' + esc(String(comp.startDate || '').slice(0, 10)) + '"></div>' +
      '<div class="field"><label>Local padrão</label><input name="venue" type="text" value="' + esc(comp.venue || '') + '"></div>' +
      '<div class="field"><label>Duração do jogo (min)</label><input name="durationMin" type="number" min="1" max="200" value="40"></div>' +
      '</div><button class="btn primary" type="submit">Gerar grupos + mata-mata</button></form></div>';

    /* Jogo manual */
    html += '<div class="card"><h2 style="margin-top:0">' + (editing ? '✏️ Editar jogo' : '➕ Jogo manual') + '</h2>' +
      (teams.length < 2 ? '<div class="empty">Cadastre pelo menos 2 equipes para criar jogos.</div>'
      : '<form data-form="match-save"><input type="hidden" name="id" value="' + esc(m.id || '') + '">' +
        '<div class="form-grid">' +
        '<div class="field"><label>Categoria</label>' +
          (cats.length ? '<select name="category">' + cats.map(function (c) {
              return '<option' + (m.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>'
            : '<input name="category" type="text" value="' + esc(m.category || '') + '">') + '</div>' +
        '<div class="field"><label>Rodada</label><input name="round" type="number" min="1" value="' + esc(m.round || '') + '"></div>' +
         '<div class="field"><label>Mandante <span class="req">*</span></label><select name="homeId" required>' + teamOptions(teams.filter(function(t){return teamActive(t)||t.id===m.homeId;}), m.homeId) + '</select></div>' +
        '<div class="field"><label>Visitante <span class="req">*</span></label><select name="awayId" required>' + teamOptions(teams.filter(function(t){return teamActive(t)||t.id===m.awayId;}), m.awayId || ((teams.filter(teamActive)[1]||{}).id)) + '</select></div>' +
        '<div class="field"><label>Data e hora</label><input name="date" type="datetime-local" value="' + esc(String(m.date || '').slice(0, 16)) + '"></div>' +
        '<div class="field"><label>Local</label><input name="venue" type="text" value="' + esc(m.venue || comp.venue || '') + '"></div>' +
        '<div class="field"><label>Duração (min)</label><input name="durationMin" type="number" min="1" max="200" value="' + esc(m.durationMin || 40) + '"></div>' +
        '</div><div class="btn-row"><button class="btn primary" type="submit">' + (editing ? 'Salvar jogo' : 'Adicionar jogo') + '</button>' +
        (editing ? '<button class="btn ghost" type="button" data-action="match-edit-cancel">Cancelar</button>' : '') +
        '</div></form>') + '</div>';

    /* Placar ao vivo */
    html += '<div class="card"><h2 style="margin-top:0">🔴 Placar ao vivo</h2>';
    if (!matches.length) html += '<div class="empty">Nenhum jogo para operar ainda.</div>';
    else {
      html += '<div class="field"><label>Jogo</label><select data-change="live-match">' +
        matches.slice().sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); })
          .map(function (x) {
            return '<option value="' + esc(x.id) + '"' + (live && x.id === live.id ? ' selected' : '') + '>' +
              esc(matchSideName(x, 'home')) + ' × ' + esc(matchSideName(x, 'away')) +
              (x.category ? ' · ' + esc(x.category) : '') +
              (x.stageLabel ? ' · ' + esc(x.stageLabel) : '') + ' · ' + esc(x.status) + '</option>';
          }).join('') + '</select></div>';
      if (live) {
        var evs = state.events.filter(function (e) { return e.matchId === live.id; })
          .sort(function (a, b) { return (Number(a.minute) || 0) - (Number(b.minute) || 0); });
        var homeTeam = byId(state.teams, live.homeId), awayTeam = byId(state.teams, live.awayId);
        var quickTypes = [['gol', '⚽ Gol'], ['amarelo', '🟨 Amarelo'], ['vermelho', '🟥 Vermelho'], ['falta', '✋ Falta'], ['craque', '⭐ Craque']];
        html += '<div class="match-console">' +
          (!matchReady(live) ? '<div class="alert">⏳ <strong>Aguardando classificados:</strong> ' +
            esc(matchSideName(live, 'home')) + ' × ' + esc(matchSideName(live, 'away')) +
            ' — as equipes entram sozinhas quando a fase anterior terminar.</div>' : '') +
          '<div class="match-top"><span>🗓️ ' + esc(matchWhen(live)) + '</span>' +
          '<span>⏱️ Duração ' + esc(live.durationMin || 40) + ' min</span>' +
          '<span class="match-clock" data-clock data-started="' + esc(live.startedAt || '') + '">' + matchClock(live) + '</span>' +
          statusBadge(live.status) + (live.category ? '<span class="badge">' + esc(live.category) + '</span>' : '') +
          (live.round ? '<span>Rodada ' + esc(live.round) + '</span>' : '') + '</div>' +
          '<div class="match-versus">' +
            '<div class="versus-team">' + (homeTeam ? crestHTML(homeTeam, 'crest-lg') : '<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>') + '<strong>' + esc(matchSideName(live, 'home')) + '</strong></div>' +
            '<div class="versus-score"><div class="score">' + (Number(live.homeScore) || 0) + ' × ' + (Number(live.awayScore) || 0) + '</div>' +
            '<div class="score-adjust">' +
              '<button type="button" data-action="score" data-side="home" data-delta="-1" aria-label="Menos um gol do mandante">−</button>' +
              '<button type="button" data-action="score" data-side="home" data-delta="1" aria-label="Mais um gol do mandante">+</button>' +
              '<span></span>' +
              '<button type="button" data-action="score" data-side="away" data-delta="1" aria-label="Mais um gol do visitante">+</button>' +
              '<button type="button" data-action="score" data-side="away" data-delta="-1" aria-label="Menos um gol do visitante">−</button>' +
            '</div></div>' +
            '<div class="versus-team">' + (awayTeam ? crestHTML(awayTeam, 'crest-lg') : '<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>') + '<strong>' + esc(matchSideName(live, 'away')) + '</strong></div>' +
          '</div>' +
          (live.venue ? '<p class="muted small match-venue">📍 ' + esc(live.venue) + '</p>' : '') +
          (live.starPlayerId ? '<p class="star-line">⭐ Craque do jogo: <strong>' + esc(playerName(live.starPlayerId)) +
            '</strong> (' + esc(teamName(live.starTeamId)) + ')</p>' : '') +
          '<div class="btn-row" style="justify-content:center">' +
          '<button type="button" class="btn small-btn" data-action="match-status" data-status="agendado">Agendado</button>' +
          '<button type="button" class="btn small-btn primary" data-action="match-status" data-status="ao-vivo">▶ Iniciar / ao vivo</button>' +
          '<button type="button" class="btn small-btn" data-action="match-status" data-status="encerrado">⏹ Encerrar</button></div>' +
          '<h3>Lançamento em um clique</h3>' +
          '<p class="muted small">Escolha o lance e toque no atleta: registra na hora, no minuto do cronômetro.</p>' +
          '<div class="quick-menu" role="group" aria-label="Tipo de lançamento">' +
            quickTypes.map(function (t) {
              return '<button type="button" class="quick-type' + (ui.quickType === t[0] ? ' active' : '') +
                '" data-action="quick-type" data-type="' + t[0] + '">' + t[1] + '</button>';
            }).join('') + '</div>' +
          '<div class="lineups-side">' + lineupQuickHTML(homeTeam, live) + lineupQuickHTML(awayTeam, live) + '</div>' +
          (evs.length ? '<h3>Lances do jogo</h3>' + evs.map(function (e) {
              return '<div class="person"><div class="person-info">' + eventLabel(e) + '</div>' +
                '<button type="button" class="btn small-btn danger" data-action="event-delete" data-id="' + esc(e.id) + '">Excluir</button></div>';
            }).join('') : '<p class="muted small">Nenhum lance registrado neste jogo.</p>') +
          '</div>';
      }
    }
    html += '</div>';

    /* Lista de jogos + classificação */
    html += '<div class="card"><h2 style="margin-top:0">Jogos (' + matches.length + ')</h2>' +
      (matches.length ? matches.slice().sort(function (a, b) {
          return (Number(a.round) || 99) - (Number(b.round) || 99) || String(a.date || '').localeCompare(String(b.date || ''));
        }).map(function (x) {
          var ht = byId(state.teams, x.homeId), at = byId(state.teams, x.awayId);
          return '<div class="match org-match-row">' +
            '<div class="match-top"><span>🗓️ ' + esc(matchWhen(x)) + '</span><span>⏱️ ' + esc(x.durationMin || 40) + ' min</span>' +
            (x.status === 'ao-vivo' ? '<span class="match-clock" data-clock data-started="' + esc(x.startedAt || '') + '">' + matchClock(x) + '</span>' : '') +
            statusBadge(x.status) + (x.category ? '<span class="badge">' + esc(x.category) + '</span>' : '') +
            (x.stageLabel ? '<span class="badge">' + esc(x.stageLabel) + '</span>' : (x.round ? '<span>Rodada ' + esc(x.round) + '</span>' : '')) + '</div>' +
            '<div class="team-side">' + (ht ? crestHTML(ht, 'crest-lg') : '<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>') + '<div class="team-name">' + esc(matchSideName(x, 'home')) + '</div></div>' +
            '<div class="score">' + (Number(x.homeScore) || 0) + ' × ' + (Number(x.awayScore) || 0) + '</div>' +
            '<div class="team-side away">' + (at ? crestHTML(at, 'crest-lg') : '<span class="slot-crest slot-crest-lg" aria-hidden="true">?</span>') + '<div class="team-name away">' + esc(matchSideName(x, 'away')) + '</div></div>' +
            '<div class="meta">' + (x.venue ? '<span>📍 ' + esc(x.venue) + '</span>' : '') +
            (x.starPlayerId ? '<span>⭐ Craque: ' + esc(playerName(x.starPlayerId)) + '</span>' : '') + '</div>' +
            '<div class="btn-row match-row-actions">' +
            (matchReady(x)
              ? '<button type="button" class="btn small-btn" data-action="match-live-open" data-id="' + esc(x.id) + '">Placar</button>'
              : '<button type="button" class="btn small-btn" disabled title="As equipes entram quando a fase anterior terminar">⏳ Aguardando classificados</button>') +
            '<button type="button" class="btn small-btn" data-action="match-edit" data-id="' + esc(x.id) + '">Editar</button>' +
            '<button type="button" class="btn small-btn danger" data-action="match-delete" data-id="' + esc(x.id) + '">Excluir</button>' +
            '</div></div>';
        }).join('') : '<div class="empty">Nenhum jogo cadastrado.</div>') + '</div>';
    html += categoryChips(comp, ui.orgCategory, 'org-category');
    (ui.orgCategory ? [ui.orgCategory] : (compCategories(comp).length ? compCategories(comp) : [''])).forEach(function (catO) {
      html += '<div class="card standings-card"><div class="card-head"><h2>📊 Classificação' + (catO ? ' <span class="badge">' + esc(catO) + '</span>' : '') + '</h2>' +
        '<button type="button" class="btn small-btn" data-action="share-art" data-kind="table" data-id="' + esc(comp.id) + '" data-category="' + esc(catO) + '">🖼️ Gerar arte</button></div>' +
        standingsHTML(comp.id, catO) + '</div>';
    });
    html += highlightsHTML(comp.id, ui.orgCategory);
    return html;
  }
  function playerOptions(teamId) {
    var players = state.players.filter(function (p) { return p.teamId === teamId; });
    if (!players.length) return '<option value="">— elenco vazio —</option>';
    return '<option value="">— sem autor definido —</option>' + players.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + (p.number ? 'nº ' + esc(p.number) + ' · ' : '') +
        esc(p.nickname || p.name) + '</option>';
    }).join('');
  }

  /* Formulário de atleta (organizador e equipe compartilham os campos) */
  function playerFormHTML(opts) {
    var p = opts.player || {};
    var cats = opts.categories || [];
    return '<form data-form="' + opts.form + '"><input type="hidden" name="id" value="' + esc(p.id || '') + '">' +
      (opts.teamSelectHTML || '') +
      '<div class="form-grid">' +
      '<div class="field"><label>Nome completo <span class="req">*</span></label><input name="name" type="text" required value="' + esc(p.name || '') + '"></div>' +
      '<div class="field"><label>Apelido (opcional)</label><input name="nickname" type="text" value="' + esc(p.nickname || '') + '"></div>' +
      '<div class="field"><label>Data de nascimento <span class="req">*</span></label><input name="birth" type="date" required value="' + esc(String(p.birth || '').slice(0, 10)) + '"></div>' +
      '<div class="field"><label>RG ou CPF <span class="req">*</span></label><input name="document" type="text" required value="' + esc(p.document || '') + '" placeholder="CPF com 11 dígitos é validado"></div>' +
      '<div class="field"><label>Categoria <span class="req">*</span></label>' +
        (cats.length ? '<select name="category" required><option value="">— selecione —</option>' + cats.map(function (c) {
            return '<option' + (p.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>'
          : '<input name="category" type="text" required value="' + esc(p.category || '') + '">') + '</div>' +
      '<div class="field"><label>Número da camisa</label><input name="number" type="number" min="0" max="999" value="' + esc(p.number == null ? '' : p.number) + '"></div>' +
      '<div class="field"><label>Posição</label><select name="position">' +
        ['', 'Goleiro', 'Fixo', 'Ala direita', 'Ala esquerda', 'Pivô', 'Defensor', 'Meio-campo', 'Atacante', 'Universal'].map(function (pos) {
          return '<option value="' + esc(pos) + '"' + (p.position === pos ? ' selected' : '') + '>' + (pos || '— selecione —') + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label>Escalação</label><select name="lineup">' +
        [['definir', 'A definir'], ['titular', 'Titular'], ['reserva', 'Reserva']].map(function (l) {
          return '<option value="' + l[0] + '"' + ((p.lineup || 'definir') === l[0] ? ' selected' : '') + '>' + l[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label>Foto 3x4</label><input name="photoFile" type="file" accept="image/*"></div>' +
      '<div class="field"><label>Identidade — frente</label><input name="docFrenteFile" type="file" accept="image/*"></div>' +
      '<div class="field"><label>Identidade — verso</label><input name="docVersoFile" type="file" accept="image/*"></div>' +
      '</div>' +
      (p.photo ? '<p class="small muted">Foto atual:</p><img class="avatar" src="' + esc(p.photo) + '" alt="Foto atual do atleta">' : '') +
      '<div class="btn-row"><button class="btn primary" type="submit">' + esc(opts.submitLabel) + '</button>' +
      (opts.cancelAction ? '<button class="btn ghost" type="button" data-action="' + opts.cancelAction + '">Cancelar</button>' : '') +
      '</div></form>';
  }
  function playerRowHTML(p, opts) {
    opts = opts || {};
    return '<div class="person' + (ageBlocked(p, opts.comp) ? ' age-blocked' : ageIssue(p, opts.comp) ? ' age-exception' : '') + '">' +
      (p.photo ? '<img class="avatar" src="' + esc(p.photo) + '" alt="">' : '<div class="avatar placeholder">🧑</div>') +
      '<div class="person-info"><strong>' + (p.number ? 'nº ' + esc(p.number) + ' · ' : '') + esc(p.name) +
      (p.nickname ? ' <span class="muted">(' + esc(p.nickname) + ')</span>' : '') + '</strong>' +
      '<span class="muted small">' + [p.category, p.position, teamName(p.teamId),
        opts.full ? 'Nasc.: ' + fmtBirth(p.birth) : '', opts.full && p.document ? 'Doc.: ' + p.document : '']
        .filter(Boolean).map(esc).join(' · ') + '</span><br>' +
      '<span class="small">Foto ' + (p.photo ? docBadge('aprovado') : docBadge('faltando')) +
      ' Frente ' + docBadge(docStatus(p.id, 'frente')) + ' Verso ' + docBadge(docStatus(p.id, 'verso')) +
      (cardEligible(p) ? ' <span class="badge ok">🎫 Carteirinha liberada</span>' : ageBlocked(p, opts.comp) ? ' <span class="badge bad">🎫 Carteirinha bloqueada por idade</span>' : '') + '</span>' + ageAlertHTML(p, opts.comp, opts.orgActions) +
      (opts.lineupControl
        ? '<div class="btn-row">' + [['titular', 'Titular'], ['reserva', 'Reserva'], ['definir', 'A definir']].map(function (l) {
            return '<button type="button" class="btn small-btn' + ((p.lineup || 'definir') === l[0] ? ' primary' : '') +
              '" data-action="player-lineup" data-id="' + esc(p.id) + '" data-lineup="' + l[0] + '">' + l[1] + '</button>';
          }).join('') + '</div>' : '') +
      '</div>' +
      (opts.actions ? '<div class="btn-row" style="margin:0">' +
        '<button type="button" class="btn small-btn" data-action="' + opts.editAction + '" data-id="' + esc(p.id) + '">Editar</button>' +
        '<button type="button" class="btn small-btn danger" data-action="player-delete" data-id="' + esc(p.id) + '">Excluir</button></div>' : '') +
      '</div>';
  }

  function orgPlayersHTML(client, comp) {
    var teams = compTeams(comp.id);
    var players = state.players.filter(function (p) { return p.competitionId === comp.id; });
    var editing = byId(players, ui.editPlayerId);
    var fullTeams = teams.filter(function (t) { return rosterStatus(comp, t.id).full && (!editing || editing.teamId !== t.id); });
    var html = '<div class="card"><h2 style="margin-top:0">' + (editing ? '✏️ Editar atleta' : '➕ Adicionar atleta') + '</h2>' +
      '<p class="muted small">Limite da competição: <strong>' + rosterLimit(comp) + ' atletas por equipe</strong>. ' +
      'Editar atleta já inscrito continua permitido; novo cadastro em equipe cheia é bloqueado.</p>' +
      (fullTeams.length ? '<div class="alert locked" role="alert">🚫 Equipe(s) no limite: ' +
        fullTeams.map(function (t) { var r = rosterStatus(comp, t.id); return esc(t.name) + ' ' + r.count + '/' + r.limit; }).join(' · ') + '</div>' : '') +
      (teams.length ? playerFormHTML({
          form: 'org-player-save', player: editing, categories: compCategories(comp),
          submitLabel: editing ? 'Salvar atleta' : 'Adicionar atleta',
          cancelAction: editing ? 'org-player-cancel' : '',
          teamSelectHTML: '<div class="field"><label>Equipe <span class="req">*</span></label><select name="teamId" required>' +
            teamOptions(teams, editing && editing.teamId, comp) + '</select></div>'
        })
        : '<div class="empty">Cadastre uma equipe antes de adicionar atletas.</div>') + '</div>';
    html += '<div class="card"><h2 style="margin-top:0">Atletas (' + players.length + ')</h2>' +
      (players.length ? players.slice().sort(function (a, b) {
          return teamName(a.teamId).localeCompare(teamName(b.teamId), 'pt-BR') ||
            String(a.name).localeCompare(String(b.name), 'pt-BR');
        }).map(function (p) { return playerRowHTML(p, { full: true, actions: true, editAction: 'org-player-edit', comp: comp, orgActions: true }); }).join('')
        : '<div class="empty">Nenhum atleta cadastrado nesta competição.</div>') + '</div>';
    return html;
  }

  function orgDocumentsHTML(client, comp) {
    var teams = compTeams(comp.id);
    var docs = state.documents.filter(function (d) { return d.competitionId === comp.id; });
    var filtered = docs.filter(function (d) {
      var player = byId(state.players, d.playerId);
      if (ui.docFilterStatus && d.status !== ui.docFilterStatus) return false;
      if (ui.docFilterType && d.type !== ui.docFilterType) return false;
      if (ui.docFilterTeam && d.teamId !== ui.docFilterTeam) return false;
      if (ui.docSearch && (!player || String(player.name).toLowerCase().indexOf(ui.docSearch.toLowerCase()) < 0)) return false;
      return true;
    });
    var pending = docs.filter(function (d) { return d.status === 'pendente'; }).length;
    var html = '<div class="card"><h2 style="margin-top:0">🪪 Documentos</h2>' +
      '<p class="muted small">' + docs.length + ' documento(s) · <strong>' + pending + ' pendente(s)</strong> aguardando conferência. ' +
      'A carteirinha só libera com frente e verso aprovados e foto 3x4.</p>' +
      '<div class="toolbar">' +
      '<div class="field"><label>Status</label><select data-change="doc-filter-status">' +
        '<option value="">Todos</option>' + [['pendente', 'Pendentes'], ['aprovado', 'Aprovados'], ['recusado', 'Recusados']].map(function (s) {
          return '<option value="' + s[0] + '"' + (ui.docFilterStatus === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Tipo</label><select data-change="doc-filter-type">' +
        '<option value="">Todos</option>' + [['frente', 'Frente'], ['verso', 'Verso'], ['outro', 'Outro']].map(function (s) {
          return '<option value="' + s[0] + '"' + (ui.docFilterType === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Equipe</label><select data-change="doc-filter-team"><option value="">Todas</option>' +
        teamOptions(teams, ui.docFilterTeam) + '</select></div>' +
      '<div class="field"><label>Buscar atleta</label><input type="text" data-change="doc-search" value="' + esc(ui.docSearch) + '" placeholder="Nome do atleta"></div>' +
      '</div></div>';
    if (!filtered.length) return html + '<div class="card empty">Nenhum documento neste filtro.</div>';
    html += '<div class="grid">' + filtered.map(function (d) {
      var player = byId(state.players, d.playerId);
      return '<div class="card' + (player && ageBlocked(player, comp) ? ' age-blocked-card' : '') + '">' +
        '<h3 style="margin-top:0">' + esc(player ? player.name : 'Atleta removido') + ' ' + docBadge(d.status) + '</h3>' +
        '<p class="muted small">' + esc(teamName(d.teamId)) + ' · ' +
          esc({ frente: 'Identidade — frente', verso: 'Identidade — verso', outro: 'Outro documento' }[d.type] || d.type) +
          (player && player.category ? ' · ' + esc(player.category) : '') + '</p>' +
        (d.url ? '<a href="' + esc(d.url) + '" target="_blank" rel="noopener"><img class="doc-img" src="' + esc(d.url) + '" alt="Documento enviado"></a>'
               : '<div class="empty">Sem imagem</div>') +
        (player ? ageAlertHTML(player, comp, true) : '') + (d.note ? '<p class="small">📝 Observação: ' + esc(d.note) + '</p>' : '') +
        '<form data-form="doc-review"><input type="hidden" name="id" value="' + esc(d.id) + '">' +
        '<div class="field" style="margin-top:10px"><label>Observação</label>' +
        '<input name="note" type="text" value="' + esc(d.note || '') + '" placeholder="Ex.: foto cortada, reenviar"></div>' +
        '<div class="btn-row">' +
        '<button class="btn small-btn primary" type="submit" name="decision" value="aprovado">✅ Aprovar</button>' +
        '<button class="btn small-btn danger" type="submit" name="decision" value="recusado">❌ Recusar</button>' +
        (d.status !== 'pendente' ? '<button class="btn small-btn ghost" type="submit" name="decision" value="pendente">Voltar p/ pendente</button>' : '') +
        '</div></form></div>';
    }).join('') + '</div>';
    return html;
  }

  function orgCardsHTML(client, comp) {
    var players = state.players.filter(function (p) { return p.competitionId === comp.id; });
    var eligible = players.filter(cardEligible);
    var waiting = players.filter(function (p) { return !cardEligible(p); });
    var html = '<div class="card no-print"><h2 style="margin-top:0">🎫 Carteirinhas</h2>' +
      '<p class="muted small">Só entra na folha quem tem <strong>foto 3x4 + identidade frente e verso aprovados</strong>. ' +
      eligible.length + ' liberada(s) · ' + waiting.length + ' aguardando documento/foto.</p>' +
      '<button type="button" class="btn primary" data-action="print-cards"' + (eligible.length ? '' : ' disabled') +
      '>🖨️ Imprimir folha de carteirinhas</button>' +
      (waiting.length ? '<h3>Aguardando liberação</h3>' + waiting.map(function (p) {
          return '<p class="small' + (ageBlocked(p, comp) ? ' age-waiting' : '') + '" style="margin:4px 0">• ' + esc(p.name) + ' (' + esc(teamName(p.teamId)) + ') — ' + (ageBlocked(p, comp) ? '⚠️ idade acima da categoria, carteirinha bloqueada · ' : '') + 'foto ' +
            (p.photo ? 'ok' : 'faltando') + ', frente ' + docStatus(p.id, 'frente') + ', verso ' + docStatus(p.id, 'verso') + '</p>';
        }).join('') : '') + '</div>';
    html += '<div class="print-area"><div class="card"><h2 class="no-print" style="margin-top:0">Folha para impressão</h2>' +
      (eligible.length ? '<div class="cards-sheet">' + eligible.map(function (p) {
          var team = byId(state.teams, p.teamId);
          var logo = teamLogo(team);
          return '<div class="id-card"><img class="photo-3x4" src="' + esc(p.photo) + '" alt="Foto 3x4 de ' + esc(p.name) + '">' +
            '<div style="min-width:0"><div class="id-head">' +
            (logo ? '<img class="id-logo" src="' + esc(logo) + '" alt="">' : '') +
            '<strong>' + esc(comp.name) + '</strong></div>' +
            '<h4>' + esc(p.name) + (p.nickname ? ' (' + esc(p.nickname) + ')' : '') + '</h4>' +
            '<p><strong>Equipe:</strong> ' + esc(teamName(p.teamId)) + '</p>' +
            '<p><strong>Categoria:</strong> ' + esc(p.category || '—') +
            (p.number ? ' · <strong>Nº</strong> ' + esc(p.number) : '') +
            (p.position ? ' · ' + esc(p.position) : '') + '</p>' +
            '<p><strong>Nascimento:</strong> ' + esc(fmtBirth(p.birth)) + '</p>' +
            '<p><strong>Documento:</strong> ' + esc(p.document || '—') + '</p>' +
            '</div></div>';
        }).join('') + '</div>'
        : '<div class="empty">Nenhuma carteirinha liberada ainda.</div>') +
      '</div></div>';
    return html;
  }

  /* ================= Equipe (código do elenco) ================= */
  function currentTeam() {
    if (!ui.teamCode) return null;
    return state.teams.filter(function (t) { return teamCodeMatches(t, ui.teamCode); })[0] || null;
  }
  function renderTeam() {
    var team = currentTeam();
    if (!team) {
      return '<div class="hero"><h1>👕 Área da equipe</h1>' +
        '<p>Digite o código do elenco que o organizador enviou (6 caracteres; código antigo também entra na transição) para preencher atletas, foto e documentos.</p></div>' +
        '<div class="card"><form data-form="team-login">' +
        '<div class="field"><label for="teamCodeInput">Código do elenco <span class="req">*</span></label>' +
        '<input id="teamCodeInput" name="code" type="text" autocomplete="off" autocapitalize="characters" ' +
        'placeholder="ABC123" maxlength="24" value="' + esc(ui.teamCode || '') + '" required></div>' +
        '<button class="btn primary" type="submit" style="width:100%">Entrar na minha equipe</button></form></div>';
    }
    var comp = byId(state.competitions, team.competitionId);
    var players = state.players.filter(function (p) { return p.teamId === team.id; });
    var logo = teamLogo(team);
    var tabs = [['elenco', '👥', 'Elenco'], ['escalacao', '🏟️', 'Escalação'], ['tabela', '📊', 'Tabela'],
      ['artilharia', '👟', 'Artilharia'], ['outras', '👀', 'Outras']];
    var html = '<div class="hero' + (comp && comp.coverPhoto ? ' has-cover' : '') + '"' +
      (comp ? coverStyle(comp) : '') + '>' + (comp?crestWallHTML(comp.id):'') + '<div class="hero-content"><h1>' + crestHTML(team,'crest-lg') + ' ' +
      esc(team.name) + '</h1><p>' + [comp && comp.name, team.category]
        .filter(Boolean).map(esc).join(' · ') + ' ' + rosterCounterHTML(comp, team.id) + '</p>' +
      '<div class="btn-row"><button type="button" class="btn small-btn" data-action="team-logout">Trocar de equipe</button></div>' +
      menuGridHTML(tabs, ui.teamTab, 'team-tab', 'Menu da equipe') + '</div></div>';
    if (team.rosterOpen === false) {
      html += '<div class="alert locked">🔒 <strong>Elenco fechado pelo organizador.</strong> Você não consegue adicionar nem editar atletas até o organizador reabrir. A consulta de tabela, jogos e artilharia continua liberada.</div>';
    }
    if (!comp) return html + '<div class="card empty">A competição desta equipe não foi encontrada.</div>';

    if (ui.teamTab === 'elenco') {
      var editing = byId(players, ui.teamEditPlayerId);
      html += rosterLimitAlertHTML(comp, team);
      if (team.rosterOpen !== false && (!rosterStatus(comp, team.id).full || editing)) {
        html += '<div class="card"><h2 style="margin-top:0">' + (editing ? '✏️ Editar atleta' : '➕ Adicionar atleta ao elenco') + '</h2>' +
          '<p>' + rosterCounterHTML(comp, team.id, 'Meu elenco') + '</p>' +
          '<p class="muted small">Nome, nascimento, RG/CPF e categoria são obrigatórios. Envie a foto 3x4 e a identidade (frente e verso) para liberar a carteirinha.</p>' +
          playerFormHTML({
            form: 'team-player-save', player: editing, categories: compCategories(comp),
            submitLabel: editing ? 'Salvar atleta' : 'Adicionar atleta',
            cancelAction: editing ? 'team-player-cancel' : ''
          }) + '</div>';
      }
      html += '<div class="card"><h2 style="margin-top:0">Meu elenco (' + players.length + '/' + rosterLimit(comp) + ')</h2>' +
        (players.length ? players.slice().sort(function (a, b) {
            return (Number(a.number) || 999) - (Number(b.number) || 999) ||
              String(a.name).localeCompare(String(b.name), 'pt-BR');
          }).map(function (p) {
            return playerRowHTML(p, {
              full: true, actions: team.rosterOpen !== false, editAction: 'team-player-edit',
              lineupControl: team.rosterOpen !== false, comp: comp
            });
          }).join('')
          : '<div class="empty">Nenhum atleta ainda. Adicione o primeiro acima.</div>') + '</div>';
    } else if (ui.teamTab === 'escalacao') {
      html += courtHTML(team, players);
    } else if (ui.teamTab === 'tabela') {
      html += '<div class="card"><h2 style="margin-top:0">📊 Tabela' + (team.category ? ' — ' + esc(team.category) : '') + '</h2>' +
        standingsHTML(comp.id, team.category || '') + '</div>' +
        '<div class="card"><h2 style="margin-top:0">⚽ Jogos</h2>' + matchesHTML(comp.id, team.category || '') + '</div>' +
        highlightsHTML(comp.id, team.category || '');
    } else if (ui.teamTab === 'artilharia') {
      html += '<div class="card"><h2 style="margin-top:0">👟 Artilharia' + (team.category ? ' — ' + esc(team.category) : '') + '</h2>' +
        scorersHTML(comp.id, team.category || '') + '</div>';
    } else if (ui.teamTab === 'outras') {
      var others = compTeams(comp.id, team.category || '').filter(function (t) { return t.id !== team.id; });
      html += '<div class="card"><h2 style="margin-top:0">👀 Outras equipes' + (team.category ? ' — ' + esc(team.category) : '') + '</h2>' +
        '<p class="muted small">Por privacidade, de outras equipes você vê só número, nome e mês/ano de nascimento.</p>' +
        (others.length ? others.map(function (other) {
            var roster = state.players.filter(function (p) { return p.teamId === other.id; })
              .sort(function (a, b) { return (Number(a.number) || 999) - (Number(b.number) || 999); });
            var oLogo = teamLogo(other);
            return '<h3>' + crestHTML(other) + esc(other.name) +
              ' <span class="muted small">(' + roster.length + ' atleta(s))</span></h3>' +
              (roster.length ? roster.map(function (p) {
                  return '<div class="person"><div class="person-info"><strong>' +
                    (p.number ? 'nº ' + esc(p.number) + ' · ' : '') + esc(p.name) + '</strong>' +
                    '<span class="muted small">Nascimento: ' + esc(birthMonthYear(p.birth)) + '</span></div></div>';
                }).join('') : '<p class="muted small">Elenco ainda não preenchido.</p>');
          }).join('')
          : '<div class="empty">Nenhuma outra equipe nesta categoria ainda.</div>') + '</div>';
    }
    return html;
  }

  /* Quadra de futsal com o elenco inteiro: titulares posicionados e
     reservas/a definir em botões menores estilo game logo abaixo. */
  function courtHTML(team, players) {
    var sorted = players.slice().sort(function (a, b) {
      return (Number(a.number) || 99) - (Number(b.number) || 99);
    });
    var starters = sorted.filter(function (p) { return p.lineup === 'titular'; });
    var reserves = sorted.filter(function (p) { return p.lineup === 'reserva'; });
    var undefined_ = sorted.filter(function (p) { return !p.lineup || p.lineup === 'definir'; });
    if (!starters.length && sorted.length) {
      starters = sorted.slice(0, 5);
      reserves = sorted.slice(5);
      undefined_ = [];
    }
    var courtStarters = starters.slice(0, 5);
    var extraStarters = starters.slice(5);
    var spots = [[50, 88], [20, 66], [80, 66], [50, 50], [50, 25]];
    function benchButton(p, role) {
      return '<button type="button" class="bench-player game-player" data-player-id="' + esc(p.id) +
        '" aria-label="' + esc(p.nickname || p.name) + ', ' + role.toLowerCase() + '">' +
        '<span class="player-num">' + esc(p.number || '–') + '</span>' +
        '<span class="player-quick-name">' + esc(p.nickname || p.name) +
        '<small>' + esc(p.position || 'Atleta') + ' · ' + role + '</small></span></button>';
    }
    function benchSection(title, list, role) {
      return '<h3>' + title + ' (' + list.length + ')</h3>' +
        (list.length ? '<div class="bench bench-game">' + list.map(function (p) {
          return benchButton(p, role);
        }).join('') + '</div>' : '<p class="muted small">Nenhum atleta nesta lista.</p>');
    }
    var html = '<div class="card court-card"><h2 style="margin-top:0">🏟️ Escalação — ' + esc(team.name) +
      ' <span class="badge">' + players.length + ' atletas</span></h2>' +
      '<p class="muted small">Quadra de <strong>futsal</strong> com os titulares. Reservas e atletas a definir ficam logo abaixo, ' +
      'em botões menores — no lançamento do jogo, <strong>reserva também registra gol, cartão, falta e craque</strong>.</p>' +
      '<div class="court futsal-court" aria-label="Quadra de futsal com titulares">' +
      '<div class="court-goal goal-top"></div><div class="court-goal goal-bottom"></div>' +
      '<div class="half-line"></div><div class="box-top"></div><div class="box-bottom"></div>' +
      '<div class="court-penalty penalty-top"></div><div class="court-penalty penalty-bottom"></div>';
    if (!courtStarters.length) {
      html += '<div class="court-empty">Nenhum atleta cadastrado ainda.</div>';
    } else {
      html += courtStarters.map(function (p, i) {
        var spot = spots[i];
        return '<div class="court-player" style="left:' + spot[0] + '%;top:' + spot[1] + '%">' +
          '<span class="shirt">' + esc(p.number || '•') + '</span>' +
          '<span class="pname">' + esc(p.nickname || p.name) + '<small>Titular · ' + esc(p.position || 'Atleta') + '</small></span></div>';
      }).join('');
    }
    html += '</div>';
    html += benchSection('🪑 Banco de reservas', reserves.concat(extraStarters), 'Reserva');
    if (undefined_.length) html += benchSection('❓ A definir', undefined_, 'A definir');
    return html + '</div>';
  }

  /* ================= Tabela automática (todos contra todos) ================= */
  function roundRobin(teamIds, legs) {
    var ids = teamIds.slice();
    if (ids.length % 2) ids.push(null); // folga
    var n = ids.length, rounds = [];
    var rotating = ids.slice();
    for (var r = 0; r < n - 1; r++) {
      var round = [];
      for (var i = 0; i < n / 2; i++) {
        var home = rotating[i], away = rotating[n - 1 - i];
        if (home && away) {
          // Alterna mando para equilibrar
          round.push(r % 2 ? { homeId: away, awayId: home } : { homeId: home, awayId: away });
        }
      }
      rounds.push(round);
      rotating.splice(1, 0, rotating.pop());
    }
    if (legs === 2) {
      var returnRounds = rounds.map(function (round) {
        return round.map(function (m) { return { homeId: m.awayId, awayId: m.homeId }; });
      });
      rounds = rounds.concat(returnRounds);
    }
    return rounds;
  }

  /* ================= Salvar atleta (organizador e equipe) ================= */
  function savePlayerFromForm(form, context) {
    var data = new FormData(form);
    var name = String(data.get('name') || '').trim();
    var birth = String(data.get('birth') || '').trim();
    var document_ = String(data.get('document') || '').trim();
    var category = String(data.get('category') || '').trim();
    if (!name) { toast('Informe o nome completo do atleta.'); return; }
    if (!birth) { toast('Informe a data de nascimento do atleta.'); return; }
    var docErr = documentError(document_);
    if (docErr) { toast(docErr); return; }
    if (!category) { toast('Selecione a categoria do atleta.'); return; }
    var teamId = context.teamId || String(data.get('teamId') || '');
    var team = byId(state.teams, teamId);
    if (!team) { toast('Selecione a equipe do atleta.'); return; }
    var comp = byId(state.competitions, team.competitionId);
    var existing = byId(state.players, String(data.get('id') || ''));
    var canAdd = window.MLRoster ? window.MLRoster.canAdd(comp, state.players, team.id, existing)
      : !!existing && existing.teamId === team.id || rosterStatus(comp, team.id).count < rosterLimit(comp);
    if (!canAdd) {
      toast(window.MLRoster ? window.MLRoster.blockedMessage(comp, state.players, team)
        : '🚫 Limite atingido: ' + rosterStatus(comp, team.id).count + '/' + rosterLimit(comp) + ' atletas.');
      return;
    }
    var playerId = existing ? existing.id : uid('player');
    var photoFile = data.get('photoFile');
    var frenteFile = data.get('docFrenteFile');
    var versoFile = data.get('docVersoFile');
    toast('Salvando atleta…');
    Promise.all([
      photoFile && photoFile.size ? uploadFile('players/' + playerId + '/foto-' + safeName(photoFile.name), photoFile) : Promise.resolve(''),
      frenteFile && frenteFile.size ? uploadFile('documents/' + playerId + '/frente-' + safeName(frenteFile.name), frenteFile) : Promise.resolve(''),
      versoFile && versoFile.size ? uploadFile('documents/' + playerId + '/verso-' + safeName(versoFile.name), versoFile) : Promise.resolve('')
    ]).then(function (urls) {
      return mutate(function () {
        var player = existing || { id: playerId };
        player.teamId = team.id;
        player.competitionId = team.competitionId;
        player.clientId = team.clientId || (comp && comp.clientId) || '';
        player.name = name;
        player.nickname = String(data.get('nickname') || '').trim();
        player.birth = birth;
        player.document = document_;
        if (existing && (existing.birth !== birth || existing.category !== category)) { player.ageExceptionApproved = false; player.ageExceptionNote = ''; }
        player.category = category;
        player.number = data.get('number') === '' ? '' : Number(data.get('number'));
        player.position = String(data.get('position') || '');
        player.lineup = String(data.get('lineup') || 'definir');
        if (urls[0]) player.photo = urls[0];
        if (!existing) { player.photo = player.photo || ''; state.players.push(player); }
        [['frente', urls[1]], ['verso', urls[2]]].forEach(function (pair) {
          if (!pair[1]) return;
          state.documents.push({
            id: uid('doc'), playerId: player.id, teamId: team.id,
            competitionId: team.competitionId, clientId: player.clientId,
            type: pair[0], url: pair[1], status: 'pendente', note: ''
          });
        });
        ui.editPlayerId = ''; ui.teamEditPlayerId = '';
      }, ageBlocked({ birth: birth, category: category, ageExceptionApproved: existing && existing.ageExceptionApproved }, comp) ? '⚠️ Atleta salvo com ALERTA DE IDADE: acima da categoria e carteirinha bloqueada.' : existing ? 'Atleta atualizado ✅' : 'Atleta adicionado ✅');
    }).catch(function (err) {
      console.error(err);
      toast('Não consegui enviar os arquivos. Tente de novo.');
    });
  }

  /* ================= Autenticação do organizador =================
     Firebase Auth (e-mail/senha) quando há config + SDK; se ele estiver
     indisponível (rede, domínio não autorizado, provedor desligado), cai
     para a conta local com hash de shared/auth.js — é o que faz o login
     funcionar hoje no GitHub Pages. A Gestão libera/trava pelo campo
     active do cliente: travado não cria conta, não entra e não opera. */
  function firebaseAuth() {
    try {
      if (!window.firebase || !window.firebase.auth || !window.PC_FIREBASE_CONFIG) return null;
      var app = window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(window.PC_FIREBASE_CONFIG);
      return app.auth();
    } catch (e) { return null; }
  }
  function startOrgSession(account, client) {
    ui.orgClientId = client.id;
    ui.accountEmail = account.email;
    ui.authProvider = account.provider;
    ui.lockedClientName = '';
    ui.orgCompId = (clientCompetitions(client.id)[0] || {}).id || '';
    ui.view = 'organizador';
    sessionStorage.setItem('pc-org-client', client.id);
    sessionStorage.setItem('pc-account-email', account.email);
    sessionStorage.setItem('pc-auth-provider', account.provider);
    render();
    toast('Bem-vindo(a), ' + client.name + ' 👋');
  }
  function linkFirebaseAccount(v, user) {
    var account = {
      id: uid('conta'), role: 'organizador', clientId: v.client.id, name: v.name, email: v.email,
      provider: 'firebase', authUid: user.uid, createdAt: new Date().toISOString()
    };
    state.accounts.push(account);
    v.client.authUid = user.uid;
    if (!v.client.responsible) v.client.responsible = v.name;
    return saveQuiet().then(function () { return { account: account, client: v.client }; });
  }
  function handleRegister(data) {
    var input = {
      name: String(data.get('name') || ''), email: String(data.get('email') || ''),
      password: String(data.get('password') || ''),
      activationCode: String(data.get('activationCode') || '')
    };
    var v;
    try { v = window.PCAuth.validateRegistration(state, input); }
    catch (e) { toast(e.message); return; }
    var auth = firebaseAuth();
    var localFallback = function () {
      return window.PCAuth.registerLocal(state, input).then(function (r) {
        return saveQuiet().then(function () { startOrgSession(r.account, r.client); });
      });
    };
    if (!auth) { localFallback().catch(function (e) { toast(e.message); }); return; }
    auth.createUserWithEmailAndPassword(v.email, v.password)
      .then(function (cred) {
        var done = function () {
          return linkFirebaseAccount(v, cred.user).then(function (r) {
            startOrgSession(r.account, r.client);
          });
        };
        if (cred.user.updateProfile) {
          return cred.user.updateProfile({ displayName: v.name }).catch(function () {}).then(done);
        }
        return done();
      })
      .catch(function (err) {
        var code = (err && err.code) || '';
        if (code === 'auth/email-already-in-use') {
          // E-mail já existe no Firebase: se a senha confere, vincula a
          // organização do código de ativação a essa conta.
          auth.signInWithEmailAndPassword(v.email, v.password)
            .then(function (cred) { return linkFirebaseAccount(v, cred.user); })
            .then(function (r) { startOrgSession(r.account, r.client); })
            .catch(function () { toast('Este e-mail já tem conta. Use “Entrar” com sua senha.'); });
          return;
        }
        if (code === 'auth/weak-password') { toast('A senha precisa ter pelo menos 6 caracteres.'); return; }
        if (code === 'auth/invalid-email') { toast('Informe um e-mail válido.'); return; }
        console.warn('Firebase Auth indisponível no cadastro, usando conta local.', code);
        localFallback().catch(function (e) { toast(e.message); });
      });
  }
  function handleLogin(data) {
    var email = window.PCAuth.normEmail(data.get('email'));
    var password = String(data.get('password') || '');
    var localFallback = function () {
      return window.PCAuth.loginLocal(state, { email: email, password: password })
        .then(function (r) { startOrgSession(r.account, r.client); })
        .catch(function (e) { toast(e.message); });
    };
    var auth = firebaseAuth();
    if (!auth) { localFallback(); return; }
    auth.signInWithEmailAndPassword(email, password)
      .then(function (cred) {
        var account = state.accounts.filter(function (a) {
          return a.authUid === cred.user.uid ||
            window.PCAuth.normEmail(a.email) === email;
        })[0];
        var client = account ? window.PCAuth.clientForAccount(state, account)
          : state.clients.filter(function (c) { return c.authUid === cred.user.uid; })[0];
        if (!client) {
          return auth.signOut().catch(function () {}).then(function () {
            toast('Conta sem organização vinculada. Crie a conta com seu código de ativação.');
          });
        }
        if (client.active === false) {
          ui.lockedClientName = client.name;
          return auth.signOut().catch(function () {}).then(function () {
            render();
            toast('🔒 Acesso travado: organização inativa.');
          });
        }
        if (!account) {
          account = {
            id: uid('conta'), role: 'organizador', clientId: client.id,
            name: cred.user.displayName || client.responsible || '',
            email: email, provider: 'firebase', authUid: cred.user.uid,
            createdAt: new Date().toISOString()
          };
          state.accounts.push(account);
          return saveQuiet().then(function () { startOrgSession(account, client); });
        }
        startOrgSession(account, client);
      })
      .catch(function (err) {
        console.warn('Firebase Auth não entrou, tentando conta local.', err && err.code);
        localFallback();
      });
  }


  function startTrainerSession(account, team) {
    ui.teamCode = team.accessCode || team.code || '';
    ui.teamTab = 'elenco';
    ui.view = 'equipe';
    sessionStorage.setItem('pc-team-code', ui.teamCode);
    if (account && account.email) sessionStorage.setItem('pc-trainer-email', account.email);
    render();
    toast('Bem-vindo(a) à equipe ' + team.name + ' 👋');
  }
  function handleTrainerRegister(data) {
    window.PCAuth.registerTrainerLocal(state, {
      name: String(data.get('name') || ''), email: String(data.get('email') || ''),
      password: String(data.get('password') || ''), teamCode: String(data.get('teamCode') || '')
    }).then(function (r) {
      return saveQuiet().then(function () { startTrainerSession(r.account, r.team); });
    }).catch(function (e) { toast(e.message); });
  }
  function handleTrainerLogin(data) {
    window.PCAuth.loginTrainerLocal(state, {
      email: String(data.get('email') || ''), password: String(data.get('password') || '')
    }).then(function (r) { startTrainerSession(r.account, r.team); })
      .catch(function (e) { toast(e.message); });
  }

  /* ================= Ações (cliques) ================= */
  function handleAction(action, el) {
    var id = el.getAttribute('data-id');
    var client = orgClient();
    switch (action) {
      case 'public-open': ui.publicCompId=id;ui.publicCategory='';ui.publicTab='tabela';ui.publicRoute=true;location.hash=compHash(id);render();window.scrollTo(0,0);break;
      case 'public-back': ui.publicRoute=false;location.hash='#/competicoes';render();window.scrollTo(0,0);break;
      case 'public-team-lineup': {
        var clickedTeam = byId(state.teams, id);
        ui.publicTeamId = id;
        ui.publicCategory = el.getAttribute('data-category') || (clickedTeam && clickedTeam.category) || ui.publicCategory;
        ui.publicTab = 'escalacao'; ui.teamSheetId = ''; render(); window.scrollTo(0, 0); break;
      }
      case 'team-profile': ui.teamSheetId = id; render(); setTimeout(function(){var c=$('.sheet-close');if(c)c.focus({preventScroll:true})},30); break;
      case 'team-profile-close': ui.teamSheetId = ''; render(); break;
      case 'share-art': {
        if (!window.MLShareArt) { toast('Gerador de arte indisponível.'); break; }
        var kind = el.getAttribute('data-kind');
        if (kind === 'match') {
          var mArt = byId(state.matches, id);
          if (!mArt) break;
          var cArt = byId(state.competitions, mArt.competitionId);
          window.MLShareArt.open({ kind: 'match', comp: cArt, match: mArt, home: byId(state.teams, mArt.homeId), away: byId(state.teams, mArt.awayId),
            when: matchWhen(mArt), crestSVG: crestSVGFor,
            scorers: state.events.filter(function (e) { return e.matchId === mArt.id && e.type === 'gol'; }).map(function (e) { return { side: e.teamId === mArt.homeId ? 'home' : 'away', name: playerName(e.playerId), minute: e.minute }; }),
            star: mArt.starPlayerId ? playerName(mArt.starPlayerId) : '' });
        } else {
          var cTab = byId(state.competitions, id), catArt = el.getAttribute('data-category') || '';
          if (!cTab) break;
          window.MLShareArt.open({ kind: 'table', comp: cTab, category: catArt, rows: standings(cTab.id, catArt), crestSVG: crestSVGFor });
        }
        break;
      }
      case 'favorite-comp': toast(toggleFavorite('competitions',id)?'Competição seguida ⭐':'Você deixou de seguir a competição.');render();break;
      case 'favorite-team': toast(toggleFavorite('teams',id)?'Equipe seguida ⭐':'Você deixou de seguir a equipe.');render();break;
      case 'share-comp': {
        var shareUrl=location.origin+location.pathname+compHash(id);
        var shareData={title:'MasterLeague',text:'Acompanhe esta competição na MasterLeague',url:shareUrl};
        if(navigator.share)navigator.share(shareData).catch(function(){});
        else if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(shareUrl).then(function(){toast('Link da competição copiado 🔗')});
        else prompt('Copie o link da competição:',shareUrl);
        break;
      }
      case 'public-category': ui.publicCategory = el.getAttribute('data-category') || '';
        var selTeam = byId(state.teams, ui.publicTeamId);
        if (selTeam && ui.publicCategory && selTeam.category !== ui.publicCategory) ui.publicTeamId = '';
        render(); break;
      case 'public-tab': ui.publicTab = el.getAttribute('data-tab');
        if (ui.publicTab === 'organograma' && !ui.publicCategory) {
          var compTab = byId(state.competitions, ui.publicCompId);
          ui.publicCategory = compTab ? (compCategories(compTab)[0] || '') : '';
        }
        render(); break;
      case 'org-tab': ui.orgTab = el.getAttribute('data-tab');
        if (ui.orgTab === 'organograma' && !ui.orgCategory) {
          var compOrgTab = byId(state.competitions, ui.orgCompId);
          ui.orgCategory = compOrgTab ? (compCategories(compOrgTab)[0] || '') : '';
        }
        render(); break;
      case 'org-team-category': ui.orgTeamCategory = el.getAttribute('data-category') || ''; render(); break;
      case 'org-category': ui.orgCategory = el.getAttribute('data-category') || ''; render(); break;
      case 'team-tab': ui.teamTab = el.getAttribute('data-tab'); render(); break;
      case 'go-visitor': clearTimeout(introTimer); ui.view='publico'; if(!applyHashRoute())location.hash='#/competicoes'; render(); break;
      case 'go-organizer': ui.view = 'organizador'; render(); break;
      case 'go-team': ui.view = 'equipe'; render(); break;
      case 'intro-skip': skipIntro(); break;
      case 'intro-replay':
        ui.introStage = 'welcome'; ui.profile = 'organizador'; render(); break;
      case 'profile-tab':
        ui.profile = el.getAttribute('data-profile') || 'organizador';
        ui.introStage = 'credentials'; render(); break;
      case 'org-logout': {
        var auth = firebaseAuth();
        if (auth && ui.authProvider === 'firebase') auth.signOut().catch(function () {});
        ui.orgClientId = ''; ui.lockedClientName = '';
        ui.accountEmail = ''; ui.authProvider = '';
        sessionStorage.removeItem('pc-org-client');
        sessionStorage.removeItem('pc-account-email');
        sessionStorage.removeItem('pc-auth-provider');
        ui.view = 'inicio'; ui.introStage = 'welcome'; ui.profile = 'organizador';
        render(); toast('Você saiu da área do organizador.');
        break;
      }
      case 'team-logout':
        ui.teamCode = ''; ui.teamEditPlayerId = '';
        sessionStorage.removeItem('pc-team-code');
        sessionStorage.removeItem('pc-trainer-email');
        history.replaceState(null, '', location.pathname);
        if (ui.view === 'equipe') { ui.view = 'inicio'; ui.introStage = 'welcome'; ui.profile = 'treinador'; }
        render();
        break;
      case 'comp-use': ui.orgCompId = id; ui.orgTab = 'equipes'; ui.orgCategory = ''; render(); break;
      case 'comp-edit': ui.editCompId = id; render(); window.scrollTo(0, 0); break;
      case 'comp-edit-cancel': ui.editCompId = ''; render(); break;
      case 'comp-delete': {
        var comp = byId(state.competitions, id);
        if (!client || !comp || comp.clientId !== client.id) return;
        if (!confirm('Excluir a competição "' + comp.name + '" com equipes, jogos, atletas e documentos dela?')) return;
        mutate(function () {
          var matchIds = state.matches.filter(function (m) { return m.competitionId === id; }).map(function (m) { return m.id; });
          state.competitions = state.competitions.filter(function (c) { return c.id !== id; });
          state.teams = state.teams.filter(function (t) { return t.competitionId !== id; });
          state.players = state.players.filter(function (p) { return p.competitionId !== id; });
          state.documents = state.documents.filter(function (d) { return d.competitionId !== id; });
          state.matches = state.matches.filter(function (m) { return m.competitionId !== id; });
          state.events = state.events.filter(function (e) { return e.competitionId !== id && matchIds.indexOf(e.matchId) < 0; });
          if (ui.orgCompId === id) ui.orgCompId = '';
        }, 'Competição excluída.');
        break;
      }
      case 'team-edit': ui.editTeamId = id; render(); window.scrollTo(0, 0); break;
      case 'team-edit-cancel': ui.editTeamId = ''; render(); break;
      case 'team-delete': {
        var team = byId(state.teams, id);
        if (!client || !team || team.clientId !== client.id) return;
        if (!confirm('Excluir a equipe "' + team.name + '" e os atletas dela?')) return;
        mutate(function () {
          state.teams = state.teams.filter(function (t) { return t.id !== id; });
          state.players = state.players.filter(function (p) { return p.teamId !== id; });
          state.documents = state.documents.filter(function (d) { return d.teamId !== id; });
          var removedMatchIds = state.matches.filter(function (m) { return m.homeId === id || m.awayId === id; }).map(function (m) { return m.id; });
          state.matches = state.matches.filter(function (m) { return removedMatchIds.indexOf(m.id) < 0; });
          state.events = state.events.filter(function (e) { return e.teamId !== id && removedMatchIds.indexOf(e.matchId) < 0; });
        }, 'Equipe excluída.');
        break;
      }
      case 'team-toggle-roster': {
        var t2 = byId(state.teams, id);
        if (!client || !t2 || t2.clientId !== client.id) return;
        mutate(function () { t2.rosterOpen = t2.rosterOpen === false ? true : false; },
          t2.rosterOpen === false ? 'Elenco fechado 🔒 A equipe não adiciona nem edita atletas até você reabrir.'
            : 'Elenco aberto ✅ A equipe já pode adicionar e editar atletas.');
        break;
      }
      case 'team-regen': {
        var t3 = byId(state.teams, id);
        if (!client || !t3 || t3.clientId !== client.id) return;
        if (!confirm('Gerar um código novo? O código atual para de funcionar.')) return;
        delete ui.revealedTeamCodes[t3.id];
        mutate(function () { t3.accessCode = genTeamCode(state); t3.legacyAccessCodes = []; }, 'Novo código de 6 caracteres gerado e oculto. Toque no olho para mostrar.');
        break;
      }
      case 'team-toggle-active': {
        var tActive = byId(state.teams, id);
        if (!client || !tActive || tActive.clientId !== client.id) return;
        mutate(function () {
          tActive.activeInCompetition = !teamActive(tActive);
          if (tActive.activeInCompetition && tActive.status === 'desistente') tActive.status = 'confirmada';
        }, teamActive(tActive) ? 'Equipe ativada na competição ✅' : 'Equipe inativa: fora da tabela e de jogos novos ⛔');
        break;
      }
      case 'team-share-code': {
        var tShare = byId(state.teams, id);
        if (!tShare) return;
        ui.revealedTeamCodes[tShare.id] = true; render();
        var shareText = teamCodeText(tShare);
        if (navigator.share) navigator.share({ title: 'Código do elenco MasterLeague', text: shareText, url: teamLink(tShare) }).catch(function(){});
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(shareText).then(function(){ toast('Código copiado para enviar 📋'); });
        else prompt('Copie o código e o link:', shareText);
        break;
      }
      case 'age-exception-approve':
      case 'age-exception-revoke': {
        var pAge = byId(state.players, id);
        if (!client || !pAge || pAge.clientId !== client.id) return;
        var approve = action === 'age-exception-approve';
        if (approve && !confirm('Aprovar exceção de idade para ' + pAge.name + '? A carteirinha poderá ser liberada se os documentos estiverem aprovados.')) return;
        mutate(function () {
          pAge.ageExceptionApproved = approve;
          pAge.ageExceptionNote = approve ? 'Aprovada pelo organizador em ' + new Date().toLocaleDateString('pt-BR') : '';
        }, approve ? 'Exceção de idade aprovada ✅' : 'Exceção de idade revogada ⚠️');
        break;
      }
      case 'team-toggle-code': {
        if (ui.revealedTeamCodes[id]) delete ui.revealedTeamCodes[id];
        else ui.revealedTeamCodes[id] = true;
        render(); break;
      }
      case 'team-copy': {
        var t4 = byId(state.teams, id);
        if (!t4) return;
        ui.revealedTeamCodes[t4.id] = true; render();
        var text = teamCodeText(t4);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { toast('Código + link copiados 📋'); },
            function () { prompt('Copie o código e o link:', text); });
        } else prompt('Copie o código e o link:', text);
        break;
      }
      case 'school-edit': ui.editSchoolId = id; render(); window.scrollTo(0, 0); break;
      case 'school-edit-cancel': ui.editSchoolId = ''; render(); break;
      case 'school-delete': {
        var school = byId(state.schools, id);
        if (!client || !school || school.clientId !== client.id) return;
        if (!confirm('Excluir a escola "' + school.name + '"? As equipes continuam, só perdem o vínculo.')) return;
        mutate(function () {
          state.schools = state.schools.filter(function (s) { return s.id !== id; });
          state.teams.forEach(function (t) { if (t.schoolId === id) t.schoolId = ''; });
        }, 'Escola excluída.');
        break;
      }
      case 'match-edit': ui.editMatchId = id; render(); window.scrollTo(0, 0); break;
      case 'match-edit-cancel': ui.editMatchId = ''; render(); break;
      case 'match-live-open': ui.liveMatchId = id; render(); window.scrollTo(0, 0); break;
      case 'match-delete': {
        var match = byId(state.matches, id);
        if (!client || !match || match.clientId !== client.id) return;
        if (!confirm('Excluir este jogo e os lances dele?')) return;
        mutate(function () {
          state.matches = state.matches.filter(function (m) { return m.id !== id; });
          state.events = state.events.filter(function (e) { return e.matchId !== id; });
          if (ui.liveMatchId === id) ui.liveMatchId = '';
        }, 'Jogo excluído.');
        break;
      }
      case 'score': {
        var live = byId(state.matches, ui.liveMatchId) ||
          state.matches.filter(function (m) { return m.competitionId === ui.orgCompId && m.status === 'ao-vivo'; })[0];
        if (!client || !live || live.clientId !== client.id) { toast('Selecione um jogo primeiro.'); return; }
        if (!matchReady(live)) { toast('⏳ Aguardando classificados deste jogo do mata-mata.'); return; }
        ui.liveMatchId = live.id;
        var side = el.getAttribute('data-side'), delta = Number(el.getAttribute('data-delta')) || 0;
        mutate(function () {
          if (side === 'home') live.homeScore = Math.max(0, (Number(live.homeScore) || 0) + delta);
          else live.awayScore = Math.max(0, (Number(live.awayScore) || 0) + delta);
          if (live.status === 'agendado') { live.status = 'ao-vivo'; live.startedAt = Date.now(); }
        });
        break;
      }
      case 'match-status': {
        var live2 = byId(state.matches, ui.liveMatchId);
        if (!client || !live2 || live2.clientId !== client.id) { toast('Selecione um jogo primeiro.'); return; }
        if (!matchReady(live2)) { toast('⏳ Aguardando classificados deste jogo do mata-mata.'); return; }
        var status = el.getAttribute('data-status');
        mutate(function () { live2.status = status; if (status === 'ao-vivo' && !live2.startedAt) live2.startedAt = Date.now(); if (status === 'agendado') live2.startedAt = ''; },
          status === 'ao-vivo' ? 'Jogo ao vivo 🔴' : status === 'encerrado' ? 'Jogo encerrado ✅' : 'Jogo voltou para agendado.');
        break;
      }
      case 'quick-type': ui.quickType = el.getAttribute('data-type') || 'gol'; render(); break;
      case 'quick-event': {
        var liveQ = byId(state.matches, ui.liveMatchId);
        var playerQ = byId(state.players, id);
        var teamQ = el.getAttribute('data-team');
        if (!client || !liveQ || liveQ.clientId !== client.id || !playerQ || playerQ.teamId !== teamQ) return;
        if (!matchReady(liveQ)) { toast('⏳ Aguardando classificados deste jogo do mata-mata.'); return; }
        var typeQ = ui.quickType || 'gol';
        var minuteQ = matchElapsedMin(liveQ);
        mutate(function () {
          if (liveQ.status === 'agendado') { liveQ.status = 'ao-vivo'; liveQ.startedAt = Date.now(); minuteQ = 0; }
          if (typeQ === 'craque') {
            state.events = state.events.filter(function (e) { return !(e.matchId === liveQ.id && e.type === 'craque'); });
            liveQ.starPlayerId = playerQ.id; liveQ.starTeamId = teamQ;
          }
          state.events.push({ id: uid('event'), matchId: liveQ.id, competitionId: liveQ.competitionId,
            clientId: client.id, teamId: teamQ, playerId: playerQ.id, playerName: playerQ.name,
            type: typeQ, minute: minuteQ });
          if (typeQ === 'gol') {
            if (teamQ === liveQ.homeId) liveQ.homeScore = (Number(liveQ.homeScore) || 0) + 1;
            if (teamQ === liveQ.awayId) liveQ.awayScore = (Number(liveQ.awayScore) || 0) + 1;
          }
        }, typeQ === 'craque' ? '⭐ Craque do jogo: ' + (playerQ.nickname || playerQ.name)
          : 'Lance registrado ✅ ' + (playerQ.nickname || playerQ.name) + ' · ' + minuteQ + "'");
        break;
      }
      case 'event-delete': {
        var ev = byId(state.events, id);
        if (!client || !ev || ev.clientId !== client.id) return;
        mutate(function () {
          state.events = state.events.filter(function (e) { return e.id !== id; });
          if (ev.type === 'craque') {
            var matchC = byId(state.matches, ev.matchId);
            if (matchC && matchC.starPlayerId === ev.playerId) { matchC.starPlayerId = ''; matchC.starTeamId = ''; }
          }
          if (ev.type === 'gol') {
            var match2 = byId(state.matches, ev.matchId);
            if (match2) {
              if (ev.teamId === match2.homeId) match2.homeScore = Math.max(0, (Number(match2.homeScore) || 0) - 1);
              if (ev.teamId === match2.awayId) match2.awayScore = Math.max(0, (Number(match2.awayScore) || 0) - 1);
            }
          }
        }, 'Lance excluído.');
        break;
      }
      case 'org-player-edit': ui.editPlayerId = id; render(); window.scrollTo(0, 0); break;
      case 'org-player-cancel': ui.editPlayerId = ''; render(); break;
      case 'team-player-edit': ui.teamEditPlayerId = id; render(); window.scrollTo(0, 0); break;
      case 'team-player-cancel': ui.teamEditPlayerId = ''; render(); break;
      case 'player-delete': {
        var player = byId(state.players, id);
        if (!player) return;
        var myTeam = currentTeam();
        var allowed = (client && player.clientId === client.id) ||
          (myTeam && player.teamId === myTeam.id && myTeam.rosterOpen !== false);
        if (!allowed) { toast('Você não pode excluir este atleta.'); return; }
        if (!confirm('Excluir o atleta "' + player.name + '"?')) return;
        mutate(function () {
          state.players = state.players.filter(function (p) { return p.id !== id; });
          state.documents = state.documents.filter(function (d) { return d.playerId !== id; });
          ui.editPlayerId = ''; ui.teamEditPlayerId = '';
        }, 'Atleta excluído.');
        break;
      }
      case 'player-lineup': {
        var p2 = byId(state.players, id);
        var myTeam2 = currentTeam();
        if (!p2 || !myTeam2 || p2.teamId !== myTeam2.id || myTeam2.rosterOpen === false) return;
        mutate(function () { p2.lineup = el.getAttribute('data-lineup'); });
        break;
      }
      case 'print-cards':
        document.body.classList.add('printing-cards');
        window.print();
        setTimeout(function () { document.body.classList.remove('printing-cards'); }, 500);
        break;
    }
  }

  /* ================= Formulários ================= */
  function handleForm(form, submitter) {
    var kind = form.getAttribute('data-form');
    var data = new FormData(form);
    var client = orgClient();
    switch (kind) {
      case 'auth-login': handleLogin(data); break;
      case 'auth-register': handleRegister(data); break;
      case 'trainer-login': handleTrainerLogin(data); break;
      case 'trainer-register': handleTrainerRegister(data); break;
      case 'admin-login': {
        /* Mesma trava de demonstração de gestao/app.js (SENHA_DEMO); em
           produção quem protege é o Firebase Auth claim admin + rules. */
        if (String(data.get('password') || '') === 'admin123') {
          sessionStorage.setItem('pc_gestao_ok', '1');
          location.href = '../gestao/';
        } else toast('Senha de administrador incorreta.');
        break;
      }
      case 'team-login': {
        var tCode = normCode(data.get('code'));
        var team = state.teams.filter(function (t) { return teamCodeMatches(t, tCode); })[0];
        if (!team) { toast('Código do elenco não encontrado. Confira com o organizador.'); return; }
        ui.teamCode = team.accessCode;
        sessionStorage.setItem('pc-team-code', team.accessCode);
        ui.teamTab = 'elenco';
        ui.view = 'equipe';
        render();
        toast('Equipe ' + team.name + ' 👋');
        break;
      }
      case 'comp-save': {
        if (!client) return;
        var existing = byId(state.competitions, String(data.get('id') || ''));
        if (existing && existing.clientId !== client.id) return;
        var comp = existing || { id: uid('comp'), clientId: client.id, fee: '' };
        comp.name = String(data.get('name') || '').trim();
        if (!comp.name) { toast('Informe o nome da competição.'); return; }
        comp.modality = String(data.get('modality') || '').trim();
        comp.categories = String(data.get('categories') || '').split(',')
          .map(function (c) { return c.trim(); }).filter(Boolean);
        comp.startDate = String(data.get('startDate') || '');
        comp.seasonYear = data.get('seasonYear') === '' ? '' : Number(data.get('seasonYear'));
        comp.venue = String(data.get('venue') || '').trim();
        comp.format = String(data.get('format') || '');
        comp.groupCount = Number(data.get('groupCount')) || 4;
        comp.qualifiersPerGroup = Number(data.get('qualifiersPerGroup')) || 2;
        comp.slots = data.get('slots') === '' ? '' : Number(data.get('slots'));
        comp.maxPlayersPerTeam = Math.max(1, Math.floor(Number(data.get('maxPlayersPerTeam')) || 15));
        comp.status = String(data.get('status') || 'inscricoes');
        comp.public = !!data.get('public');
        var coverFile = data.get('coverFile');
        var finishComp = function (coverUrl) {
          if (coverUrl) comp.coverPhoto = coverUrl;
          else if (data.get('coverRemove')) comp.coverPhoto = '';
          mutate(function () {
            if (!existing) state.competitions.push(comp);
            ui.orgCompId = comp.id;
            ui.editCompId = '';
          }, existing ? 'Competição atualizada ✅' : 'Competição criada ✅');
        };
        if (coverFile && coverFile.size) {
          compressImage(coverFile, 1400, 0.72).then(function (blob) {
            return uploadFile('competitions/' + comp.id + '/cover-' +
              safeName(coverFile.name).replace(/\.[^.]+$/, '') + '.jpg', blob);
          }).then(finishComp).catch(function () { finishComp(''); });
        } else finishComp('');
        break;
      }
      case 'team-save': {
        if (!client) return;
        var comp2 = byId(state.competitions, ui.orgCompId);
        if (!comp2 || comp2.clientId !== client.id) return;
        var existingTeam = byId(state.teams, String(data.get('id') || ''));
        if (existingTeam && existingTeam.clientId !== client.id) return;
        var logoFile = data.get('logoFile');
        var schoolId = String(data.get('schoolId') || '');
        var school = byId(state.schools, schoolId);
        var apply = function (logoUrl) {
          mutate(function () {
            var team2 = existingTeam || {
              id: uid('team'), competitionId: comp2.id, clientId: client.id,
              accessCode: genTeamCode(state), logo: ''
            };
            team2.name = String(data.get('name') || '').trim();
            team2.category = String(data.get('category') || '').trim();
            team2.schoolId = schoolId;
            team2.status = String(data.get('status') || 'confirmada');
            if (team2.activeInCompetition == null) team2.activeInCompetition = team2.status !== 'desistente';
            if (team2.status === 'desistente') team2.activeInCompetition = false;
            team2.rosterOpen = !!data.get('rosterOpen');
            team2.logoMode = String(data.get('logoMode') || 'auto');
            if (logoUrl) team2.logo = logoUrl;
            else if (!existingTeam && school && school.logo) team2.logo = school.logo; // reaproveita logo da escola
            if (!existingTeam) state.teams.push(team2);
            ui.editTeamId = '';
            toast(existingTeam ? 'Equipe atualizada ✅'
              : 'Equipe criada ✅ Código de 6 caracteres gerado e oculto no card.');
          });
        };
        if (!String(data.get('name') || '').trim()) { toast('Informe o nome da equipe.'); return; }
        if (logoFile && logoFile.size) {
          uploadFile('teams/' + (existingTeam ? existingTeam.id : 'nova') + '/logo-' + safeName(logoFile.name), logoFile)
            .then(apply).catch(function () { apply(''); });
        } else apply('');
        break;
      }
      case 'school-save': {
        if (!client) return;
        var existingSchool = byId(state.schools, String(data.get('id') || ''));
        if (existingSchool && existingSchool.clientId !== client.id) return;
        var sLogo = data.get('logoFile');
        var applySchool = function (logoUrl) {
          mutate(function () {
            var school2 = existingSchool || { id: uid('school'), clientId: client.id, logo: '' };
            school2.name = String(data.get('name') || '').trim();
            school2.logoMode = String(data.get('logoMode') || 'auto');
            if (logoUrl) {
              school2.logo = logoUrl;
              // Logo novo vale para as equipes da escola que ainda não têm logo próprio diferente
              state.teams.forEach(function (t) { if (t.schoolId === school2.id && !t.logo) t.logo = logoUrl; });
            }
            if (!existingSchool) state.schools.push(school2);
            ui.editSchoolId = '';
          }, existingSchool ? 'Escola atualizada ✅' : 'Escola cadastrada ✅');
        };
        if (!String(data.get('name') || '').trim()) { toast('Informe o nome da escola.'); return; }
        if (sLogo && sLogo.size) {
          uploadFile('schools/' + (existingSchool ? existingSchool.id : 'nova') + '/logo-' + safeName(sLogo.name), sLogo)
            .then(applySchool).catch(function () { applySchool(''); });
        } else applySchool('');
        break;
      }
      case 'generate-fixtures': {
        if (!client) return;
        var comp3 = byId(state.competitions, ui.orgCompId);
        if (!comp3 || comp3.clientId !== client.id) return;
        var category = String(data.get('category') || '');
        var legs = Number(data.get('legs')) === 2 ? 2 : 1;
        var venue = String(data.get('venue') || '').trim();
        var teams = compTeams(comp3.id, category).filter(teamActive);
        if (teams.length < 2) { toast('Cadastre/ative pelo menos 2 equipes nesta categoria.'); return; }
        var existingMatches = state.matches.filter(function (m) {
          return m.competitionId === comp3.id && (m.category || '') === category;
        });
        if (existingMatches.length &&
            !confirm('Já existem ' + existingMatches.length + ' jogo(s) nesta categoria. Gerar de novo substitui esses jogos e os lances deles. Continuar?')) return;
        var rounds = roundRobin(teams.map(function (t) { return t.id; }), legs);
        mutate(function () {
          var removedIds = existingMatches.map(function (m) { return m.id; });
          state.matches = state.matches.filter(function (m) { return removedIds.indexOf(m.id) < 0; });
          state.events = state.events.filter(function (e) { return removedIds.indexOf(e.matchId) < 0; });
          rounds.forEach(function (round, rIdx) {
            round.forEach(function (pair) {
              state.matches.push({
                id: uid('match'), competitionId: comp3.id, clientId: client.id,
                category: category, round: rIdx + 1,
                homeId: pair.homeId, awayId: pair.awayId,
                date: '', venue: venue || comp3.venue || '',
                status: 'agendado', homeScore: 0, awayScore: 0, durationMin: Number(data.get('durationMin')) || 40, startedAt: '', starPlayerId: '', starTeamId: ''
              });
            });
          });
          ui.orgCategory = category;
        }, 'Tabela gerada: ' + rounds.length + ' rodada(s) ✅');
        break;
      }
      case 'generate-groups-knockout': {
        if (!client) return;
        var compG = byId(state.competitions, ui.orgCompId);
        if (!compG || compG.clientId !== client.id) return;
        if (!window.MLTournament) { toast('Gerador de grupos indisponível.'); return; }
        var catG = String(data.get('category') || '');
        var teamsG = compTeams(compG.id, catG).filter(teamActive);
        var builtG;
        try {
          builtG = window.MLTournament.build({
            teamIds: teamsG.map(function (t) { return t.id; }),
            groupCount: Number(data.get('groupCount')) || 4,
            qualifiersPerGroup: Number(data.get('qualifiersPerGroup')) || 2
          });
        } catch (e) { toast(e.message); return; }
        var existingG = state.matches.filter(function (m) {
          return m.competitionId === compG.id && (m.category || '') === catG;
        });
        if (existingG.length &&
            !confirm('Já existem ' + existingG.length + ' jogo(s) nesta categoria. Gerar grupos + mata-mata substitui esses jogos e os lances deles. Continuar?')) return;
        window.MLTournament.schedule(builtG.matches, {
          startDate: String(data.get('startDate') || compG.startDate || ''),
          venue: String(data.get('venue') || '').trim() || compG.venue || '',
          durationMin: Number(data.get('durationMin')) || 40, firstHour: 9
        });
        mutate(function () {
          var removedG = existingG.map(function (m) { return m.id; });
          state.matches = state.matches.filter(function (m) { return removedG.indexOf(m.id) < 0; });
          state.events = state.events.filter(function (e) { return removedG.indexOf(e.matchId) < 0; });
          builtG.matches.forEach(function (spec) {
            state.matches.push({
              id: uid('match'), competitionId: compG.id, clientId: client.id, category: catG,
              phase: spec.phase, group: spec.group, round: spec.round, bracketKey: spec.bracketKey,
              stageLabel: spec.stageLabel, homeId: spec.homeId, awayId: spec.awayId,
              homeSlot: spec.homeSlot, awaySlot: spec.awaySlot,
              date: spec.date, time: spec.time, venue: spec.venue, durationMin: spec.durationMin,
              startedAt: '', starPlayerId: '', starTeamId: '',
              status: 'agendado', homeScore: null, awayScore: null, public: true
            });
          });
          compG.format = 'Grupos + mata-mata';
          compG.groupCount = builtG.groupCount;
          compG.qualifiersPerGroup = builtG.qualifiersPerGroup;
          ui.orgCategory = catG;
          ui.orgTab = 'organograma';
        }, 'Grupos + mata-mata gerados: ' + builtG.groups.length + ' grupos, ' + builtG.matches.length + ' jogos 🗂️');
        break;
      }
      case 'match-save': {
        if (!client) return;
        var comp4 = byId(state.competitions, ui.orgCompId);
        if (!comp4 || comp4.clientId !== client.id) return;
        var homeId = String(data.get('homeId') || ''), awayId = String(data.get('awayId') || '');
        if (!homeId || !awayId || homeId === awayId) { toast('Escolha duas equipes diferentes.'); return; }
        var homeTeamNew = byId(state.teams, homeId), awayTeamNew = byId(state.teams, awayId);
        var existingMatchCheck = byId(state.matches, String(data.get('id') || ''));
        if ((!teamActive(homeTeamNew) && !(existingMatchCheck && existingMatchCheck.homeId === homeId)) ||
            (!teamActive(awayTeamNew) && !(existingMatchCheck && existingMatchCheck.awayId === awayId))) {
          toast('Equipe inativa não entra em jogo novo. Ative a equipe na categoria.'); return;
        }
        var existingMatch = byId(state.matches, String(data.get('id') || ''));
        if (existingMatch && existingMatch.clientId !== client.id) return;
        mutate(function () {
          var match = existingMatch || {
            id: uid('match'), competitionId: comp4.id, clientId: client.id,
            status: 'agendado', homeScore: 0, awayScore: 0
          };
          match.category = String(data.get('category') || '').trim();
          match.round = data.get('round') === '' ? '' : Number(data.get('round'));
          if (match.phase !== 'mata-mata') { match.homeId = homeId; match.awayId = awayId; }
          match.date = String(data.get('date') || '');
          match.venue = String(data.get('venue') || '').trim();
          match.durationMin = Number(data.get('durationMin')) || 40;
          if (!existingMatch) state.matches.push(match);
          ui.editMatchId = '';
        }, existingMatch ? 'Jogo atualizado ✅' : 'Jogo adicionado ✅');
        break;
      }
      case 'event-add': {
        if (!client) return;
        var live = byId(state.matches, ui.liveMatchId);
        if (!live || live.clientId !== client.id) { toast('Selecione um jogo primeiro.'); return; }
        var type = String(data.get('type') || 'gol');
        var teamId = String(data.get('teamId') || '');
        var playerId = String(data.get('playerId') || '');
        var minute = data.get('minute') === '' ? '' : Number(data.get('minute'));
        mutate(function () {
          state.events.push({
            id: uid('event'), matchId: live.id, competitionId: live.competitionId,
            clientId: client.id, teamId: teamId, playerId: playerId, type: type, minute: minute
          });
          if (type === 'gol') {
            if (teamId === live.homeId) live.homeScore = (Number(live.homeScore) || 0) + 1;
            if (teamId === live.awayId) live.awayScore = (Number(live.awayScore) || 0) + 1;
          }
          if (live.status === 'agendado') live.status = 'ao-vivo';
        }, 'Lance registrado ✅');
        break;
      }
      case 'org-player-save': {
        if (!client) return;
        savePlayerFromForm(form, {});
        break;
      }
      case 'team-player-save': {
        var myTeam = currentTeam();
        if (!myTeam) { toast('Entre com o código do elenco primeiro.'); return; }
        if (myTeam.rosterOpen === false) { toast('🔒 Elenco fechado: você não pode adicionar nem editar atletas até o organizador reabrir.'); return; }
        savePlayerFromForm(form, { teamId: myTeam.id });
        break;
      }
      case 'doc-review': {
        if (!client) return;
        var doc = byId(state.documents, String(data.get('id') || ''));
        if (!doc || doc.clientId !== client.id) return;
        var decision = submitter && submitter.value ? submitter.value : 'pendente';
        mutate(function () {
          doc.status = decision;
          doc.note = String(data.get('note') || '').trim();
        }, decision === 'aprovado' ? 'Documento aprovado ✅'
          : decision === 'recusado' ? 'Documento recusado. A equipe verá a observação.'
          : 'Documento voltou para pendente.');
        break;
      }
    }
  }

  function handleChange(el) {
    var kind = el.getAttribute('data-change');
    switch (kind) {
      case 'org-comp': ui.orgCompId = el.value; ui.orgCategory = ''; ui.liveMatchId = ''; render(); break;
      case 'live-match': ui.liveMatchId = el.value; render(); break;
      case 'event-team': {
        var select = $('#eventPlayer');
        if (select) select.innerHTML = playerOptions(el.value);
        break;
      }
      case 'doc-filter-status': ui.docFilterStatus = el.value; render(); break;
      case 'doc-filter-type': ui.docFilterType = el.value; render(); break;
      case 'doc-filter-team': ui.docFilterTeam = el.value; render(); break;
      case 'doc-search': ui.docSearch = el.value; render(); break;
    }
  }

  /* ================= Render e inicialização ================= */
  function render() {
    resolveTournament();
    $all('.nav-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === ui.view);
    });
    var html = ui.view === 'organizador' ? renderOrganizer()
      : ui.view === 'equipe' ? renderTeam()
      : ui.view === 'publico' ? renderPublic()
      : renderHome();
    var sheetTeam = ui.view === 'publico' && ui.teamSheetId ? byId(state.teams, ui.teamSheetId) : null;
    if (!sheetTeam) ui.teamSheetId = '';
    document.body.classList.toggle('sheet-open', !!sheetTeam);
    $('#app').innerHTML = html;
    /* Perfil da equipe fora do <main>: fica acima do topo e da barra de abas. */
    var sheetRoot = $('#sheetRoot');
    if (!sheetRoot) { sheetRoot = document.createElement('div'); sheetRoot.id = 'sheetRoot'; document.body.appendChild(sheetRoot); }
    sheetRoot.innerHTML = sheetTeam ? teamProfileHTML(sheetTeam) : '';
    if (window.MLIcons) { window.MLIcons.iconize($('#app')); if (sheetTeam) window.MLIcons.iconize(sheetRoot); }
    scheduleIntro();
    if (ui.view === 'inicio' && ui.introStage !== 'welcome') {
      var title = $('[data-stage-title]');
      if (title && document.activeElement && document.activeElement.tagName === 'BODY') {
        title.focus({ preventScroll: true });
      }
    }
  }

  function applyTheme(theme) {
    if (window.MLThemes) return window.MLThemes.apply(window, theme);
    document.documentElement.setAttribute('data-theme', theme || 'azul');
    return theme || 'azul';
  }

  function init() {
    if (window.MLThemes) {
      applyTheme(window.MLThemes.readSaved(window));
      window.MLThemes.initPicker(window);
    } else {
      applyTheme(localStorage.getItem('pc-theme') || 'azul');
    }
    $all('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nav = btn.getAttribute('data-nav');
        clearTimeout(introTimer);
        if (nav === 'inicio') {
          ui.view = 'inicio';
          if (ui.introStage === 'welcome') ui.introStage = 'credentials';
        } else if (nav === 'organizador' && !orgClient()) {
          ui.view = 'inicio'; ui.profile = 'organizador'; ui.introStage = 'credentials';
        } else if (nav === 'equipe' && !currentTeam()) {
          ui.view = 'inicio'; ui.profile = 'treinador'; ui.introStage = 'credentials';
        } else ui.view = nav;
        render();
      });
    });
    setInterval(function () {
      $all('[data-clock]').forEach(function (el) {
        var started = Number(el.getAttribute('data-started'));
        if (!started) { el.textContent = '00:00'; return; }
        var total = Math.max(0, Math.floor((Date.now() - started) / 1000));
        el.textContent = String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
      });
    }, 1000);
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-action]') : null;
      if (el) handleAction(el.getAttribute('data-action'), el);
    });
    document.addEventListener('submit', function (e) {
      var form = e.target.closest ? e.target.closest('form[data-form]') : null;
      if (!form) return;
      e.preventDefault();
      handleForm(form, e.submitter);
    });
    document.addEventListener('input', function(e){
      var el=e.target.closest?e.target.closest('[data-input="public-search"]'):null;
      if(!el)return; ui.publicSearch=el.value; var pos=el.selectionStart; render();
      var again=$('#publicSearch'); if(again){again.focus();try{again.setSelectionRange(pos,pos)}catch(err){}}
    });
    window.addEventListener('hashchange',function(){applyHashRoute();render();});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&ui.teamSheetId){ui.teamSheetId='';render();}});
    if (window.MLIcons) window.MLIcons.iconize(document.querySelector('.topbar')), window.MLIcons.iconize(document.querySelector('.main-nav'));
    document.addEventListener('change', function (e) {
      var el = e.target.closest ? e.target.closest('[data-change]') : null;
      if (el) handleChange(el);
    });

    /* Link direto da equipe: ?elenco=CODIGO */
    var params = new URLSearchParams(location.search);
    var elenco = params.get('elenco');
    if (elenco) {
      ui.teamCode = elenco;
      ui.view = 'equipe';
      ui.introStage = 'credentials';
      sessionStorage.setItem('pc-team-code', elenco);
    } else if (sessionStorage.getItem('pc-team-code')) {
      ui.teamCode = sessionStorage.getItem('pc-team-code');
    }

    /* App instalável (PWA): service worker + botão Instalar quando o navegador oferece. */
    try {
      if ('serviceWorker' in navigator && /^https:$|^http:$/.test(location.protocol) &&
          (location.protocol === 'https:' || location.hostname === 'localhost')) {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      }
    } catch (swErr) { /* sandbox sem service worker: segue sem */ }
    var installPrompt = null, installBtn = $('[data-install]');
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); installPrompt = e; if (installBtn) installBtn.hidden = false;
    });
    window.addEventListener('appinstalled', function () { if (installBtn) installBtn.hidden = true; toast('MasterLeague instalada na tela inicial.'); });
    if (installBtn) installBtn.addEventListener('click', function () {
      if (!installPrompt) return;
      installPrompt.prompt();
      installPrompt.userChoice.then(function () { installPrompt = null; installBtn.hidden = true; });
    });

    applyHashRoute();
    Promise.resolve()
      .then(function () { return window.PCStore.load(); })
      .then(function (loaded) { state = normalize(loaded); mergeLocalAccounts(); })
      .catch(function (err) {
        console.error('PCStore.load', err);
        try { state = normalize(window.PCSeed()); } catch (e) { state = EMPTY(); }
        toast('Modo demonstração: não consegui carregar os dados salvos.');
      })
      .then(function () {
        if (!elenco && (orgClient() || currentTeam() || sessionStorage.getItem('pc_gestao_ok') === '1')) ui.introStage = 'credentials';
        if (elenco && !currentTeam()) {
          toast('Código do elenco do link não foi encontrado. Confira com o organizador.');
        }
        render();
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
