/*
 * shared/store.js — Camada de dados da MasterLeague.
 *
 * Expõe: window.PCStore = {
 *   mode: 'demo' | 'firebase',
 *   load():  Promise<state>,
 *   save(state): Promise<void>,
 *   upload(path, file): Promise<url>
 * }
 *
 * Dois modos:
 *  - DEMO (padrão): estado salvo no localStorage ('pc_state_v2'); na primeira
 *    vez, nasce do seed de shared/seed.js (window.PCSeed). Upload devolve uma
 *    data URL (só para demonstração — arquivos grandes estouram o localStorage).
 *  - FIREBASE: se window.PC_FIREBASE_CONFIG (shared/firebase-config.js) tiver
 *    uma configuração válida, usa Firebase compat (Firestore + Storage),
 *    carregando o SDK do CDN oficial do Google se ele ainda não estiver na
 *    página. Cada coleção do estado vira uma coleção do Firestore com o
 *    mesmo nome (clients, accounts, competitions, teams, schools, players, documents,
 *    matches, events, payments) e o id do documento é o id do objeto.
 *    save() faz upsert de tudo e apaga o que foi removido (comparando com os
 *    ids vistos no último load/save). upload() envia para o Storage e devolve
 *    a URL de download.
 *
 * Ordem de carregamento nas páginas:
 *   <script src="../shared/firebase-config.js"></script>  (opcional)
 *   <script src="../shared/seed.js"></script>
 *   <script src="../shared/store.js"></script>
 */
(function () {
  'use strict';

  var COLLECTIONS = [
    'clients', 'accounts', 'competitions', 'teams', 'schools', 'players',
    'documents', 'matches', 'events', 'payments'
  ];
  var LS_KEY = 'pc_state_v2'; // v2: força seed corrigido (código real do cliente Liga Prime)
  var SDK_BASE = 'https://www.gstatic.com/firebasejs/10.14.1/';

  function isValidConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return false;
    var required = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'appId'];
    return required.every(function (k) {
      return typeof cfg[k] === 'string' && cfg[k].length > 3 &&
        cfg[k].indexOf('seu-projeto') === -1 && cfg[k].indexOf('...') === -1;
    });
  }

  function emptyState() {
    var s = {};
    COLLECTIONS.forEach(function (c) { s[c] = []; });
    return s;
  }

  function normalize(state) {
    var s = emptyState();
    if (state && typeof state === 'object') {
      COLLECTIONS.forEach(function (c) {
        if (Array.isArray(state[c])) s[c] = state[c];
      });
    }
    return s;
  }

  function seedState() {
    if (typeof window.PCSeed === 'function') return normalize(window.PCSeed());
    return emptyState();
  }

  /* ---------------- DEMO (localStorage) ---------------- */

  function demoLoad() {
    try {
      var raw = window.localStorage.getItem(LS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return Promise.resolve(normalize(parsed));
      }
    } catch (e) { /* localStorage indisponível: cai para o seed em memória */ }
    var state = seedState();
    return demoSave(state).then(function () { return state; });
  }

  function demoSave(state) {
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify(normalize(state)));
    } catch (e) {
      return Promise.reject(new Error(
        'Não foi possível salvar no navegador (localStorage cheio ou bloqueado). ' +
        'No modo demo, evite fotos grandes.'));
    }
    return Promise.resolve();
  }

  function demoUpload(path, file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('Falha ao ler o arquivo no modo demo.')); };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------- FIREBASE (compat) ---------------- */

  var firebaseReady = null; // Promise<{db, storage}>
  var knownIds = {};        // coleção -> { id: true } (para apagar removidos)

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement('script');
      el.src = src;
      el.onload = resolve;
      el.onerror = function () { reject(new Error('Falha ao carregar ' + src)); };
      document.head.appendChild(el);
    });
  }

  function initFirebase() {
    if (firebaseReady) return firebaseReady;
    firebaseReady = (async function () {
      if (!window.firebase || !window.firebase.firestore) {
        await loadScript(SDK_BASE + 'firebase-app-compat.js');
        await loadScript(SDK_BASE + 'firebase-firestore-compat.js');
        await loadScript(SDK_BASE + 'firebase-storage-compat.js');
      }
      var app = window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(window.PC_FIREBASE_CONFIG);
      return { db: app.firestore(), storage: app.storage() };
    })();
    return firebaseReady;
  }

  async function firebaseLoad() {
    var fb = await initFirebase();
    var state = emptyState();
    var anyData = false;
    // Coleção a coleção: visitante público não lê clients/players/documents
    // (regras do Firestore) — nesses casos a coleção volta vazia, sem quebrar
    // a leitura das coleções públicas.
    for (var i = 0; i < COLLECTIONS.length; i++) {
      var col = COLLECTIONS[i];
      knownIds[col] = {};
      try {
        var snap = await fb.db.collection(col).get();
        snap.forEach(function (doc) {
          var data = doc.data() || {};
          data.id = doc.id;
          state[col].push(data);
          knownIds[col][doc.id] = true;
        });
        if (state[col].length) anyData = true;
      } catch (e) {
        if (window.console) console.warn('[PCStore] sem acesso à coleção', col, e && e.code);
      }
    }
    // Banco vazio (primeiro uso): devolve o seed para a tela não nascer vazia.
    // Nada é gravado até o primeiro save().
    if (!anyData) return seedState();
    return state;
  }

  async function firebaseSave(state) {
    var fb = await initFirebase();
    var normalized = normalize(state);
    var ops = []; // {type:'set'|'delete', col, id, data?}

    COLLECTIONS.forEach(function (col) {
      var seen = {};
      normalized[col].forEach(function (obj) {
        if (!obj || !obj.id) return;
        seen[obj.id] = true;
        var data = Object.assign({}, obj);
        delete data.id; // o id é o id do documento
        ops.push({ type: 'set', col: col, id: String(obj.id), data: data });
      });
      Object.keys(knownIds[col] || {}).forEach(function (id) {
        if (!seen[id]) ops.push({ type: 'delete', col: col, id: id });
      });
      knownIds[col] = seen;
    });

    // Firestore aceita no máximo 500 operações por batch.
    for (var i = 0; i < ops.length; i += 450) {
      var batch = fb.db.batch();
      ops.slice(i, i + 450).forEach(function (op) {
        var ref = fb.db.collection(op.col).doc(op.id);
        if (op.type === 'set') batch.set(ref, op.data);
        else batch.delete(ref);
      });
      await batch.commit();
    }
  }

  async function firebaseUpload(path, file) {
    var fb = await initFirebase();
    var ref = fb.storage.ref(path);
    await ref.put(file);
    return ref.getDownloadURL();
  }

  /* ---------------- API pública ---------------- */

  var useFirebase = isValidConfig(window.PC_FIREBASE_CONFIG);

  window.PCStore = {
    mode: useFirebase ? 'firebase' : 'demo',

    load: function () {
      if (!useFirebase) return demoLoad();
      return firebaseLoad().catch(function (err) {
        // Firebase inacessível (sem rede, config errada...): não deixa a tela
        // morta — volta para o demo local e avisa no console.
        if (window.console) console.error('[PCStore] Firebase falhou, usando demo local.', err);
        useFirebase = false;
        window.PCStore.mode = 'demo';
        return demoLoad();
      });
    },

    save: function (state) {
      return useFirebase ? firebaseSave(state) : demoSave(state);
    },

    upload: function (path, file) {
      return useFirebase ? firebaseUpload(path, file) : demoUpload(path, file);
    }
  };
})();
