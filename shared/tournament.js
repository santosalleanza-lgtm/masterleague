/*
 * shared/tournament.js — Gerador reutilizável de grupos + mata-mata.
 *
 * Expõe window.MLTournament (e module.exports nos testes Node):
 *   build({ teamIds, groupCount, qualifiersPerGroup })
 *     -> { groups: [{ id, name, teamIds }], matches: [spec] }
 *   resolveMatches(matches, events) -> cópias com homeId/awayId preenchidos
 *     quando o classificado/vencedor já é conhecido (placeholder 1º A etc.
 *     enquanto a fase de grupos não termina).
 *   standings(teamIds, matches, events)
 *   winnerOf(match)
 *   schedule(matches, { startDate, venue, durationMin, firstTime })
 *
 * Spec de jogo: { phase: 'grupos'|'mata-mata', group, round, bracketKey,
 *   stageLabel, homeId, awayId, homeSlot, awaySlot }
 * Slot: { type: 'group', group: 'A', position: 1, label: '1º A' } ou
 *       { type: 'winner', matchKey: 'QF1', label: 'Vencedor QF1' }.
 * Sem dependência de DOM/estado: plataforma, seed e testes usam igual.
 */
(function (root) {
  'use strict';

  function groupLetter(i) { return String.fromCharCode(65 + i); }

  /* Distribui em serpentina (A B C D D C B A...) para equilibrar os grupos
     na ordem em que as equipes foram cadastradas/semeadas. */
  function distribute(teamIds, groupCount) {
    var groups = [];
    for (var g = 0; g < groupCount; g++) {
      groups.push({ id: groupLetter(g), name: 'Grupo ' + groupLetter(g), teamIds: [] });
    }
    teamIds.forEach(function (id, i) {
      var cycle = Math.floor(i / groupCount);
      var pos = i % groupCount;
      var idx = cycle % 2 ? groupCount - 1 - pos : pos;
      groups[idx].teamIds.push(id);
    });
    return groups;
  }

  function roundRobinPairs(teamIds) {
    var ids = teamIds.slice();
    if (ids.length % 2) ids.push(null);
    var n = ids.length, rounds = [], rotating = ids.slice();
    for (var r = 0; r < n - 1; r++) {
      var round = [];
      for (var i = 0; i < n / 2; i++) {
        var home = rotating[i], away = rotating[n - 1 - i];
        if (home && away) round.push(r % 2 ? { homeId: away, awayId: home } : { homeId: home, awayId: away });
      }
      rounds.push(round);
      rotating.splice(1, 0, rotating.pop());
    }
    return rounds;
  }

  var STAGES = {
    16: ['Oitavas de final', 'OF'],
    8: ['Quartas de final', 'QF'],
    4: ['Semifinais', 'SF'],
    2: ['Final', 'F']
  };

  function build(opts) {
    opts = opts || {};
    var teamIds = (opts.teamIds || []).filter(Boolean);
    var groupCount = Math.max(2, Number(opts.groupCount) || 4);
    var qualifiers = Math.max(1, Number(opts.qualifiersPerGroup) || 2);
    var totalQualified = groupCount * qualifiers;
    if (!STAGES[totalQualified] && totalQualified !== 2) {
      throw new Error('Classificados no total precisam ser 4, 8 ou 16 (grupos × classificados por grupo).');
    }
    if (teamIds.length < groupCount * Math.max(2, qualifiers)) {
      throw new Error('Equipes insuficientes: cada grupo precisa de pelo menos ' +
        Math.max(2, qualifiers) + ' equipes ativas.');
    }
    var groups = distribute(teamIds, groupCount);
    var matches = [];

    groups.forEach(function (group) {
      roundRobinPairs(group.teamIds).forEach(function (round, rIdx) {
        round.forEach(function (pair) {
          matches.push({
            phase: 'grupos', group: group.id, round: rIdx + 1, bracketKey: '',
            stageLabel: 'Grupo ' + group.id + ' · Rodada ' + (rIdx + 1),
            homeId: pair.homeId, awayId: pair.awayId, homeSlot: null, awaySlot: null
          });
        });
      });
    });

    /* Semeadura cruzada: 1ºs primeiro, depois 2ºs; 1ºA × 2ºD, 1ºB × 2ºC...
       (nunca cai no próprio grupo na primeira fase do mata-mata). */
    var seeds = [];
    for (var pos = 1; pos <= qualifiers; pos++) {
      groups.forEach(function (group) {
        seeds.push({ type: 'group', group: group.id, position: pos, label: pos + 'º ' + group.id });
      });
    }
    var current = [];
    for (var i = 0; i < totalQualified / 2; i++) {
      current.push({ homeSlot: seeds[i], awaySlot: seeds[totalQualified - 1 - i] });
    }
    var bracketRound = 1;
    while (current.length) {
      var stage = STAGES[current.length * 2] || ['Mata-mata', 'MM'];
      var next = [];
      current.forEach(function (pair, idx) {
        var key = stage[1] + (current.length === 1 ? '' : String(idx + 1));
        matches.push({
          phase: 'mata-mata', group: '', round: bracketRound, bracketKey: key,
          stageLabel: stage[0] + (current.length === 1 ? '' : ' · Jogo ' + (idx + 1)),
          homeId: '', awayId: '', homeSlot: pair.homeSlot, awaySlot: pair.awaySlot
        });
        if (current.length > 1 && idx % 2 === 0) {
          next.push({
            homeSlot: { type: 'winner', matchKey: key, label: 'Vencedor ' + key },
            awaySlot: null // preenchido no par seguinte
          });
        } else if (current.length > 1) {
          next[next.length - 1].awaySlot = { type: 'winner', matchKey: key, label: 'Vencedor ' + key };
        }
      });
      current = next;
      bracketRound++;
    }
    return { groups: groups, matches: matches, groupCount: groupCount, qualifiersPerGroup: qualifiers };
  }

  function standings(teamIds, matches, events) {
    var rows = {};
    (teamIds || []).forEach(function (id) {
      rows[id] = { teamId: id, pts: 0, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, yellow: 0, red: 0, live: false };
    });
    (matches || []).forEach(function (m) {
      if (m.phase === 'mata-mata') return;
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
    (events || []).forEach(function (e) {
      var row = rows[e.teamId];
      if (!row) return;
      if (e.type === 'amarelo') row.yellow++;
      if (e.type === 'vermelho') row.red++;
    });
    return Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) {
      return b.pts - a.pts || b.wins - a.wins || (b.gf - b.ga) - (a.gf - a.ga) ||
        b.gf - a.gf || a.red - b.red || a.yellow - b.yellow ||
        String(a.teamId).localeCompare(String(b.teamId));
    });
  }

  function winnerOf(match) {
    if (!match || match.status !== 'encerrado') return '';
    if (match.winnerId) return match.winnerId;
    var hs = Number(match.homeScore) || 0, as = Number(match.awayScore) || 0;
    if (hs === as) return ''; // empate no mata-mata: aguarda decisão/pênaltis
    return hs > as ? (match.homeId || '') : (match.awayId || '');
  }

  function groupTeamIds(matches, category, group) {
    var ids = [];
    matches.forEach(function (m) {
      if (m.phase !== 'grupos' || m.group !== group) return;
      if (category && (m.category || '') !== category) return;
      [m.homeId, m.awayId].forEach(function (id) { if (id && ids.indexOf(id) < 0) ids.push(id); });
    });
    return ids;
  }
  function groupComplete(matches, category, group) {
    var list = matches.filter(function (m) {
      return m.phase === 'grupos' && m.group === group && (!category || (m.category || '') === category);
    });
    return list.length > 0 && list.every(function (m) { return m.status === 'encerrado'; });
  }

  /* Preenche homeId/awayId dos jogos de mata-mata cujos slots já são
     conhecidos. Grupo só classifica quando TODOS os jogos dele encerram;
     vencedor só entra quando o jogo anterior encerra com vencedor. */
  function resolveMatches(matches, events) {
    var resolved = (matches || []).map(function (m) {
      var copy = {};
      Object.keys(m).forEach(function (k) { copy[k] = m[k]; });
      return copy;
    });
    function slotTeam(match, slot) {
      if (!slot) return '';
      if (slot.type === 'group') {
        if (!groupComplete(resolved, match.category || '', slot.group)) return '';
        var ids = groupTeamIds(resolved, match.category || '', slot.group);
        var table = standings(ids, resolved.filter(function (m) {
          return m.phase === 'grupos' && m.group === slot.group &&
            (m.category || '') === (match.category || '');
        }), events);
        var row = table[Number(slot.position) - 1];
        return row ? row.teamId : '';
      }
      if (slot.type === 'winner') {
        var prev = resolved.filter(function (m) {
          return m.phase === 'mata-mata' && m.bracketKey === slot.matchKey &&
            (m.category || '') === (match.category || '') &&
            (m.competitionId || '') === (match.competitionId || '');
        })[0];
        return prev ? winnerOf(prev) : '';
      }
      return '';
    }
    resolved
      .filter(function (m) { return m.phase === 'mata-mata'; })
      .sort(function (a, b) { return (Number(a.round) || 0) - (Number(b.round) || 0); })
      .forEach(function (m) {
        if (m.homeSlot) m.homeId = slotTeam(m, m.homeSlot);
        if (m.awaySlot) m.awayId = slotTeam(m, m.awaySlot);
      });
    return resolved;
  }

  function slotLabel(match, side) {
    var slot = side === 'home' ? match.homeSlot : match.awaySlot;
    return slot && slot.label ? slot.label : 'A definir';
  }

  /* Datas semanais a partir do início: rodadas de grupo, depois cada
     fase do mata-mata. Horários escalonados por jogo do dia. */
  function schedule(matches, opts) {
    opts = opts || {};
    var start = opts.startDate ? new Date(String(opts.startDate).slice(0, 10) + 'T12:00:00') : null;
    var firstHour = Number(opts.firstHour == null ? 9 : opts.firstHour);
    var byWeek = {};
    matches.forEach(function (m) {
      var week = m.phase === 'mata-mata'
        ? 10 + (Number(m.round) || 1)
        : (Number(m.round) || 1);
      byWeek[week] = byWeek[week] || [];
      byWeek[week].push(m);
    });
    var weeks = Object.keys(byWeek).map(Number).sort(function (a, b) { return a - b; });
    weeks.forEach(function (week, wi) {
      byWeek[week].forEach(function (m, i) {
        if (start && !isNaN(start)) {
          var d = new Date(start.getTime() + wi * 7 * 86400000);
          m.date = d.toISOString().slice(0, 10);
        } else m.date = m.date || '';
        var hour = firstHour + (i % 4);
        m.time = String(hour).padStart(2, '0') + ':00';
        m.venue = opts.venue || m.venue || '';
        m.durationMin = Number(opts.durationMin) || m.durationMin || 40;
      });
    });
    return matches;
  }

  var api = {
    distribute: distribute,
    roundRobinPairs: roundRobinPairs,
    build: build,
    standings: standings,
    winnerOf: winnerOf,
    groupComplete: groupComplete,
    groupTeamIds: groupTeamIds,
    resolveMatches: resolveMatches,
    slotLabel: slotLabel,
    schedule: schedule
  };
  root.MLTournament = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
