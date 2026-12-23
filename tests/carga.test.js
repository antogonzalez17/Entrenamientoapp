// Pruebas de la carga según ESPECIFICACION-CARGA-Y-ENTRENAMIENTO.md (apartado 11).
// Se ejecutan con: node tests/carga.test.js   (no necesita instalar nada)
// Saca del index.html el bloque «DOMINIO · CARGA» y comprueba sus cálculos.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const cut = (a, b)=>{ const i = js.indexOf(a), j = js.indexOf(b, i); if(i<0 || j<0) throw new Error('No encuentro el bloque '+a); return js.slice(i, j); };
const code = 'var state={assignments:[],loadSettings:{}};function fmtDate(d){return d;}function esc(x){return String(x);}\n'
  + cut('function localISO(', 'function athleteName(') + '\n' + cut('/* ==================== DOMINIO · CARGA', '/* ==================== WELLNESS (provisional')
  + '\nthis.D = {cargaSesion,COEF_DEFECTO,weekMetrics,dayLoads,acwrOn,addDays,startOfWeek,inicioPlan};';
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
eq('Inicio del plan: no cuenta una sesión suelta sin RPE ni minutos', D.inicioPlan([{date:'2026-10-20', tipo:'Preparación Física', status:'pendiente'}, {date:'2026-12-21', tipo:'Preparación Física', status:'completada', rpe:7, durationDone:60}], C), '2026-12-21');
eq('Inicio del plan: un descanso sí cuenta', D.inicioPlan([{date:'2026-12-01', tipo:'Descanso', status:'pendiente'}, {date:'2026-12-21', tipo:'Preparación Física', rpeTarget:6, duration:60}], C), '2026-12-01');
const m2 = {}; for(let i=0;i<28;i++){ m2[D.addDays('2026-12-23',-i)] = {raw: i<7?200:100, weighted:0, peaje:0, rawReg:0,wReg:0,pending:0, pfRaw:0,pfW:0,depRaw:0,depW:0}; }
eq('agudo 1400 / (crónico 3500/4) = 1,6', +D.acwrOn(m2,'2026-12-23','cruda','total','2026-11-26').toFixed(4), +(1400/(3500/4)).toFixed(4));
eq('antes del día 28 del plan → null (requiere 28 días)', D.acwrOn(m2,'2026-12-23','cruda','total','2026-12-01'), null);
console.log(fails ? `\n${fails} FALLOS` : '\nTodo correcto'); process.exitCode = fails ? 1 : 0;

// ===== Readiness (apartado 11) =====
{
  const code2 = 'var state={assignments:[],qAssignments:[]};function fmtDate(d){return d;}\n'
    + cut('function localISO(', 'function athleteName(') + '\n' + cut('/* ==================== DOMINIO · CARGA', '/* ==================== WELLNESS (provisional')
    + '\nthis.R = {nivelReadiness,readinessDe,recomendacion,impactoColumna,referenciaIndividual,addDays};';
  const c2 = {}; vm.createContext(c2); vm.runInContext(code2, c2); const R = c2.R;
  const nv = (a)=>{ const [sueno,recup,energia,calma,dolor,prep] = a; const x = R.nivelReadiness({sueno,recup,energia,calma,dolor,prep}); return [x.total, x.nivel, x.banderas.join(','), x.topado]; };
  console.log('— Readiness');
  eq('5,5,5,5,5,5', nv([5,5,5,5,5,5]), [30,'Alto','',false]);
  eq('4,4,4,4,3,3', nv([4,4,4,4,3,3]).slice(0,2), [22,'Moderado']);
  eq('3,2,3,2,3,2', nv([3,2,3,2,3,2]).slice(0,2), [15,'Bajo']);
  eq('5,5,5,5,2,5 → topado por molestias', nv([5,5,5,5,2,5]), [27,'Moderado','molestias 2/5',true]);
  eq('5,5,1,5,5,5 → topado por energía', nv([5,5,1,5,5,5]), [26,'Moderado','energía 1/5',true]);
  eq('Solo dos respuestas → sin puntuación', R.readinessDe({type:'readiness',status:'completada',responses:{sueno:4,recup:4}}), null);
  console.log('— Matriz');
  const col = i=>R.impactoColumna([i]);
  eq('Alto + Rojo', R.recomendacion('Alto', col('Rojo')), 'Realizar');
  eq('Moderado + Amarillo', R.recomendacion('Moderado', col('Amarillo')), 'Ajustar');
  eq('Moderado + Rojo', R.recomendacion('Moderado', col('Rojo')), 'Reducir impacto');
  eq('Moderado + Competición', R.recomendacion('Moderado', col('Competición')), 'Reducir impacto');
  eq('Bajo + Amarillo', R.recomendacion('Bajo', col('Amarillo')), 'Reducir');
  eq('Bajo + Rojo', R.recomendacion('Bajo', col('Rojo')), 'Cambiar sesión');
  eq('Bajo + Verde', R.recomendacion('Bajo', col('Verde')), 'Realizar');
  eq('Cualquiera + Descanso → sin recomendación', R.recomendacion('Bajo', col('Descanso')), null);
  console.log('— Media individual');
  const by = {}; [24,25,24,25,24,25].forEach((t,i)=>{ by[R.addDays('2026-12-23',-(i+1))] = {total:t}; });
  const ref = R.referenciaIndividual(by, '2026-12-23', 16);
  eq('6 días previos media 24,5 y hoy 16 → −8,5 pts y por debajo', [ref.ok, +ref.diff.toFixed(1), ref.senal], [true,-8.5,true]);
  const by4 = {}; [24,25,24,25].forEach((t,i)=>{ by4[R.addDays('2026-12-23',-(i+1))] = {total:t}; });
  eq('4 días previos → sin referencia todavía', R.referenciaIndividual(by4, '2026-12-23', 16).ok, false);
  console.log(fails ? `\n${fails} FALLOS en total` : '\nReadiness: todo correcto'); process.exitCode = fails ? 1 : 0;
}

// ===== Plantilla semanal (apartado 7) =====
{
  const code3 = 'var state={assignments:[],qAssignments:[]};function fmtDate(d){return d;}\n'
    + cut('function localISO(', 'function athleteName(') + '\n' + cut('/* ==================== DOMINIO · CARGA', '/* ==================== WELLNESS (provisional')
    + '\nthis.P = {generarSemana,semaforoExperiencia,avisosPerfil};';
  const c3 = {}; vm.createContext(c3); vm.runInContext(code3, c3); const P = c3.P;
  const resumen = sem=>sem.map(d=>d.tipo==='Descanso' ? 'D' : d.tipo==='Preparación Física' ? d.impacto[0] : d.tipo==='Deporte-Competición' ? 'C' : 'S').join('');
  console.log('— Plantilla semanal');
  eq('5 días PF: R V A R V Deporte Descanso', resumen(P.generarSemana({diasPF:5, minPF:60, fase:'General', dominante:'High Force'})), 'RVARVSD');
  eq('2 días PF: se conservan los dos rojos (1 y 4)', resumen(P.generarSemana({diasPF:2, minPF:60, fase:'General'})), 'RDDRDSD');
  eq('3 días PF: rojos + amarillo', resumen(P.generarSemana({diasPF:3, minPF:60, fase:'General'})), 'RDARDSD');
  eq('4 días PF: rojos + amarillo + verde del día 5', resumen(P.generarSemana({diasPF:4, minPF:60, fase:'General'})), 'RDARVSD');
  const g = P.generarSemana({diasPF:5, minPF:45, fase:'General', dominante:'Fast Force'});
  eq('día 1: dominante, HIIT, Heavy Lifts, RPE 7, minutos de la disponibilidad', [g[0].fuerza, g[0].longForce, g[0].pieza, g[0].rpeTarget, g[0].duration], ['Fast Force','HIIT','Heavy Lifts',7,45]);
  eq('día 4: HIIT+ (SIT → RLS)', [g[3].longForce, g[3].submetodo], ['HIIT+','SIT → RLS']);
  eq('día 6: Deporte-Entrenamiento RPE 7, 90 min', [g[5].tipo, g[5].rpeTarget, g[5].duration], ['Deporte-Entrenamiento',7,90]);
  const cmp = P.generarSemana({diasPF:5, minPF:60, fase:'Competitiva', dominante:'High Force'});
  eq('Competitiva: día 6 Competición RPE 8, 80 min', [cmp[5].tipo, cmp[5].rpeTarget, cmp[5].duration], ['Deporte-Competición',8,80]);
  eq('Competitiva: los rojos suben a RPE 8', [cmp[0].rpeTarget, cmp[3].rpeTarget, cmp[2].rpeTarget], [8,8,5]);
  console.log('— Perfil');
  eq('Experiencia: 0,5 años rojo · 1,5 amarillo · 3 verde', [P.semaforoExperiencia(0.5), P.semaforoExperiencia(1.5), P.semaforoExperiencia(3)], ['rojo','amarillo','verde']);
  eq('Experiencia rojo + 3 días de alto impacto → aviso', P.avisosPerfil({expFuerza:0.5}, 3).length, 1);
  eq('Experiencia rojo + 2 días de alto impacto → sin aviso', P.avisosPerfil({expFuerza:0.5}, 2).length, 0);
  eq('Capacidad en rojo → foco recomendado', P.avisosPerfil({testeo:{Fundamentos:'rojo'}}, 0)[0].text.startsWith('Foco recomendado: Fundamentos'), true);
  eq('Lesión activa → aviso; resuelta → nada', P.avisosPerfil({lesiones:[{zona:'Rodilla',estado:'Activa'},{zona:'Tobillo',estado:'Resuelta'}]}, 0).length, 1);
  console.log(fails ? `\n${fails} FALLOS en total` : '\nPlanificación: todo correcto'); process.exitCode = fails ? 1 : 0;
}
