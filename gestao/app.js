/*
 * gestao/app.js — Painel de gestão (Aimoré / MKT Prosp).
 *
 * Login de DEMONSTRAÇÃO: senha abaixo (troque aqui se quiser outra).
 * Em produção, o administrador deve entrar pelo Firebase Auth com custom
 * claim admin == true; a senha desta tela NÃO protege os dados — quem
 * protege são firestore.rules e storage.rules. Ver README.md.
 */
(function () {
  'use strict';

  var SENHA_DEMO = 'admin123'; // <-- troque a senha da demo aqui
  var PRECO_VENDA = 299;       // R$ 299 pagamento único
  var PRECO_MANUTENCAO = 50;   // R$ 50/mês opcional

  var state = null;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- utilidades ---------- */

  function brl(v) {
    return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function hoje() { return new Date().toISOString().slice(0, 10); }
  function fmtData(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }
  function uid(prefixo) {
    return prefixo + '-' + Date.now().toString(36) + '-' +
      Math.random().toString(36).slice(2, 8);
  }
  // Código do organizador no formato ORG-XXXX-XXXX-XXXX (sem caracteres ambíguos).
  function gerarCodigo() {
    var alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var bytes = new Uint8Array(12);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (var i = 0; i < 12; i++) bytes[i] = Math.floor(Math.random() * 256);
    var chars = Array.prototype.map.call(bytes, function (b) {
      return alfabeto[b % alfabeto.length];
    }).join('');
    return 'ORG-' + chars.slice(0, 4) + '-' + chars.slice(4, 8) + '-' + chars.slice(8, 12);
  }
  function toast(msg, erro) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'toast' + (erro ? ' erro-toast' : '');
    t.hidden = false;
    setTimeout(function () { t.hidden = true; }, 3500);
  }
  function salvar(msg) {
    return window.PCStore.save(state).then(function () {
      render();
      if (msg) toast(msg);
    }).catch(function (e) {
      toast('Erro ao salvar: ' + (e && e.message ? e.message : e), true);
    });
  }
  function contaDoCliente(id) {
    return (state.accounts || []).find(function (a) { return a.clientId === id; }) || null;
  }
  function clientePorId(id) {
    return state.clients.find(function (c) { return c.id === id; });
  }
  function pagamentosDoCliente(id) {
    return state.payments
      .filter(function (p) { return p.clientId === id; })
      .sort(function (a, b) { return String(b.paidAt || '').localeCompare(String(a.paidAt || '')); });
  }
  function registrarPagamento(cliente, tipo, valor, vencimento) {
    state.payments.push({
      id: uid('pag'),
      clientId: cliente.id,
      type: tipo, // 'venda' | 'manutencao'
      amount: valor,
      paidAt: hoje(),
      due: vencimento || ''
    });
  }
  function proximoMes(iso) {
    var d = iso ? new Date(iso + 'T12:00:00') : new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  }

  /* ---------- render ---------- */

  function renderStats() {
    var ativos = state.clients.filter(function (c) { return c.active; }).length;
    var travados = state.clients.length - ativos;
    var recebidoVenda = state.payments
      .filter(function (p) { return p.type === 'venda'; })
      .reduce(function (s, p) { return s + Number(p.amount || 0); }, 0);
    var recebidoManut = state.payments
      .filter(function (p) { return p.type === 'manutencao'; })
      .reduce(function (s, p) { return s + Number(p.amount || 0); }, 0);
    var vendaPendente = state.clients.filter(function (c) { return !c.salePaid; }).length;

    $('stats').innerHTML = [
      ['Clientes ativos', ativos],
      ['Clientes travados', travados],
      ['Recebido — vendas (' + brl(PRECO_VENDA) + ')', brl(recebidoVenda)],
      ['Recebido — manutenção (' + brl(PRECO_MANUTENCAO) + '/mês)', brl(recebidoManut)],
      ['Vendas pendentes', vendaPendente]
    ].map(function (item) {
      return '<div class="stat"><div class="v">' + esc(item[1]) + '</div>' +
        '<div class="l">' + esc(item[0]) + '</div></div>';
    }).join('');
  }

  function renderPendencias() {
    var itens = [];
    var hojeIso = hoje();
    state.clients.forEach(function (c) {
      if (!c.salePaid) itens.push('<strong>' + esc(c.name) + '</strong>: venda de ' + brl(PRECO_VENDA) + ' pendente.');
      if (c.maintenanceDue && c.maintenanceDue < hojeIso && !c.maintenancePaid) {
        itens.push('<strong>' + esc(c.name) + '</strong>: manutenção vencida em ' + fmtData(c.maintenanceDue) + '.');
      } else if (c.maintenanceDue && !c.maintenancePaid) {
        itens.push('<strong>' + esc(c.name) + '</strong>: manutenção vence em ' + fmtData(c.maintenanceDue) + ' (pendente).');
      }
      if (!c.active) itens.push('<strong>' + esc(c.name) + '</strong>: cliente TRAVADO — não opera na plataforma.');
      if (!c.accessCode) itens.push('<strong>' + esc(c.name) + '</strong>: sem código de acesso gerado.');
    });
    $('pendencias').innerHTML = itens.length
      ? itens.map(function (i) { return '<li>' + i + '</li>'; }).join('')
      : '<li class="ok">Nenhuma pendência. 🎉</li>';
  }

  function renderClientes() {
    var termo = ($('busca').value || '').toLowerCase();
    var lista = state.clients.filter(function (c) {
      if (!termo) return true;
      return [c.name, c.responsible, c.contact, c.accessCode]
        .join(' ').toLowerCase().indexOf(termo) !== -1;
    });

    $('clientes-vazio').hidden = lista.length > 0;
    $('clientes').innerHTML = lista.map(function (c) {
      var hist = pagamentosDoCliente(c.id).slice(0, 5);
      return '' +
      '<article class="cliente' + (c.active ? '' : ' travado') + '">' +
        '<div class="row-between"><h3>' + (window.MLCrest?MLCrest.html({name:c.name},'crest-sm'):'') + esc(c.name) + '</h3>' +
          '<span class="tag ' + (c.active ? 'ok' : 'lock') + '">' +
            (c.active ? 'LIBERADO' : 'TRAVADO') + '</span></div>' +
        '<p class="muted small">' + esc(c.responsible || '—') +
          (c.contact ? ' · ' + esc(c.contact) : '') + '</p>' +
        '<p class="small">Código de ativação: <span class="codigo">' +
          esc(c.accessCode || '(sem código)') + '</span></p>' +
        (function () {
          var conta = contaDoCliente(c.id);
          return '<p class="small">Conta do organizador: ' + (conta
            ? '<strong>' + esc(conta.email) + '</strong> (' +
              (conta.provider === 'firebase' ? 'Firebase Auth' : 'local/demo') + ')'
            : '<span class="muted">ainda não criada — ele cria na tela inicial com o código de ativação</span>') +
            '</p>';
        })() +
        '<div class="tags">' +
          '<span class="tag ' + (c.salePaid ? 'ok' : 'pend') + '">Venda ' + brl(PRECO_VENDA) +
            ': ' + (c.salePaid ? 'paga' : 'pendente') + '</span>' +
          '<span class="tag ' + (c.maintenancePaid ? 'ok' : 'pend') + '">Manutenção ' +
            brl(PRECO_MANUTENCAO) + '/mês: ' + (c.maintenancePaid ? 'paga' : 'pendente') +
            (c.maintenanceDue ? ' · vence ' + fmtData(c.maintenanceDue) : '') + '</span>' +
        '</div>' +
        (c.notes ? '<p class="muted small">' + esc(c.notes) + '</p>' : '') +
        '<div class="acoes">' +
          (c.active
            ? '<button class="btn btn-sm btn-warn" data-acao="travar" data-id="' + esc(c.id) + '">Travar acesso</button>'
            : '<button class="btn btn-sm btn-brand" data-acao="liberar" data-id="' + esc(c.id) + '">Liberar acesso</button>') +
          '<button class="btn btn-sm" data-acao="copiar-codigo" data-id="' + esc(c.id) + '">Copiar código</button>' +
          (contaDoCliente(c.id)
            ? '<button class="btn btn-sm btn-warn" data-acao="desvincular-conta" data-id="' + esc(c.id) + '">Desvincular conta</button>'
            : '') +
          '<button class="btn btn-sm" data-acao="regenerar-codigo" data-id="' + esc(c.id) + '">Regenerar código</button>' +
          (c.salePaid
            ? '<button class="btn btn-sm" data-acao="venda-pendente" data-id="' + esc(c.id) + '">Marcar venda pendente</button>'
            : '<button class="btn btn-sm btn-brand" data-acao="venda-paga" data-id="' + esc(c.id) + '">Registrar venda paga (' + brl(PRECO_VENDA) + ')</button>') +
          '<button class="btn btn-sm btn-brand" data-acao="manutencao-paga" data-id="' + esc(c.id) + '">Registrar manutenção paga (' + brl(PRECO_MANUTENCAO) + ')</button>' +
          (c.maintenancePaid
            ? '<button class="btn btn-sm" data-acao="manutencao-pendente" data-id="' + esc(c.id) + '">Marcar manutenção pendente</button>'
            : '') +
          '<button class="btn btn-sm" data-acao="editar" data-id="' + esc(c.id) + '">Editar</button>' +
          '<button class="btn btn-sm btn-danger" data-acao="excluir" data-id="' + esc(c.id) + '">Excluir</button>' +
        '</div>' +
        (hist.length
          ? '<ul class="hist">' + hist.map(function (p) {
              return '<li>' + fmtData(p.paidAt) + ' — ' +
                (p.type === 'venda' ? 'Venda' : 'Manutenção') + ' · ' + brl(p.amount) +
                (p.due ? ' · vencimento ' + fmtData(p.due) : '') + '</li>';
            }).join('') + '</ul>'
          : '') +
      '</article>';
    }).join('');
  }

  function renderPagamentos() {
    var lista = state.payments.slice()
      .sort(function (a, b) { return String(b.paidAt || '').localeCompare(String(a.paidAt || '')); })
      .slice(0, 30);
    $('pagamentos-vazio').hidden = lista.length > 0;
    $('pagamentos').innerHTML = lista.length
      ? '<table><thead><tr><th>Data</th><th>Cliente</th><th>Tipo</th><th>Valor</th><th>Vencimento</th><th></th></tr></thead><tbody>' +
        lista.map(function (p) {
          var c = clientePorId(p.clientId);
          return '<tr><td>' + fmtData(p.paidAt) + '</td><td>' + esc(c ? c.name : p.clientId) +
            '</td><td>' + (p.type === 'venda' ? 'Venda' : 'Manutenção') + '</td><td>' + brl(p.amount) +
            '</td><td>' + fmtData(p.due) + '</td>' +
            '<td><button class="btn btn-sm btn-danger" data-acao="excluir-pagamento" data-id="' +
            esc(p.id) + '">Excluir</button></td></tr>';
        }).join('') + '</tbody></table>'
      : '';
  }

  function render() {
    if (!state) return;
    var badge = $('modo-badge');
    badge.textContent = window.PCStore.mode === 'firebase'
      ? 'Firebase conectado' : 'Modo demo (localStorage)';
    badge.className = 'badge' + (window.PCStore.mode === 'firebase' ? ' firebase' : '');
    renderStats();
    renderPendencias();
    renderClientes();
    renderPagamentos();
  }

  /* ---------- ações nos clientes ---------- */

  function acaoCliente(acao, id) {
    var c = clientePorId(id);
    if (acao === 'excluir-pagamento') {
      if (!confirm('Excluir este registro de pagamento?')) return;
      state.payments = state.payments.filter(function (p) { return p.id !== id; });
      salvar('Pagamento excluído.');
      return;
    }
    if (!c) return;

    switch (acao) {
      case 'liberar':
        c.active = true;
        salvar(c.name + ' liberado: já pode operar na plataforma com o código dele.');
        break;
      case 'travar':
        if (!confirm('Travar ' + c.name + '? Ele não vai conseguir operar na plataforma até você liberar.')) return;
        c.active = false;
        salvar(c.name + ' travado.');
        break;
      case 'copiar-codigo':
        if (!c.accessCode) { toast('Este cliente ainda não tem código. Gere um primeiro.', true); return; }
        if (navigator.clipboard) navigator.clipboard.writeText(c.accessCode);
        toast('Código copiado: ' + c.accessCode);
        break;
      case 'desvincular-conta':
        if (!confirm('Desvincular a conta de ' + c.name + '? Ele vai precisar criar a conta de novo com o código de ativação (o código atual continua valendo).')) return;
        state.accounts = (state.accounts || []).filter(function (a) { return a.clientId !== c.id; });
        c.authUid = '';
        salvar('Conta de ' + c.name + ' desvinculada.');
        break;
      case 'regenerar-codigo':
        if (!confirm('Gerar um código novo para ' + c.name + '? O código atual para de funcionar.')) return;
        c.accessCode = gerarCodigo();
        salvar('Novo código de ' + c.name + ': ' + c.accessCode);
        break;
      case 'venda-paga':
        c.salePaid = true;
        registrarPagamento(c, 'venda', PRECO_VENDA, '');
        salvar('Venda de ' + brl(PRECO_VENDA) + ' registrada para ' + c.name + '.');
        break;
      case 'venda-pendente':
        c.salePaid = false;
        salvar('Venda de ' + c.name + ' marcada como pendente (histórico mantido).');
        break;
      case 'manutencao-paga': {
        var venc = proximoMes(c.maintenanceDue && c.maintenanceDue >= hoje() ? c.maintenanceDue : hoje());
        c.maintenancePaid = true;
        c.maintenanceDue = venc;
        registrarPagamento(c, 'manutencao', PRECO_MANUTENCAO, venc);
        salvar('Manutenção de ' + brl(PRECO_MANUTENCAO) + ' registrada para ' + c.name +
          '. Próximo vencimento: ' + fmtData(venc) + '.');
        break;
      }
      case 'manutencao-pendente':
        c.maintenancePaid = false;
        salvar('Manutenção de ' + c.name + ' marcada como pendente.');
        break;
      case 'editar':
        abrirFormulario(c);
        break;
      case 'excluir':
        if (!confirm('Excluir o cliente ' + c.name + '? As competições e dados dele NÃO são apagados automaticamente.')) return;
        state.clients = state.clients.filter(function (x) { return x.id !== c.id; });
        salvar('Cliente excluído.');
        break;
    }
  }

  /* ---------- formulário ---------- */

  function abrirFormulario(c) {
    $('form-titulo').textContent = c ? 'Editar cliente' : 'Novo cliente';
    $('f-id').value = c ? c.id : '';
    $('f-name').value = c ? c.name || '' : '';
    $('f-responsible').value = c ? c.responsible || '' : '';
    $('f-contact').value = c ? c.contact || '' : '';
    $('f-accessCode').value = c ? c.accessCode || '' : gerarCodigo();
    $('f-authUid').value = c ? c.authUid || '' : '';
    $('f-salePaid').value = c && c.salePaid ? 'true' : 'false';
    $('f-maintenancePaid').value = c && c.maintenancePaid ? 'true' : 'false';
    $('f-maintenanceDue').value = c ? c.maintenanceDue || '' : '';
    $('f-active').checked = c ? !!c.active : true;
    $('f-notes').value = c ? c.notes || '' : '';
    $('dlg-cliente').showModal();
  }

  function salvarFormulario(ev) {
    ev.preventDefault();
    var id = $('f-id').value;
    var dados = {
      name: $('f-name').value.trim(),
      responsible: $('f-responsible').value.trim(),
      contact: $('f-contact').value.trim(),
      accessCode: $('f-accessCode').value.trim().toUpperCase(),
      authUid: $('f-authUid').value.trim(),
      salePaid: $('f-salePaid').value === 'true',
      maintenancePaid: $('f-maintenancePaid').value === 'true',
      maintenanceDue: $('f-maintenanceDue').value,
      active: $('f-active').checked,
      notes: $('f-notes').value.trim()
    };
    if (!dados.name) return;

    if (id) {
      var c = clientePorId(id);
      var vendaVirouPaga = c && !c.salePaid && dados.salePaid;
      var manutVirouPaga = c && !c.maintenancePaid && dados.maintenancePaid;
      Object.assign(c, dados);
      if (vendaVirouPaga) registrarPagamento(c, 'venda', PRECO_VENDA, '');
      if (manutVirouPaga) registrarPagamento(c, 'manutencao', PRECO_MANUTENCAO, c.maintenanceDue);
      $('dlg-cliente').close();
      salvar('Cliente atualizado.');
    } else {
      var novo = Object.assign({ id: uid('cliente') }, dados);
      state.clients.push(novo);
      if (novo.salePaid) registrarPagamento(novo, 'venda', PRECO_VENDA, '');
      if (novo.maintenancePaid) registrarPagamento(novo, 'manutencao', PRECO_MANUTENCAO, novo.maintenanceDue);
      $('dlg-cliente').close();
      salvar('Cliente criado. Código dele: ' + (novo.accessCode || '(sem código)'));
    }
  }

  /* ---------- backup ---------- */

  function exportar() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plataforma-competicoes-backup-' + hoje() + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup JSON exportado.');
  }

  function importar(file) {
    file.text().then(function (texto) {
      var dados = JSON.parse(texto);
      if (!dados || !Array.isArray(dados.clients)) {
        throw new Error('arquivo não parece um backup da plataforma');
      }
      if (!confirm('Importar o backup substitui TODOS os dados atuais. Continuar?')) return;
      state = dados;
      ['clients', 'accounts', 'competitions', 'teams', 'schools', 'players', 'documents',
       'matches', 'events', 'payments'].forEach(function (col) {
        if (!Array.isArray(state[col])) state[col] = [];
      });
      if (window.PCLigaExtremoSul) window.PCLigaExtremoSul.ensure(state);
      salvar('Backup importado.');
    }).catch(function (e) {
      toast('Erro ao importar: ' + (e && e.message ? e.message : e), true);
    });
  }

  /* ---------- login / início ---------- */

  function entrar() {
    $('login').hidden = true;
    $('painel').hidden = false;
    window.PCStore.load().then(function (s) {
      state = s;
      ['clients', 'accounts', 'competitions', 'teams', 'schools', 'players', 'documents',
       'matches', 'events', 'payments'].forEach(function (col) {
        if (!Array.isArray(state[col])) state[col] = [];
      });
      // Estado antigo: cadastra Liga Extremo Sul para a Gestão gerar a
      // ativação do organizador sem precisar abrir a plataforma antes.
      if (window.PCLigaExtremoSul) window.PCLigaExtremoSul.ensure(state);
      render();
    }).catch(function (e) {
      toast('Erro ao carregar dados: ' + (e && e.message ? e.message : e), true);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('login-modo').textContent = window.PCStore.mode === 'firebase'
      ? 'Firebase' : 'demo (localStorage)';

    if (sessionStorage.getItem('pc_gestao_ok') === '1') entrar();

    $('login-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      if ($('login-senha').value === SENHA_DEMO) {
        sessionStorage.setItem('pc_gestao_ok', '1');
        $('login-erro').hidden = true;
        entrar();
      } else {
        $('login-erro').hidden = false;
      }
    });
    $('btn-sair').addEventListener('click', function () {
      sessionStorage.removeItem('pc_gestao_ok');
      location.reload();
    });
    $('busca').addEventListener('input', renderClientes);
    $('btn-novo').addEventListener('click', function () { abrirFormulario(null); });
    $('btn-gerar-codigo').addEventListener('click', function () {
      $('f-accessCode').value = gerarCodigo();
    });
    $('btn-cancelar').addEventListener('click', function () { $('dlg-cliente').close(); });
    $('form-cliente').addEventListener('submit', salvarFormulario);
    $('btn-exportar').addEventListener('click', exportar);
    $('input-importar').addEventListener('change', function (ev) {
      if (ev.target.files[0]) importar(ev.target.files[0]);
      ev.target.value = '';
    });
    document.body.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-acao]');
      if (btn) acaoCliente(btn.getAttribute('data-acao'), btn.getAttribute('data-id'));
    });
  });
})();
