/* MasterLeague — limite de atletas por equipe.
   O organizador configura maxPlayersPerTeam na competição.
   Padrão: 15. Editar atleta já inscrito na mesma equipe continua
   permitido mesmo com elenco cheio; novo atleta (ou transferência
   para outra equipe) é bloqueado ao atingir o limite. */
(function () {
  'use strict';
  var DEFAULT_LIMIT = 15;
  function limit(comp) {
    var value = Number(comp && comp.maxPlayersPerTeam);
    if (!isFinite(value) || value < 1) return DEFAULT_LIMIT;
    return Math.floor(value);
  }
  function count(players, teamId) {
    return (players || []).filter(function (p) { return p && p.teamId === teamId; }).length;
  }
  function status(comp, players, teamId) {
    var max = limit(comp);
    var current = count(players, teamId);
    return {
      count: current,
      limit: max,
      remaining: Math.max(0, max - current),
      excess: Math.max(0, current - max),
      full: current >= max,
      over: current > max,
      near: current < max && max - current <= 2
    };
  }
  function canAdd(comp, players, teamId, existingPlayer) {
    if (existingPlayer && existingPlayer.teamId === teamId) return true;
    return !status(comp, players, teamId).full;
  }
  function blockedMessage(comp, players, team) {
    var s = status(comp, players, team && team.id);
    return '🚫 Limite atingido: ' + ((team && team.name) || 'esta equipe') +
      ' já tem ' + s.count + '/' + s.limit + ' atletas. ' +
      'Exclua um atleta ou aumente o limite da competição para cadastrar outro.';
  }
  var api = {
    DEFAULT_LIMIT: DEFAULT_LIMIT,
    limit: limit,
    count: count,
    status: status,
    canAdd: canAdd,
    blockedMessage: blockedMessage
  };
  if (typeof window !== 'undefined') window.MLRoster = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
