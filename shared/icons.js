/* MasterLeague Pro — ícones SVG de traço (estilo linha, 24x24) no lugar
   dos emojis. Dois usos:
   1) MLIcons.svg('trophy') devolve o SVG pronto para HTML;
   2) MLIcons.iconize(root) troca, depois de cada render, os emojis de
      títulos, botões, selos e menus pelo ícone equivalente. Emoji sem ícone
      mapeado e puramente decorativo (👋, 👇) some. Texto digitado pelo
      usuário (nomes de equipe, atletas) não é tocado: só elementos de
      interface da lista SELECTOR. */
(function (root) {
  'use strict';
  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z"/>',
    shirt: '<path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c-.5 1.7-2 3-4 3S8.5 4.7 8 3Z"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 9v11"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7.5 4 2.9-1.5 4.6h-5L8 10.4Z"/><path d="M12 3v4.5M16 10.4l4.4-1.6M14.5 15l2.7 3.9M9.5 15l-2.7 3.9M8 10.4 3.6 8.8"/>',
    bracket: '<path d="M4 5h5v6H4M4 13h5v6H4"/><path d="M9 8h4v8H9M13 12h7"/>',
    boot: '<path d="M4 4h6v7l7.5 3.2A3 3 0 0 1 20 17v1H4Z"/><path d="M4 18v2M9 18v2M14 18v2M19 18v2"/><path d="M10 8h3"/>',
    court: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.6"/><path d="M2.5 9.5h3v5h-3M21.5 9.5h-3v5h3"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5A3 3 0 0 1 16 10"/><path d="M12 13v4M8.5 21h7M9.5 17h5v4h-5Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8Z"/>',
    starFill: '<path fill="currentColor" d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8Z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    share: '<path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9.5" r="1.8"/><path d="m21 16-5-5-9 9"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    check: '<path d="M4 12.5 9.5 18 20 6.5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16 9.5"/>',
    alert: '<path d="M12 3.5 2.5 20h19Z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3Z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.8 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.7 7.5-9.5V6Z"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5v-5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-2.5 0-4-1.2-5.3-3L3 14.6a1.6 1.6 0 0 1 2.6-1.8L8 15"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    idCard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h3.5M14.5 13.5h3.5"/>',
    bench: '<path d="M3 11h18M5 11v8M19 11v8M4 7h16v4H4Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.9-3.4 3.4-5.2 6.5-5.2s5.6 1.8 6.5 5.2"/><path d="M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.5 14.9c2 .6 3.4 2.3 4 5.1"/>',
    key: '<circle cx="8" cy="15" r="4.5"/><path d="m11.3 11.7 8.7-8.7M16.5 6.5l2.5 2.5M14.5 8.5l2 2"/>',
    sparkles: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 4M12 17.3v.2"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    xCircle: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    flame: '<path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.8 3-5.6 3.5-9.3 2.8 1.6 4.5 4.2 4.5 6.5 1-.6 1.6-1.7 1.8-3 1.9 1.6 3.2 3.6 3.2 5.8 0 3.6-2.5 6.2-6.5 6.2Z"/>',
    wall: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9.3h18M3 14.7h18M9 4v5.3M15 4v5.3M6 9.3v5.4M12 9.3v5.4M18 9.3v5.4M9 14.7V20M15 14.7V20"/>',
    handshake: '<path d="m2.5 11.5 4-4 3 1 2.5-2 4 1.5 5.5 4-4 4"/><path d="m7 15 2.5 2.5M9.5 12.5 13 16M12 10.5l4 4M3 12l6 6.5c.8.8 2 .8 2.8 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h13M16.5 2.5 20 6l-3.5 3.5M20 13v2a3 3 0 0 1-3 3H4M7.5 21.5 4 18l3.5-3.5"/>',
    upload: '<path d="M12 16V4M7.5 8.5 12 4l4.5 4.5M4 16v3.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V16"/>',
    note: '<path d="M5 3.5h10l4 4V20.5H5Z"/><path d="M15 3.5v4h4M8.5 12h7M8.5 15.5h7"/>',
    chat: '<path d="M4 5h16v11H9l-5 4Z"/>',
    school: '<path d="M2 9.5 12 4l10 5.5-10 5.5Z"/><path d="M6 11.8V17c1.6 1.4 3.6 2 6 2s4.4-.6 6-2v-5.2"/>',
    zap: '<path d="M13 2.5 4.5 14H12l-1 7.5L19.5 10H12Z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
    printer: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14.5h10V21H7Z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
    download: '<path d="M12 4v12M7.5 11.5 12 16l4.5-4.5M4 20h16"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    live: '<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
    gloves: '<path d="M7 21v-4.5L4.5 13V7.5a1.5 1.5 0 0 1 3 0V11V5a1.5 1.5 0 0 1 3 0v6V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8l-2.5 2.5V21Z"/>',
    medal: '<path d="M8 3h8l-2.5 6h-3Z"/><circle cx="12" cy="15" r="6"/><path d="m12 12 1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 14.3l2-.3Z"/>',
    install: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7M9.5 11.5 12 14l2.5-2.5M10.5 18.5h3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  /* Emoji (como aparece no código) -> ícone. null = só remove. */
  var MAP = {
    '🏠': 'home', '👀': 'eye', '👁️': 'eye', '🙈': 'eyeOff', '🗂️': 'folder', '👕': 'shirt', '📊': 'table',
    '⚽': 'ball', '👟': 'boot', '🏟️': 'court', '🏆': 'trophy', '🗓️': 'calendar', '📅': 'calendar',
    '⏱️': 'timer', '📍': 'pin', '⭐': 'starFill', '☆': 'star', '🔗': 'link', '🔒': 'lock', '🔐': 'lock',
    '✅': 'checkCircle', '⚠️': 'alert', '➕': 'plus', '✏️': 'edit', '⏳': 'hourglass', '🚫': 'ban', '⛔': 'ban',
    '🎫': 'ticket', '🛡️': 'shield', '📋': 'clipboard', '✋': 'hand', '🪪': 'idCard', '🪑': 'bench',
    '🧑': 'user', '👥': 'users', '✨': 'sparkles', '❓': 'help', '❌': 'xCircle', '🔥': 'flame', '🧱': 'wall',
    '🤝': 'handshake', '🔎': 'search', '🔁': 'repeat', '📤': 'upload', '📝': 'note', '💬': 'chat',
    '🏫': 'school', '⚡': 'zap', '⏹': 'stop', '🖨️': 'printer', '↺': 'refresh', '➜': 'arrowRight',
    '→': null, '←': 'arrowLeft', '🖼️': 'image', '🧤': 'gloves', '📈': 'chart', '👋': null, '👇': null, '🔵': null, '🟢': null, '🟣': null, '🔴': 'live'
  };
  var CARD = { '🟨': 'yellow', '🟥': 'red' };
  function svg(name, cls) {
    var body = P[name];
    if (!body) return '';
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="1em" height="1em" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body + '</svg>';
  }
  var keys = Object.keys(MAP).concat(Object.keys(CARD)).sort(function (a, b) { return b.length - a.length; });
  var RE = new RegExp('(' + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\uFE0F?', 'g');
  var SELECTOR = 'h1,h2,h3,h4,button,.btn,.badge,.chip,.menu-icon,.match-top span,.meta span,.alert,th,label,summary,' +
    '.hero-crests-hint,.hero-meta span,.sheet-game,.bracket-when,.events-list li,.muted,.ml-kicker,.empty,.highlight .big,.live-strip h2,.toast,.req-note,.tag';
  function replaceIn(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) { RE.lastIndex = 0; if (RE.test(n.nodeValue)) nodes.push(n); }
    nodes.forEach(function (node) {
      if (!node.parentNode || node.parentNode.closest('input,textarea,select,[data-no-icons],.crest')) return;
      var frag = document.createDocumentFragment();
      var parts = node.nodeValue.split(RE);
      parts.forEach(function (part, i) {
        if (!part || part === '\uFE0F') return;
        if (i % 2 === 1) {
          var key = part.replace(/\uFE0F$/, '');
          if (CARD[key] || CARD[part]) {
            var c = document.createElement('span');
            c.className = 'card-chip card-' + (CARD[key] || CARD[part]);
            c.setAttribute('aria-label', (CARD[key] || CARD[part]) === 'yellow' ? 'amarelo' : 'vermelho');
            frag.appendChild(c);
            return;
          }
          var name = MAP[key] !== undefined ? MAP[key] : MAP[part];
          if (name) {
            var span = document.createElement('span');
            span.className = 'ico-wrap';
            span.innerHTML = svg(name);
            frag.appendChild(span);
          }
          return;
        }
        frag.appendChild(document.createTextNode(part));
      });
      node.parentNode.replaceChild(frag, node);
    });
  }
  function iconize(rootEl) {
    if (typeof document === 'undefined') return;
    rootEl = rootEl || document.body;
    var els = [];
    if (rootEl.matches && rootEl.matches(SELECTOR)) els.push(rootEl);
    Array.prototype.push.apply(els, rootEl.querySelectorAll(SELECTOR));
    els.forEach(function (el) { if (el.isConnected) replaceIn(el); });
  }
  var api = { svg: svg, iconize: iconize, names: Object.keys(P), map: MAP };
  root.MLIcons = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
