/*
 * shared/seed.js — Estado inicial de demonstração da MasterLeague.
 *
 * Expõe: window.PCSeed() -> state (objeto novo a cada chamada)
 *
 * Formato do estado (contrato entre plataforma/, gestao/ e shared/store.js):
 * {
 *   clients:      [{ id, name, responsible, contact, active, accessCode,
 *                    salePaid, maintenancePaid, maintenanceDue, notes, authUid? }],
 *   accounts:     [{ id, clientId, name, email, provider, passwordHash?,
 *                    authUid?, createdAt }]  (login do organizador; ver auth.js)
 *   competitions: [{ id, clientId, name, modality, categories[], venue, format,
 *                    fee, slots, maxPlayersPerTeam, status, public, coverPhoto? }],
 *   teams:        [{ id, clientId, competitionId, schoolId, name, category,
 *                    code, coach, contact, logoUrl, public }],
 *   schools:      [{ id, clientId, name, contact, logoUrl }],
 *   players:      [{ id, clientId, competitionId, teamId, name, birthDate,
 *                    document, category, position, number, photoUrl, demo }],
 *   documents:    [{ id, clientId, competitionId, teamId, playerId, type,
 *                    status, url, demo }],
 *   matches:      [{ id, clientId, competitionId, category, round, date, time,
 *                    venue, homeId, awayId, homeScore, awayScore, durationMin, startedAt, starPlayerId,
 *                    status, public }],
 *   events:       [{ id, clientId, competitionId, matchId, teamId, playerId,
 *                    playerName, type, minute, public }],
 *   payments:     [{ id, clientId, type: 'venda'|'manutencao', amount,
 *                    paidAt, due }]
 * }
 *
 * ATENÇÃO: atletas, documentos, jogos e eventos abaixo são FICTÍCIOS (demo: true
 * onde aplicável), criados só para tabela e artilharia funcionarem na demonstração.
 * Nenhum dado real de menor de idade entra neste arquivo.
 */
(function () {
  'use strict';

  function slug(s) {
    return String(s)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  window.PCSeed = function PCSeed() {
    var LIGA = 'cliente-liga-prime';
    var COMP_LIGA = 'comp-liga-prime-demo';
    var COMP_TACA = 'comp-taca-joao-weren';

    var clients = [
      {
        id: LIGA,
        name: 'Liga Prime',
        responsible: 'Robert Almeida',
        contact: '@liga_primeoficial',
        active: true,
        accessCode: 'ORG-E3TG-YPJ8-8R4D',
        salePaid: true,
        maintenancePaid: false,
        maintenanceDue: '',
        notes: 'Cliente MasterLeague — condição de lançamento R$ 299 + R$ 50/mês opcional. Venda paga em 24/12/2026.',
        authUid: ''
      }
    ];

    var competitions = [
      {
        id: COMP_LIGA,
        clientId: LIGA,
        name: 'Liga Prime',
        modality: 'Futsal',
        categories: ['SUB9', 'SUB11', 'SUB15'],
        venue: 'Quadra Stochero — Alvorada/RS',
        format: 'Pontos corridos (3ª edição)',
        fee: 0,
        slots: 9, maxPlayersPerTeam: 15,
        startDate: '2026-12-20', seasonYear: 2026, status: 'em_andamento',
        public: true,
        // Foto de capa de exemplo enviada pelo Aimoré (fundo fraco dos cards;
        // organizador troca/remove no formulário da competição).
        coverPhoto: 'assets/liga-prime-cover.jpg'
      },
      {
        id: COMP_TACA,
        clientId: 'admin',
        name: 'Taça João Weren',
        modality: 'Futsal',
        categories: ['SUB9', 'SUB11'],
        venue: 'Quadra Mayer — Alvorada/RS',
        format: 'Grupos + mata-mata', groupCount: 4, qualifiersPerGroup: 2,
        groupsSimulationSeeded: true, simulationNote: 'Simulação: 4 grupos por categoria; equipes marcadas como simulação completam a chave.',
        fee: 150,
        slots: 24, maxPlayersPerTeam: 15,
        startDate: '2027-03-06', seasonYear: 2027,
        status: 'inscricoes',
        public: true
      }
    ];

    // 9 equipes públicas da Liga Prime (3 por categoria na demonstração).
    var teamDefs = [
      { name: 'Caracas', category: 'SUB9' },
      { name: 'Arecuja', category: 'SUB9' },
      { name: 'Atlético Baixada', category: 'SUB9' },
      { name: 'Projeto Porto Novo', category: 'SUB11' },
      { name: 'AFCA', category: 'SUB11' },
      { name: 'Scuola Calcio Roma', category: 'SUB11' },
      { name: 'Alleanza', category: 'SUB15' },
      { name: 'Seja Livre 2023', category: 'SUB15' },
      { name: 'AGEC', category: 'SUB15' }
    ];

    var schools = [];
    var teams = [];
    teamDefs.forEach(function (def, i) {
      var schoolId = 'escola-' + slug(def.name);
      schools.push({
        id: schoolId,
        clientId: LIGA,
        name: def.name,
        contact: '',
        logoUrl: ''
      });
      teams.push({
        id: 'equipe-' + slug(def.name) + '-' + slug(def.category),
        clientId: LIGA,
        competitionId: COMP_LIGA,
        schoolId: schoolId,
        name: def.name,
        category: def.category,
        // Código de elenco de demonstração (trocar em produção; ver README).
        accessCode: 'MLDE' + String(i + 1).padStart(2, '0'),
        legacyAccessCodes: ['EQUIPE-DEMO-' + String(i + 1).padStart(2, '0')],
        coach: '',
        contact: '',
        logoUrl: '', activeInCompetition: true,
        public: true
      });
    });

    // Taça João Weren (clientId 'admin', Quadra Mayer): escolas/equipes
    // cadastradas nas categorias SUB9 e SUB11. Sem logo enviada, a tela usa
    // o escudo generalizado gerado a partir do nome (logoMode 'gerado').
    /* Simulação pedida pelo Aimoré: 12 equipes por categoria = 4 grupos de
       3, jogos entre elas e mata-mata (quartas/semi/final). As equipes de
       simulação são marcadas simulated:true e aparecem com selo na tela —
       não são participantes reais confirmados. */
    var simulatedNames = ['Falcões', 'Águias', 'Tubarões', 'Leões', 'Tigres', 'Lobos', 'Panteras', 'Guerreiros'];
    var tacaDefs = [
      { name: 'Caracas', category: 'SUB9' },
      { name: 'Arecuja', category: 'SUB9' },
      { name: 'Atlético Baixada', category: 'SUB9' },
      { name: 'Alleanza', category: 'SUB9' },
      { name: 'Projeto Porto Novo', category: 'SUB11' },
      { name: 'AFCA', category: 'SUB11' },
      { name: 'Scuola Calcio Roma', category: 'SUB11' },
      { name: 'Alleanza', category: 'SUB11' }
    ];
    ['SUB9', 'SUB11'].forEach(function (cat) {
      simulatedNames.forEach(function (name) {
        tacaDefs.push({ name: name, category: cat, simulated: true });
      });
    });
    tacaDefs.forEach(function (def, i) {
      var schoolId = 'escola-' + slug(def.name) + '-taca';
      if (!schools.some(function (x) { return x.id === schoolId; })) {
        schools.push({ id: schoolId, clientId: 'admin', name: def.name, contact: '', logoUrl: '', logoMode: 'gerado' });
      }
      teams.push({
        id: 'equipe-' + slug(def.name) + '-taca-' + slug(def.category),
        clientId: 'admin', competitionId: COMP_TACA, schoolId: schoolId,
        name: def.name, category: def.category,
        accessCode: 'MLTA' + String(i + 1).padStart(2, '0'),
        legacyAccessCodes: ['EQUIPE-TACA-' + String(i + 1).padStart(2, '0')],
        coach: '', contact: '', logoUrl: '', logoMode: 'gerado', activeInCompetition: true,
        simulated: !!def.simulated, public: true
      });
    });

    // ---- Atletas e documentos FICTÍCIOS (demo) ----
    var firstNames = ['Arthur', 'Bernardo', 'Caio', 'Davi', 'Enzo', 'Felipe', 'Gabriel', 'Heitor', 'Igor', 'João'];
    var lastNames = ['Demo', 'Exemplo', 'Fictício', 'Teste', 'Amostra'];
    var positions = ['Goleiro', 'Fixo', 'Ala', 'Ala', 'Pivô', 'Ala', 'Fixo', 'Pivô'];
    var players = [];
    var documents = [];

    teams
      .filter(function (t) { return t.competitionId === COMP_LIGA; })
      .forEach(function (team, ti) {
        for (var p = 0; p < 8; p++) {
          var pid = 'atleta-demo-' + (ti + 1) + '-' + (p + 1);
          players.push({
            id: pid,
            clientId: LIGA,
            competitionId: COMP_LIGA,
            teamId: team.id,
            name: firstNames[(ti + p) % firstNames.length] + ' ' + lastNames[p % lastNames.length] + ' (demo)',
            birthDate: '',
            document: 'DEMO-' + (ti + 1) + '-' + (p + 1),
            category: team.category,
            position: positions[p],
            lineup: p < 5 ? 'titular' : 'reserva',
            number: p + 1,
            photoUrl: '',
            demo: true
          });
          documents.push({
            id: 'doc-demo-' + (ti + 1) + '-' + (p + 1),
            clientId: LIGA,
            competitionId: COMP_LIGA,
            teamId: team.id,
            playerId: pid,
            type: 'documento_ficticio',
            status: 'aprovado',
            url: '',
            demo: true
          });
        }
      });

    // ---- Jogos e eventos FICTÍCIOS (demo), coerentes entre si ----
    // Por categoria: turno único entre as 3 equipes. Os 2 primeiros jogos de
    // cada categoria já aconteceram (placar + gols lançados); o 3º está agendado.
    var matches = [];
    var events = [];
    var goalPlan = [
      { home: 3, away: 1 },
      { home: 2, away: 2 }
    ];

    ['SUB9', 'SUB11', 'SUB15'].forEach(function (cat, ci) {
      var catTeams = teams.filter(function (t) {
        return t.competitionId === COMP_LIGA && t.category === cat;
      });
      var pairs = [[0, 1], [2, 0], [1, 2]];
      pairs.forEach(function (pair, mi) {
        var home = catTeams[pair[0]];
        var away = catTeams[pair[1]];
        var finished = mi < 2;
        var matchId = 'jogo-demo-' + slug(cat) + '-' + (mi + 1);
        matches.push({
          id: matchId,
          clientId: LIGA,
          competitionId: COMP_LIGA,
          category: cat,
          round: mi + 1,
          date: finished ? '2026-03-0' + (7 + ci) : '2026-03-14',
          time: ['09:00', '10:00', '11:00'][mi],
          venue: 'Quadra Stochero — Alvorada/RS',
          homeId: home.id,
          awayId: away.id,
          durationMin: 40,
          startedAt: '',
          starPlayerId: '',
          starTeamId: '',
          homeScore: finished ? goalPlan[mi].home : null,
          awayScore: finished ? goalPlan[mi].away : null,
          status: finished ? 'encerrado' : 'agendado',
          public: true,
          demo: true
        });

        if (finished) {
          [['home', home, goalPlan[mi].home], ['away', away, goalPlan[mi].away]].forEach(function (side) {
            var team = side[1];
            var goals = side[2];
            var teamPlayers = players.filter(function (pl) { return pl.teamId === team.id; });
            for (var g = 0; g < goals; g++) {
              // Artilharia demo: concentra gols no pivô (índice 4) e num ala (2).
              var scorer = teamPlayers[g % 2 === 0 ? 4 : 2];
              events.push({
                id: 'evento-demo-' + matchId + '-' + side[0] + '-' + (g + 1),
                clientId: LIGA,
                competitionId: COMP_LIGA,
                matchId: matchId,
                teamId: team.id,
                playerId: scorer.id,
                playerName: scorer.name,
                type: 'gol',
                minute: 5 + g * 7,
                public: true,
                demo: true
              });
            }
          });
        }
      });
    });

    /* Taça João Weren — simulação 4 grupos + mata-mata por categoria,
       gerada pelo módulo reutilizável shared/tournament.js. Classificados
       entram como placeholder (1º A, 2º D...) e só viram equipe quando o
       grupo termina; idem vencedor das quartas/semi. */
    if (window.MLTournament) {
      ['SUB9', 'SUB11'].forEach(function (cat, ci) {
        var catTeams = teams.filter(function (t) {
          return t.competitionId === COMP_TACA && t.category === cat;
        });
        var built = window.MLTournament.build({
          teamIds: catTeams.map(function (t) { return t.id; }),
          groupCount: 4, qualifiersPerGroup: 2
        });
        window.MLTournament.schedule(built.matches, {
          startDate: '2027-03-06', venue: 'Quadra Mayer — Alvorada/RS',
          durationMin: 40, firstHour: ci === 0 ? 9 : 14
        });
        built.matches.forEach(function (spec, mi) {
          matches.push({
            id: 'jogo-taca-' + slug(cat) + '-' + (spec.phase === 'grupos'
              ? 'grupo-' + spec.group.toLowerCase() + '-r' + spec.round + '-' + mi
              : spec.bracketKey.toLowerCase()),
            clientId: 'admin', competitionId: COMP_TACA, category: cat,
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
    }

    return {
      clients: clients,
      accounts: [],
      competitions: competitions,
      teams: teams,
      schools: schools,
      players: players,
      documents: documents,
      matches: matches,
      events: events,
      payments: [{ id: 'pag-liga-prime-venda', clientId: LIGA, type: 'venda', amount: 299, paidAt: '2026-12-24', due: '' }]
    };
  };
})();
