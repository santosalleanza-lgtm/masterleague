/* Menu em grade dentro do card + foto de capa da competição. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'plataforma/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'plataforma/styles.css'), 'utf8');
const seed = fs.readFileSync(path.join(root, 'shared/seed.js'), 'utf8');

// Menu fixo em grade, sem rolagem lateral escondida
assert(app.includes('menuGridHTML'), 'menu em grade existe');
assert(css.includes('.menu-grid{display:grid'), 'grade CSS');
assert(!app.includes("'<div class=\"tabs\">' + tabs.map"), 'sem tabs roláveis do organizador/equipe');
assert(app.includes('comp-control'), 'menu dentro do card da competição (organizador)');
assert(app.includes("menuGridHTML(\n      [['tabela'"), 'menu do visitante dentro do card da competição');
assert(app.includes("'Menu da equipe'"), 'menu da equipe em grade');

// Foto de capa: upload comprimido, campo coverPhoto, fundo com véu
assert(app.includes('name="coverFile"'), 'upload de capa no formulário');
assert(app.includes('compressImage(coverFile, 1400'), 'comprime antes de salvar');
assert(app.includes("comp.coverPhoto = coverUrl"), 'salva coverPhoto no estado/Firebase');
assert(app.includes('coverRemove'), 'organizador pode remover a capa');
assert(app.includes('linear-gradient(120deg,rgba(4,12,28,.88)'), 'véu escuro sobre a foto');
assert(css.includes('.has-cover{background-size:cover'), 'capa como fundo');
assert(app.includes("c.coverPhoto ? ' has-cover'"), 'card visitante com capa');
assert(seed.includes("coverPhoto: 'assets/liga-prime-cover.jpg'"), 'capa exemplo Liga Prime no seed');
assert(app.includes("c.id === 'comp-liga-prime-demo' && !c.coverPhoto"), 'estado salvo antigo ganha a capa');
const cover = path.join(root, 'plataforma/assets/liga-prime-cover.jpg');
assert(fs.existsSync(cover) && fs.statSync(cover).size < 120000, 'foto exemplo comprimida no repo');
console.log('cover-menu.test.js OK');
