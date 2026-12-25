/* MasterLeague — mascote interativo original (goleiro estilizado SVG/CSS).
   Arte própria, sem referência a personagens de terceiros.
   - Cabeça e olhar seguem cursor/toque (variáveis CSS --look-x/--look-y/--head-r).
   - Botão troca o cenário do estádio: dia -> pôr do sol -> noite com refletores.
   - Transição cinematográfica (letterbox + varredura de luz) na troca de cena.
   Uso: <div data-ml-mascot></div> + mascot.css. Monta sozinho e observa
   conteúdo dinâmico (abertura/login da plataforma). */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var SCENES = [
    { id: 'dia', label: 'Estádio de dia', next: 'Ver pôr do sol' },
    { id: 'por-do-sol', label: 'Estádio ao pôr do sol', next: 'Acender refletores' },
    { id: 'noite', label: 'Estádio à noite, refletores acesos', next: 'Voltar ao dia' }
  ];
  var KEY = 'ml-mascot-scene';
  var sceneIdx = 0;
  try {
    var saved = localStorage.getItem(KEY);
    SCENES.forEach(function (s, i) { if (s.id === saved) sceneIdx = i; });
  } catch (e) { /* sem storage: começa de dia */ }
  var reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Goleiro original: formas geométricas próprias, uniforme verde/dourado ML,
     luvas grandes, bola sob o braço. Cabeça/olhos em grupos separados. */
  function mascotSVG() {
    return '' +
    '<svg class="ml-mascot-svg" viewBox="0 0 320 360" role="img" ' +
      'aria-label="Mascote goleiro da MasterLeague">' +
      '<defs>' +
        '<linearGradient id="mlJersey" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#18b866"/><stop offset="1" stop-color="#0a6e3c"/>' +
        '</linearGradient>' +
        '<linearGradient id="mlSkin" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#f2b183"/><stop offset="1" stop-color="#d98a54"/>' +
        '</linearGradient>' +
        '<radialGradient id="mlBall" cx=".35" cy=".3" r=".9">' +
          '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd8d2"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<ellipse class="ml-mascot-shadow" cx="160" cy="338" rx="86" ry="13"/>' +
      /* pernas + chuteiras */
      '<g class="ml-legs">' +
        '<path d="M138 252 L132 318 L156 318 L158 258 Z" fill="#123524"/>' +
        '<path d="M182 252 L188 318 L164 318 L162 258 Z" fill="#0d2a1c"/>' +
        '<path d="M128 318 h34 v12 h-40 q-4-12 6-12Z" fill="#f2c14e"/>' +
        '<path d="M160 318 h34 q10 0 6 12 h-40Z" fill="#e0aa35"/>' +
        '<rect x="134" y="238" width="52" height="26" rx="8" fill="#0b1f15"/>' +
      '</g>' +
      /* braço esquerdo segurando a bola */
      '<g class="ml-arm ml-arm-left">' +
        '<path d="M104 168 Q66 196 74 238" fill="none" stroke="url(#mlSkin)" stroke-width="24" stroke-linecap="round"/>' +
        '<path d="M104 168 Q84 182 78 200" fill="none" stroke="#0a6e3c" stroke-width="30" stroke-linecap="round"/>' +
        '<circle cx="76" cy="252" r="34" fill="url(#mlBall)"/>' +
        '<path d="M76 232 l14 11 -5 17 h-18 l-5-17Z" fill="#123524"/>' +
        '<path d="M48 240 q-6 14 4 26 M104 240 q6 14-4 26 M62 276 q14 8 28 0" fill="none" stroke="#123524" stroke-width="4"/>' +
        '<circle cx="76" cy="232" r="17" fill="#f6f8f6" stroke="#d7ded6" stroke-width="3"/>' +
        '<path d="M64 224 q12-8 24 0 M64 240 q12 8 24 0" fill="none" stroke="#18b866" stroke-width="4"/>' +
      '</g>' +
      /* tronco / camisa */
      '<path d="M104 150 Q160 128 216 150 L228 246 Q160 264 92 246 Z" fill="url(#mlJersey)"/>' +
      '<path d="M104 150 Q160 128 216 150 L220 182 Q160 162 100 182 Z" fill="#f2c14e"/>' +
      '<path d="M138 140 Q160 156 182 140 L176 162 Q160 172 144 162Z" fill="#0b1f15"/>' +
      '<path d="M116 158 L128 252 M204 158 L192 252" stroke="rgba(255,255,255,.35)" stroke-width="9"/>' +
      '<path d="M96 236 Q160 254 224 236 L228 246 Q160 264 92 246Z" fill="rgba(0,0,0,.22)"/>' +
      '<circle cx="196" cy="196" r="13" fill="#f2c14e" stroke="#fff" stroke-width="3"/>' +
      '<text x="196" y="201" text-anchor="middle" font-size="12" font-weight="900" fill="#123524">1</text>' +
      '<text x="160" y="222" text-anchor="middle" font-family="inherit" font-size="34" ' +
        'font-weight="900" fill="#ffffff" letter-spacing="1">ML</text>' +
      /* braço direito acenando (luva) */
      '<g class="ml-arm ml-arm-right">' +
        '<path d="M216 168 Q256 150 262 104" fill="none" stroke="url(#mlSkin)" stroke-width="24" stroke-linecap="round"/>' +
        '<path d="M216 168 Q240 158 250 140" fill="none" stroke="#0a6e3c" stroke-width="30" stroke-linecap="round"/>' +
        '<g class="ml-glove">' +
          '<rect x="240" y="58" width="46" height="52" rx="18" fill="#f6f8f6" stroke="#d7ded6" stroke-width="3"/>' +
          '<path d="M252 66 v34 M266 62 v38 M280 66 v34" stroke="#18b866" stroke-width="5" stroke-linecap="round"/>' +
          '<rect x="240" y="100" width="46" height="12" rx="6" fill="#f2c14e"/>' +
        '</g>' +
      '</g>' +
      /* cabeça que segue o olhar */
      '<g class="ml-head">' +
        '<rect x="146" y="118" width="28" height="26" rx="9" fill="url(#mlSkin)"/>' +
        '<ellipse cx="160" cy="86" rx="52" ry="56" fill="url(#mlSkin)"/>' +
        '<path d="M108 78 Q106 26 160 24 Q214 26 212 78 Q196 48 160 50 Q124 48 108 78Z" fill="#241611"/>' +
        '<path d="M108 66 Q160 34 212 66 L212 52 Q160 20 108 52Z" fill="#18b866"/>' +
        '<circle cx="160" cy="42" r="11" fill="#f2c14e"/>' +
        '<text x="160" y="47" text-anchor="middle" font-size="11" font-weight="900" fill="#123524">M</text>' +
        '<ellipse cx="106" cy="92" rx="9" ry="13" fill="url(#mlSkin)"/>' +
        '<ellipse cx="214" cy="92" rx="9" ry="13" fill="url(#mlSkin)"/>' +
        '<g class="ml-eyes">' +
          '<ellipse cx="138" cy="90" rx="13" ry="15" fill="#ffffff"/>' +
          '<ellipse cx="182" cy="90" rx="13" ry="15" fill="#ffffff"/>' +
          '<g class="ml-pupils">' +
            '<circle cx="138" cy="92" r="6.5" fill="#1b120c"/>' +
            '<circle cx="182" cy="92" r="6.5" fill="#1b120c"/>' +
            '<circle cx="140.5" cy="89.5" r="2.2" fill="#ffffff"/>' +
            '<circle cx="184.5" cy="89.5" r="2.2" fill="#ffffff"/>' +
          '</g>' +
          '<path class="ml-lids" d="M124 84 Q138 76 152 84 M168 84 Q182 76 196 84" fill="none" stroke="#241611" stroke-width="5" stroke-linecap="round"/>' +
        '</g>' +
        '<path d="M160 96 q5 10-3 14" fill="none" stroke="#b96f3e" stroke-width="4" stroke-linecap="round"/>' +
        '<path class="ml-smile" d="M138 122 Q160 138 182 122" fill="none" stroke="#7c3f21" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M124 76 Q138 68 152 76 M168 76 Q182 68 196 76" fill="none" stroke="#241611" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M132 132 Q160 146 188 132 Q182 152 160 154 Q138 152 132 132Z" fill="rgba(36,22,17,.20)"/>' +
        '<ellipse cx="122" cy="112" rx="10" ry="6" fill="#e8906a" opacity=".55"/>' +
        '<ellipse cx="198" cy="112" rx="10" ry="6" fill="#e8906a" opacity=".55"/>' +
      '</g>' +
    '</svg>';
  }

  function stadiumHTML() {
    return '<div class="ml-stadium" aria-hidden="true">' +
      '<div class="ml-sky"></div><div class="ml-sun"></div><div class="ml-stars"></div>' +
      '<div class="ml-stands"></div>' +
      '<div class="ml-flood ml-flood-l"><i></i><i></i><i></i><i></i></div>' +
      '<div class="ml-flood ml-flood-r"><i></i><i></i><i></i><i></i></div>' +
      '<div class="ml-beams"></div>' +
      '<div class="ml-pitch"></div>' +
      '<div class="ml-letterbox ml-letterbox-top"></div>' +
      '<div class="ml-letterbox ml-letterbox-bottom"></div>' +
      '<div class="ml-sweep"></div>' +
    '</div>';
  }

  function mount(el) {
    if (!el || el.dataset.mlMascotDone) return;
    el.dataset.mlMascotDone = '1';
    el.classList.add('ml-mascot-scene');
    el.setAttribute('data-scene', SCENES[sceneIdx].id);
    el.innerHTML = stadiumHTML() +
      '<div class="ml-mascot">' + mascotSVG() + '</div>' +
      '<button type="button" class="ml-scene-btn" aria-live="polite"></button>';
    var btn = el.querySelector('.ml-scene-btn');
    function paint() {
      el.setAttribute('data-scene', SCENES[sceneIdx].id);
      btn.innerHTML = '<span aria-hidden="true">' +
        (SCENES[sceneIdx].id === 'dia' ? '🌇' : SCENES[sceneIdx].id === 'por-do-sol' ? '💡' : '☀️') +
        '</span> ' + SCENES[sceneIdx].next;
      btn.setAttribute('aria-label',
        SCENES[sceneIdx].label + '. Botão: ' + SCENES[sceneIdx].next + '.');
    }
    paint();
    el.addEventListener('pointerdown', function () {
      document.dispatchEvent(new Event('ml-mascot-interact'));
    });
    btn.addEventListener('click', function () {
      sceneIdx = (sceneIdx + 1) % SCENES.length;
      try { localStorage.setItem(KEY, SCENES[sceneIdx].id); } catch (e) {}
      /* sincroniza todas as cenas da página (abertura + vendas) */
      document.querySelectorAll('.ml-mascot-scene').forEach(function (s) {
        s.setAttribute('data-scene', SCENES[sceneIdx].id);
        if (!reduced) {
          s.classList.remove('ml-scene-cut');
          void s.offsetWidth; /* reinicia a transição cinematográfica */
          s.classList.add('ml-scene-cut');
        }
        var b = s.querySelector('.ml-scene-btn');
        if (b) b.dispatchEvent(new Event('ml-scene-sync'));
      });
      paint();
    });
    btn.addEventListener('ml-scene-sync', paint);
  }

  function mountAll(root) {
    (root || document).querySelectorAll('[data-ml-mascot]').forEach(mount);
  }

  /* olhar/cabeça seguem cursor e toque, com suavização */
  var target = { x: 0, y: 0 }, current = { x: 0, y: 0 }, raf = null;
  function applyLook() {
    current.x += (target.x - current.x) * 0.12;
    current.y += (target.y - current.y) * 0.12;
    document.querySelectorAll('.ml-mascot-scene').forEach(function (s) {
      s.style.setProperty('--look-x', (current.x * 7).toFixed(2) + 'px');
      s.style.setProperty('--look-y', (current.y * 5).toFixed(2) + 'px');
      s.style.setProperty('--head-r', (current.x * 7).toFixed(2) + 'deg');
      s.style.setProperty('--head-x', (current.x * 6).toFixed(2) + 'px');
      s.style.setProperty('--head-y', (current.y * 4).toFixed(2) + 'px');
    });
    if (Math.abs(target.x - current.x) > 0.002 || Math.abs(target.y - current.y) > 0.002) {
      raf = requestAnimationFrame(applyLook);
    } else { raf = null; }
  }
  function onPointer(e) {
    var scene = document.querySelector('.ml-mascot-scene');
    if (!scene) return;
    var r = scene.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height * 0.38;
    target.x = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)));
    target.y = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)));
    if (reduced) { current.x = target.x; current.y = target.y; }
    if (!raf) raf = requestAnimationFrame(applyLook);
  }

  function init() {
    mountAll(document);
    document.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('pointerdown', onPointer, { passive: true });
    var app = document.getElementById('app');
    if (app && window.MutationObserver) {
      var queued = false;
      new MutationObserver(function () {
        if (queued) return; queued = true;
        requestAnimationFrame(function () { queued = false; mountAll(app); });
      }).observe(app, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }

  /* exposto p/ testes */
  window.MLMascot = { scenes: SCENES, svg: mascotSVG, mount: mount };
})();
