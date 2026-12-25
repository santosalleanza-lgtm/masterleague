/* MasterLeague — 3 temas simples e coloridos.
   Só muda a paleta: fonte, botões e menus são os mesmos em todos.
   Escolha salva no aparelho, vale para plataforma, gestão e vendas. */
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
  var DEFAULT_THEME = 'azul';

  var THEMES = [
    { id: 'azul', name: 'Azul', icon: '🔵', tagline: 'Escuro', description: 'Azul-marinho com amarelo.' },
    { id: 'verde', name: 'Verde', icon: '🟢', tagline: 'Claro', description: 'Claro, verde de quadra.' },
    { id: 'roxo', name: 'Roxo', icon: '🟣', tagline: 'Escuro', description: 'Roxo com verde-menta.' }
  ];

  /* Temas/ambientes antigos migram para a cor mais próxima. */
  var LEGACY = {
    'arcade-2002': 'azul', 'neon-arena': 'roxo', 'estadio-realista': 'verde',
    'retro-pixel': 'verde', 'arena-neon': 'roxo', 'noite-final': 'azul',
    'quadra-classica': 'verde', 'por-do-sol': 'roxo', 'oceano': 'azul',
    'rosa-choque': 'roxo'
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
      /* Reinicia a transição mesmo em trocas seguidas. */
      void doc.documentElement.offsetWidth;
      doc.documentElement.classList.add('ml-theme-changing');
      win.clearTimeout(apply._timer);
      apply._timer = win.setTimeout(function () {
        doc.documentElement.classList.remove('ml-theme-changing');
      }, 280);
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
