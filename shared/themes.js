/* MasterLeague — temas videogame completos.
   Cada tema muda cores, fonte, botões, cards, navegação, tabelas e
   densidade (shared/themes.css). A escolha fica salva no aparelho e vale
   para plataforma, gestão e vendas. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MLThemes = api;
  if (root && root.document) api.boot(root);
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var STORAGE_KEY = 'masterleague-theme';
  var LEGACY_STORAGE_KEY = 'pc-theme';
  var DEFAULT_THEME = 'arcade-2002';

  var THEMES = [
    {
      id: 'arcade-2002',
      name: 'Arcade 2002',
      icon: '🕹️',
      tagline: 'Menu de jogo clássico',
      description: 'Botões inclinados, fonte condensada e listas compactas.'
    },
    {
      id: 'neon-arena',
      name: 'Neon Arena',
      icon: '🌌',
      tagline: 'Arena futurista',
      description: 'Vidro neon, botões arredondados e respiro generoso.'
    },
    {
      id: 'estadio-realista',
      name: 'Estádio Realista',
      icon: '🏟️',
      tagline: 'Dia de jogo',
      description: 'Claro e limpo, fonte clássica e leitura confortável.'
    },
    {
      id: 'retro-pixel',
      name: 'Retrô Pixel',
      icon: '👾',
      tagline: 'Console antigo',
      description: 'Quadrado, fonte de terminal e sombra pixelada.'
    }
  ];

  /* Ambientes antigos (só cor) viram o tema completo mais próximo. */
  var LEGACY = {
    'arena-neon': 'neon-arena',
    'noite-final': 'arcade-2002',
    'quadra-classica': 'estadio-realista',
    'por-do-sol': 'neon-arena',
    'oceano': 'neon-arena',
    'rosa-choque': 'neon-arena'
  };

  function normalize(theme) {
    var value = String(theme || '').trim().toLowerCase();
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === value) return value;
    }
    return LEGACY[value] || DEFAULT_THEME;
  }

  function meta(theme) {
    var id = normalize(theme);
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === id) return THEMES[i];
    }
    return THEMES[0];
  }

  function readSaved(win) {
    try {
      return normalize(
        win.localStorage.getItem(STORAGE_KEY) ||
        win.localStorage.getItem(LEGACY_STORAGE_KEY) ||
        DEFAULT_THEME
      );
    } catch (e) {
      return DEFAULT_THEME;
    }
  }

  function save(win, theme) {
    try {
      win.localStorage.setItem(STORAGE_KEY, theme);
      /* Compatibilidade com versões antigas da plataforma. */
      win.localStorage.setItem(LEGACY_STORAGE_KEY, theme);
    } catch (e) { /* aparelho sem armazenamento: tema vale na sessão */ }
  }

  function syncPicker(doc, theme) {
    var current = meta(theme);
    doc.querySelectorAll('[data-theme-choice]').forEach(function (button) {
      var selected = button.getAttribute('data-theme-choice') === current.id;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-checked', selected ? 'true' : 'false');
      button.setAttribute('tabindex', selected ? '0' : '-1');
    });
    doc.querySelectorAll('[data-theme-current]').forEach(function (el) {
      el.textContent = current.icon + ' ' + current.name;
    });
    doc.querySelectorAll('[data-theme-current-name]').forEach(function (el) {
      el.textContent = current.name;
    });
  }

  function apply(win, theme, options) {
    options = options || {};
    var id = normalize(theme);
    var doc = win.document;
    var previous = doc.documentElement.getAttribute('data-theme');
    doc.documentElement.setAttribute('data-theme', id);
    doc.documentElement.setAttribute('data-ml-theme', id);
    if (doc.body) doc.body.setAttribute('data-ml-theme', id);
    if (options.save !== false) save(win, id);
    syncPicker(doc, id);

    var reduced = false;
    try {
      reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { /* segue sem animação extra */ }
    if (!reduced && options.animate !== false && previous && previous !== id && doc.body) {
      doc.documentElement.classList.remove('ml-theme-changing');
      /* Reinicia a animação 3D mesmo em trocas seguidas. */
      void doc.documentElement.offsetWidth;
      doc.documentElement.classList.add('ml-theme-changing');
      win.clearTimeout(apply._timer);
      apply._timer = win.setTimeout(function () {
        doc.documentElement.classList.remove('ml-theme-changing');
      }, 650);
    }
    return id;
  }

  function closePanel(doc, toggle, panel, focusToggle) {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      if (focusToggle) toggle.focus();
    }
  }

  function initPicker(win) {
    var doc = win.document;
    var toggle = doc.querySelector('[data-theme-toggle]');
    var panel = doc.querySelector('[data-theme-panel]');
    if (!toggle || !panel || toggle.dataset.mlThemeReady) {
      syncPicker(doc, readSaved(win));
      return;
    }
    toggle.dataset.mlThemeReady = '1';

    toggle.addEventListener('click', function () {
      var opening = panel.hidden;
      panel.hidden = !opening;
      toggle.setAttribute('aria-expanded', opening ? 'true' : 'false');
      if (opening) {
        var selected = panel.querySelector('[data-theme-choice].active') ||
          panel.querySelector('[data-theme-choice]');
        if (selected) selected.focus({ preventScroll: true });
      }
    });

    panel.addEventListener('click', function (event) {
      var button = event.target.closest && event.target.closest('[data-theme-choice]');
      if (!button) return;
      apply(win, button.getAttribute('data-theme-choice'));
      closePanel(doc, toggle, panel, true);
    });

    panel.addEventListener('keydown', function (event) {
      var buttons = Array.prototype.slice.call(panel.querySelectorAll('[data-theme-choice]'));
      var index = buttons.indexOf(doc.activeElement);
      if (index < 0) return;
      var next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        next = buttons[(index + 1) % buttons.length];
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        next = buttons[(index - 1 + buttons.length) % buttons.length];
      } else if (event.key === 'Home') {
        next = buttons[0];
      } else if (event.key === 'End') {
        next = buttons[buttons.length - 1];
      }
      if (next) {
        event.preventDefault();
        next.focus();
        apply(win, next.getAttribute('data-theme-choice'));
      }
    });

    doc.addEventListener('click', function (event) {
      if (panel.hidden) return;
      if (event.target.closest && event.target.closest('[data-theme-picker]')) return;
      closePanel(doc, toggle, panel, false);
    });
    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closePanel(doc, toggle, panel, true);
    });
    syncPicker(doc, readSaved(win));
  }

  function boot(win) {
    /* Roda no <head>: aplica antes da primeira pintura, sem piscar. */
    apply(win, readSaved(win), { animate: false });
    if (win.document.readyState === 'loading') {
      win.document.addEventListener('DOMContentLoaded', function () {
        apply(win, readSaved(win), { animate: false });
        initPicker(win);
      });
    } else {
      initPicker(win);
    }
  }

  return {
    THEMES: THEMES,
    DEFAULT_THEME: DEFAULT_THEME,
    STORAGE_KEY: STORAGE_KEY,
    LEGACY_STORAGE_KEY: LEGACY_STORAGE_KEY,
    normalize: normalize,
    meta: meta,
    readSaved: readSaved,
    apply: apply,
    initPicker: initPicker,
    boot: boot
  };
});
