const assert=require('assert');const crest=require('../shared/crest.js');
assert.equal(crest.initials('Atlético Baixada'),'AB');
assert.equal(crest.initials('AFCA'),'AF');
assert.ok(crest.svg('Alleanza').includes('>AL<'));
assert.ok(crest.html({name:'Caracas',logoUrl:'data:image/png;base64,x'}).includes('<img'));
assert.ok(crest.watermark([{name:'Caracas'}]).includes('crest-wall'));
assert.ok(!crest.svg('<script>').includes('<script>'));
console.log('crest ok');
