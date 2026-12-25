/* MasterLeague — elegibilidade por idade e equipe ativa na competição.
   Regra: SUB9 aceita quem completa no máximo 9 anos no ano da competição
   (seasonYear; padrão: ano da data de início; sem data, ano atual).
   Ex.: nascido em 2015 na SUB9 de 2026/2027 está acima da idade. */
(function () {
  'use strict';
  function categoryLimit(category) {
    var m = String(category || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
      .match(/^(?:SUB|U)(\d{1,2})$/);
    return m ? Number(m[1]) : null;
  }
  function competitionYear(comp, now) {
    var explicit = Number(comp && comp.seasonYear);
    if (explicit >= 2000 && explicit <= 2100) return explicit;
    var start = String((comp && (comp.startDate || comp.date)) || '').slice(0, 4);
    if (/^\d{4}$/.test(start)) return Number(start);
    return (now || new Date()).getFullYear();
  }
  function birthYear(player) {
    var v = String((player && (player.birth || player.birthDate)) || '').slice(0, 4);
    return /^\d{4}$/.test(v) ? Number(v) : null;
  }
  function ageIssue(player, comp, now) {
    var limit = categoryLimit(player && player.category);
    var born = birthYear(player);
    if (!limit || !born) return null;
    var year = competitionYear(comp, now);
    var age = year - born;
    if (age <= limit) return null;
    return {
      category: player.category, limit: limit, birthYear: born,
      competitionYear: year, ageInYear: age,
      message: '⚠️ Idade acima da categoria: nasceu em ' + born + ', completa ' + age +
        ' anos em ' + year + ' e a categoria ' + player.category + ' é até ' + limit + ' anos.'
    };
  }
  function ageBlocked(player, comp, now) {
    return !!ageIssue(player, comp, now) && !(player && player.ageExceptionApproved);
  }
  function teamActive(team) {
    return !!team && team.activeInCompetition !== false && team.status !== 'desistente';
  }
  var api = { categoryLimit: categoryLimit, competitionYear: competitionYear,
    birthYear: birthYear, ageIssue: ageIssue, ageBlocked: ageBlocked, teamActive: teamActive };
  if (typeof window !== 'undefined') window.MLEligibility = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
