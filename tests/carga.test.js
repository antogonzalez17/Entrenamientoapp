// Pruebas de la carga según ESPECIFICACION-CARGA-Y-ENTRENAMIENTO.md (apartado 11).
// Se ejecutan con: node tests/carga.test.js   (no necesita instalar nada)
// Saca del index.html el bloque «DOMINIO · CARGA» y comprueba sus cálculos.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const cut = (a, b)=>{ const i = js.indexOf(a), j = js.indexOf(b, i); if(i<0 || j<0) throw new Error('No encuentro el bloque '+a); return js.slice(i, j); };
const code = 'var state={assignments:[],loadSettings:{}};function fmtDate(d){return d;}function esc(x){return String(x);}\n'
  + cut('function localISO(', 'function athleteName(') + '\n' + cut('/* ==================== DOMINIO · CARGA', '/* ==================== WELLNESS (provisional')
  + '\nthis.D = {cargaSesion,COEF_DEFECTO,weekMetrics,dayLoads,acwrOn,addDays,startOfWeek};';
const ctx = {}; vm.createContext(ctx); vm.runInContext(code, ctx);
const D = ctx.D;
const C = D.COEF_DEFECTO;
let fails = 0; const eq = (name, got, exp)=>{ const ok = JSON.stringify(got)===JSON.stringify(exp); if(!ok) fails++; console.log((ok?'✓':'✗')+' '+name+(ok?'':'  → obtenido '+JSON.stringify(got)+' / esperado '+JSON.stringify(exp))); };
const done = (o)=>Object.assign({status:'completada', duration:null}, o);
const r = (o)=>{ const c = D.cargaSesion(o, C); return [c.raw, c.weighted, c.peaje]; };
console.log('— Carga (apartado 11)');
eq('PF Amarillo, RPE 8, 60 min', r(done({tipo:'Preparación Física', impacto:'Amarillo', rpe:8, durationDone:60})), [480,480,2]);
eq('PF Verde, RPE 3, 60 min', r(done({tipo:'Preparación Física', impacto:'Verde', rpe:3, durationDone:60})), [180,162,1]);
eq('PF Rojo, RPE 8, 60 min', r(done({tipo:'Preparación Física', impacto:'Rojo', rpe:8, durationDone:60})), [480,552,3]);
eq('Deporte-Entrenamiento, RPE 7, 90 min', r(done({tipo:'Deporte-Entrenamiento', rpe:7, durationDone:90})), [630,819,3]);
eq('Deporte-Competición, RPE 9, 80 min', r(done({tipo:'Deporte-Competición', rpe:9, durationDone:80})), [720,1080,3.5]);
eq('Descanso', r({tipo:'Descanso', status:'pendiente'}), [0,0,0]);
eq('Sin fuerza / Long Force / pieza, RPE 6, 70 min', r(done({tipo:'Preparación Física', impacto:'Amarillo', rpe:6, durationDone:70, fuerza:'Sin trabajo de fuerza', longForce:'Sin trabajo Long Force', pieza:'Sin pieza'}))[0], 420);
console.log('— Reglas extra');
eq('Sin RPE real → usa RPE objetivo (previsto)', (c=>[c.raw,c.registered])(D.cargaSesion({tipo:'Preparación Física', impacto:'Rojo', status:'pendiente', rpeTarget:7, duration:60}, C)), [420,false]);
eq('Sesión antigua sin tipo → PF Amarillo ×1,00', (c=>[c.tipo,c.impacto,c.coef])(D.cargaSesion({status:'completada', rpe:5, durationDone:60}, C)), ['Preparación Física','Amarillo',1]);
eq('Deporte: impacto no editable aunque se envíe Verde', D.cargaSesion({tipo:'Deporte-Entrenamiento', impacto:'Verde', status:'completada', rpe:5, durationDone:10}, C).impacto, 'Deporte');
eq('RPE 0 cuenta como registrado (carga 0)', (c=>[c.raw,c.registered])(D.cargaSesion({tipo:'Preparación Física', status:'completada', rpe:0, durationDone:30}, C)), [0,true]);
console.log('— Semana: media, DE (n-1), monotonía, strain');
const map = {'2026-12-07':{raw:300,weighted:300,peaje:2,rawReg:300,wReg:300,pending:0},'2026-12-09':{raw:300,weighted:300,peaje:2,rawReg:300,wReg:300,pending:0},'2026-12-11':{raw:300,weighted:300,peaje:2,rawReg:300,wReg:300,pending:0}};
const w = D.weekMetrics(map, '2026-12-07', 'cruda', '2026-12-23');
const media = 900/7, de = Math.sqrt((3*Math.pow(300-media,2)+4*Math.pow(media,2))/6);
eq('suma 900', w.suma, 900); eq('DE muestral', +w.de.toFixed(6), +de.toFixed(6)); eq('monotonía = media/DE', +w.monotonia.toFixed(6), +(media/de).toFixed(6)); eq('strain = suma × monotonía', +w.strain.toFixed(4), +(900*media/de).toFixed(4)); eq('peaje 6', w.peaje, 6); eq('estado Cerrada', w.estado, 'Cerrada');
eq('semana con algo sin registrar → Sin cerrar', D.weekMetrics({'2026-12-07':{raw:1,weighted:1,peaje:1,rawReg:0,wReg:0,pending:1}}, '2026-12-07','cruda','2026-12-23').estado, 'Sin cerrar');
eq('semana actual → En curso', D.weekMetrics({}, '2026-12-21','cruda','2026-12-23').estado, 'En curso');
eq('semana futura → Prevista', D.weekMetrics({}, '2026-12-28','cruda','2026-12-23').estado, 'Prevista');
eq('semana sin carga: monotonía 0', D.weekMetrics({}, '2026-11-30','cruda','2026-12-23').monotonia, 0);
console.log('— ACWR');
const m2 = {}; for(let i=0;i<28;i++){ m2[D.addDays('2026-12-23',-i)] = {raw: i<7?200:100, weighted:0, peaje:0, rawReg:0,wReg:0,pending:0, pfRaw:0,pfW:0,depRaw:0,depW:0}; }
eq('agudo 1400 / (crónico 3500/4) = 1,6', +D.acwrOn(m2,'2026-12-23','cruda','total','2026-11-26').toFixed(4), +(1400/(3500/4)).toFixed(4));
eq('antes del día 28 del plan → null (requiere 28 días)', D.acwrOn(m2,'2026-12-23','cruda','total','2026-12-01'), null);
console.log(fails ? `\n${fails} FALLOS` : '\nTodo correcto'); process.exitCode = fails ? 1 : 0;
