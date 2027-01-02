# Athlete Performance — contexto del proyecto

## Qué es
App de entrenamiento tipo Harbiz/TrainerStudio para que un entrenador programe
sesiones, cuestionarios (wellness/RPE) y las envíe a sus deportistas. Soporta
varios entrenadores independientes, cada uno con su propio equipo.

## Arquitectura
- **Todo vive en un único archivo**: `index.html` (HTML + CSS + JS vainilla,
  sin frameworks, sin build step). Así se despliega tal cual. Excepción: los
  archivos para instalarla como app en el móvil, `manifest.webmanifest` y la
  carpeta `icons/` (generados a partir de `LOGO_SRC`, fondo #07070A; copia
  de `apple-touch-icon.png` también en la raíz, que es donde lo busca iOS;
  los enlaces llevan `?v=2`: súbelo si se cambia el icono), y
  `guia-deportista.pdf` (guía de uso para deportistas, diseñada por
  Antonio; `GUIDE_URL`). Se enlaza en «Hoy» y «Opciones» del deportista, en
  «Compartir» del entrenador y en el mensaje de invitación. Si cambia algo
  de la parte del deportista, avisar a Antonio de que la guía puede quedar
  desfasada. No hay service worker.
- **Hosting**: Netlify, desplegado automáticamente desde este repo de GitHub
  (`antogonzalez17/Entrenamientoapp`) cada vez que se hace push a `main`.
- **Base de datos y autenticación**: Supabase (proyecto "AthleteApp").
  - Cliente JS de Supabase cargado por CDN (`@supabase/supabase-js@2`).
  - La URL del proyecto y la clave pública (`sb_publishable_...`) están
    embebidas directamente al principio del `<script>` en `index.html`
    (es seguro, es la clave pública, no la secreta).
  - Login con email + contraseña (confirmación de email desactivada para
    que el registro sea inmediato).
  - Plan gratuito: Supabase pausa el proyecto tras ~1 semana sin uso. El
    workflow `.github/workflows/mantener-supabase-activo.yml` hace un
    ping de solo lectura lunes y jueves para evitarlo (lee URL y clave
    de `index.html`): comprueba un código de invitación inexistente con
    la función pública `check_coach_invite`, que toca la base de datos y
    responde «no_valida» sin enseñar datos. No consultar tablas sin
    sesión: Supabase responde 401 al rol anónimo y no se abren permisos. Ojo: GitHub desactiva los workflows programados de un
    repo público tras 60 días sin cambios; se reactiva en la pestaña Actions.

## Modelo de datos (Supabase)
- `profiles`: cada usuario registrado (entrenador o deportista).
  Columnas: `id` (= auth.users.id), `role` ('coach'|'athlete'), `coach_id`
  (a qué entrenador pertenece, null si es el propio entrenador), `name`,
  `email`, `sport`, `phone`, `notes`.
- `app_data`: la biblioteca de cada entrenador (ejercicios, plantillas de
  sesión y de cuestionario) guardada como JSON en una tabla clave-valor,
  separada por `coach_id`. Claves usadas: `exercises`, `session-templates`,
  `questionnaire-templates`, `exercise-folders`, `session-folders` (listas de
  carpetas `{id, name}`; cada ejercicio/sesión guarda `folderId`, null = sin
  carpeta), `load-tiles` (tarjetas elegidas en «Carga»), `youtube-settings` ({channel, apiKey}: canal y llave de Google
  del entrenador para «Importar de YouTube»; los deportistas no la leen
  porque su regla de lectura solo permite las 3 claves de biblioteca).
  (Las claves antiguas `assignments` y
  `questionnaire-assignments` siguen ahí solo como copia de seguridad; la
  app ya no las usa.)
- `athlete_items`: cada sesión o cuestionario asignado es una fila propia.
  Columnas: `id`, `coach_id`, `athlete_id`, `kind` ('session'|'questionnaire'),
  `data` (el objeto completo en JSON), `updated_at`. La app guarda fila a
  fila (insert al asignar, update al completar), nunca reescribe todo.
- RLS activado en todas las tablas:
  - `app_data`: el entrenador lee/escribe su espacio; el deportista solo
    puede leer la biblioteca de su entrenador (no puede escribir).
  - `athlete_items`: el entrenador ve/modifica todo lo de su equipo y solo
    puede asignar a deportistas suyos; el deportista solo ve y actualiza
    sus propias filas (no puede crear ni borrar).
  - `profiles`: cada uno ve su perfil; el entrenador, también los de su
    equipo. Un deportista no ve las fichas de sus compañeros.
- Los cambios de base de datos se guardan como `.sql` en la carpeta
  `supabase/` y se ejecutan a mano en el SQL Editor de Supabase.

## Privacidad y cuentas
- Al registrarse hay que marcar la aceptación de la política de privacidad
  (`PRIVACY_HTML`, `PRIVACY_VERSION`); se guarda en `user_metadata`
  (`privacy_accepted_at`, `privacy_version`). Texto base: debe revisarlo
  Antonio con asesoramiento legal.
- «¿Olvidaste tu contraseña?»: `resetPasswordForEmail` con `redirectTo` =
  dirección de la app; al volver con `type=recovery` se pide la nueva. En
  Supabase (Authentication → URL Configuration) la Site URL / Redirect URLs
  deben incluir la dirección de Netlify.
- «Borrar mi cuenta» (Opciones, solo deportistas): llama a la función SQL
  `delete_my_account()` (supabase/3-privacidad-y-seguridad.sql), que borra
  sus filas de `athlete_items`, su perfil y su usuario.
- Un trigger impide cambiar `role`, `coach_id` o `id` de un perfil desde la app.
- «Tus datos» (Opciones): el entrenador descarga una copia completa
  (.json, sin la llave de Google), las sesiones y el readiness (CSV para
  Excel: `;`, coma decimal, BOM); el deportista, sus datos (.json) y sus
  sesiones (CSV).
- Copia completa (`buildBackup`, `formato: 2`; las antiguas sin `formato`
  = 1 y se aceptan): se hace con datos recién leídos (`readCoachFresh`,
  que distingue «sin datos» de «no se pudo leer»); si falla alguna
  lectura no se descarga nada.
- «Restaurar copia» (solo entrenador, `restoreFlow`): `parseBackup`
  valida el archivo (app, tipo, formato, que sea de su cuenta, todos los
  apartados y cada elemento; máx. 20 MB) → lectura fresca (si falla, no
  restaura) → resumen por apartado (`restorePlan`: faltan / ya existen /
  omitidos) con casillas y lista de lo que volvería → al confirmar,
  vuelve a leer, descarga una copia «antes-de-restaurar» y
  `applyRestore` **solo añade**: biblioteca y carpetas por id o mismo
  nombre (sin tildes); notas y perfiles solo si el deportista no tiene
  nada ahora; planes de semana semana a semana; asignaciones como filas
  nuevas (insert, nunca update; ya existe = mismo id o mismo deportista +
  día + nombre). Nada de deportistas fuera del equipo (omitidos). No toca
  `load-settings` ni `youtube-settings`; el readiness fijo no se
  restaura. Si falla a mitad, dice qué se guardó (con un «detalle
  técnico» del error); repetir no duplica. Tras descargar la copia
  «antes-de-restaurar» espera a que la página vuelva a estar visible
  (`bkWaitVisible`: en iPhone la descarga corta la conexión en marcha) y
  cada guardado se reintenta hasta 3 veces (`bkTry`).
- `purgeFormerAthletes`: al entrar el entrenador (y al dar de baja), se
  borran notas, perfil y planes de semana de deportistas que ya no están
  en su equipo; solo si la lista del equipo se cargó bien
  (`athletesLoadOk`), para no borrar nada por un fallo de red.
- Política de privacidad versión 2: añade lo que anota el entrenador y
  los menores de 14 años (consentimiento de padre/madre/tutor).
- Las notas del entrenador sobre cada deportista van en app_data
  `athlete-notes` ({athleteId: texto}), no en `profiles.notes` (que el
  deportista puede leer); al entrar, la app mueve las antiguas y vacía la ficha.

## Cómo funciona el acceso (sin paneles de admin)
- No hay un panel para "añadir deportistas" manualmente: se registran
  ellos mismos a través de un enlace de invitación.
- Dos tipos de enlace (generados dentro de la sección "Compartir" de la
  propia app, a partir de `location.origin + location.pathname`):
  - `?invite=<coachId>` → quien se registre queda vinculado como
    deportista de ese entrenador.
  - `?invite=coach&code=<código>` → quien se registre se convierte en un
    entrenador nuevo e independiente, con su propio equipo. **Solo con
    invitación** (supabase/4-invitaciones-entrenador.sql): tabla
    `coach_invites` (código de un solo uso, caduca a los 7 días) y
    `app_admins` (solo Antonio). Únicamente el responsable ve la tarjeta
    «Invitar a otro entrenador» en Compartir (`renderCoachInvites`: crear,
    lista con estado, copiar, anular). Al registrarse, la app comprueba el
    código (`check_coach_invite`) y lo manda en los datos de la cuenta
    (`coach_invite`); un trigger en `profiles` (`require_coach_invite`)
    rechaza cualquier perfil de entrenador sin invitación válida y la marca
    como usada. `?invite=coach` sin código (enlace antiguo) ya no sirve.
- Sin ningún `?invite=` en la URL, la entrada pregunta «¿Cómo entras?»:
  «Soy deportista» / «Soy entrenador» (`loginRole`, recordado en
  `localStorage` `ap-login-role`). Solo orienta los textos: el deportista
  ve «pídele el enlace a tu entrenador», el entrenador ve que necesita
  una invitación (ya no hay «Crear cuenta» de entrenador).
  Si elige el botón equivocado entra igual a su cuenta y se le avisa.
- Seguridad: todo texto escrito por usuarios (nombres, notas…) que acabe
  en HTML pasa por `esc()`, también en títulos de ventanas (`openModal`
  no lo limpia: hay que pasarle el título ya limpio).

## Diseño
- Paleta: negro / rojo / blanco (variables CSS `--bg`, `--yellow` (rojo
  principal), `--ember` (rojo secundario), `--sage` (color de «completado»)).
- Dos temas, todo por variables CSS (no usar colores fijos que solo
  funcionen en uno):
  - «Estadio nocturno» (por defecto, en `:root`): negro con halo rojo
    (`--page-glow`), tarjetas de cristal (`--glass`, `--blur`), brillo rojo
    en botones y en «hoy» (`--glow-red`). Fuentes Outfit + DM Sans.
  - «Estudio claro» (`:root[data-theme="light"]`): blanco roto, tarjetas
    blancas con sombra suave; el logo va sobre una baldosa negra
    (`--logo-tile`). Fuente Plus Jakarta Sans.
  - Cada usuario lo elige en «Opciones» (entrenador y deportista). Se guarda
    en su cuenta (`user_metadata.theme` de Supabase Auth, sin tabla nueva)
    y en `localStorage` (`ap-theme`) para aplicarlo antes de pintar.
- Logo: escudo "AG Athlete Performance" (imagen WebP embebida en base64 en
  la constante `LOGO_SRC` de `index.html`; se pinta en todas las
  `<img class="brand-logo">`). Lema debajo: "ELEVA TU RENDIMIENTO".
- Fechas: siempre en hora local (`localISO`, `todayISO`, `addDays`,
  `startOfWeek`); nunca usar `toISOString()` para fechas de calendario.

## Funcionalidades ya construidas
- Entrenador: panel con métricas, gestión de deportistas (editar/dar de
  baja), biblioteca de ejercicios (con carpetas, categorías/etiquetas, filtro
  por etiquetas —deben tener todas las marcadas— y vídeo de YouTube/Vimeo con
  miniatura; botón «Importar de YouTube»: con la YouTube Data API v3 y la
  llave del entrenador trae todos los vídeos públicos de su canal, o los
  que pegue por enlace —sirve para los no listados—, y crea un ejercicio
  por vídeo con su título, carpeta y etiquetas; los ya importados salen
  marcados como «Ya está en tu biblioteca»; botón «📚 Catálogo AG», solo
  para el responsable de la app (`is_app_admin`, `agCatalogImport`): lee
  `videos-ag/catalogo-ejercicios.json` de la rama `videos-ag` en GitHub
  y añade las fichas aprobadas que no estén ya —mismo id `ex_agfp0001`,
  mismo vídeo o mismo nombre—, con carpeta = `app_carpeta` (una de las 11
  de `AG_FOLDER_IDS`, según `videos-ag/ESTRUCTURA-CARPETAS.md`; si ya hay
  una carpeta con ese nombre, se usa), etiquetas existentes y la ficha en
  las notas; descarga antes una copia, solo añade y valida cada ficha
  (privado, etiquetas inventadas, carpeta fuera de las 11, sin aprobación
  → no). Además de las de serie (`TAG_OPTIONS`), el catálogo acepta los
  6 métodos Long Force y los 4 tipos de fuerza (`AG_EXTRA_TAGS`: LISS,
  LICT, MICT, MIIT, HIIT, HIIT+, Low Force, High Force, Fast Force, Long
  Force), que solo usa Antonio; no son de serie para los demás, creador de sesiones por bloques con nombre (cada bloque agrupa
  varios ejercicios, que pueden agruparse en superseries: `blk.supersets`
  = [{id, rounds, rest}] y cada ejercicio de la superserie lleva
  `supersetId`; sus series se rellenan con las rondas pero se pueden cambiar
  a mano (`setsCustom`), hasta que se vuelvan a cambiar las rondas; para
  agrupar: casilla en cada ejercicio + barra «Crear superserie» / «Añadir
  a la superserie X» / «Sacar de la superserie»; etiquetas A1, A2…)
  (en el editor cada fila muestra la miniatura del vídeo, que viene del
  ejercicio de la biblioteca —ya no hay campo de enlace—; el buscador de
  ejercicios filtra por palabras del nombre o etiquetas, sin tildes, con
  chips de carpeta; las ventanas ocupan toda la pantalla en móvil)
  organizadas en carpetas, cuestionarios personalizables,
  "Planificación" (antes "Calendario"): vista Semana y vista Mes, botones
  ‹ Hoy ›, el día actual resaltado en rojo; al entrar siempre abre la
  semana/mes actual. Al pulsar un día: "Añadir sesión" o "Añadir
  cuestionario" (se pueden asignar varios cuestionarios distintos el mismo
  día; el mismo cuestionario no se repite para el mismo deportista y día).
  Asignar a uno o varios deportistas y en uno o varios días (`multiDateHtml`/
  `wireMultiDate`: días de la semana marcados durante 1-12 semanas, contando
  desde la fecha elegida; también en «Asignar a otro»), con opción de crear una sesión nueva
  sin salir del flujo, o de crear una a partir de otra ya existente
  ("Modificar esta sesión y guardarla con otro nombre": nueva plantilla en
  Sesiones). El desplegable de sesiones agrupa por carpeta y, con más de 5,
  lleva buscador (`sessOptionsHtml`). Lo asignado a un día se puede editar (sesiones; los cambios van solo
  a ese día, también a su plantilla, o se guardan como sesión nueva en
  Sesiones —con otro nombre— y la asignación pasa a apuntar a ella) y quitar (sesiones y
  cuestionarios; borra la fila de `athlete_items`). Al pulsar algo
  asignado se abre una ficha (`assignmentCard`): fecha editable, resumen
  (superseries desplegables, con la miniatura del vídeo de cada ejercicio, que
  se reproduce al pulsarla; igual en el botón «Ver» de Sesiones) y botones Editar / Previsualizar (vista del
  deportista bloqueada) / Asignar a otro (copia sin lo marcado) / Eliminar. Desde "Deportistas", botón "Planificación" que abre
  la planificación filtrada por ese deportista. Seguimiento de lo completado, sección
  "Compartir" con el enlace de invitación de deportistas y, solo para el
  responsable, las invitaciones de entrenador.
- Deportista: pantalla «Hoy» al entrar (saludo, lo de hoy en tarjetas
  grandes con «Empezar sesión» / «Responder», tira de la semana —al tocar un
  día se ve lo de ese día ahí mismo (`todaySel`), o «Sin entrenamiento» si no
  hay nada—, aviso para
  instalarla en el móvil que se puede ocultar), su semana con lo asignado, detalle de sesión (marcar
  bloques/ejercicios hechos, dejar RPE y comentarios, reproductor de
  vídeo incrustado), responder cuestionarios, historial. El RPE de la
  sesión se marca con 11 botones grandes (0-10, escala CR-10 de Foster,
  `RPE_ESCALA`, colores por banda Verde 0-4 / Amarillo 5-6 / Rojo 7-10).
- Móvil: el menú va arriba, fijo al bajar, y se desliza de lado
  (entrenador, orden por uso: Panel, Planificación, Deportistas…); el del
  deportista (4 apartados) cabe entero. No usar barra fija abajo: la
  pastilla de Netlify ocupa la esquina inferior derecha.
- **Sistema de carga: `ESPECIFICACION-CARGA-Y-ENTRENAMIENTO.md` es la fuente
  de verdad** (no inventar coeficientes, umbrales ni textos). Fase A hecha:
  cada sesión (plantilla y asignada) tiene `tipo` (4 tipos), `impacto`
  (Verde/Amarillo/Rojo solo en Preparación Física; en los demás se deriva),
  `rpeTarget` (0-10) y `duration` (0-300); el deportista registra `rpe`
  (0-10) y `durationDone`. Todo en el bloque «DOMINIO · CARGA» de
  index.html (funciones puras, nada se guarda): `cargaSesion` (cruda =
  RPE × min, con RPE real o, si no, el objetivo = «previsto»; ponderada =
  cruda × coeficiente; peaje), `dayLoads` (varias sesiones el mismo día se
  suman), `weekMetrics` (lunes-domingo: suma, media, DE n-1, monotonía,
  strain, peaje; estado Cerrada / Sin cerrar / En curso / Prevista),
  `acwrOn` (7 d / (28 d / 4), desde el día 28 del plan; series total, pf y
  dep; el plan empieza en `inicioPlan`: la primera sesión con carga
  calculable o un descanso, no una sesión suelta sin RPE ni minutos), `athleteLoad` (avisos: monotonía > 2 y |Δ| > 25 % solo en semanas
  cerradas; ACWR < 0,8 o > 1,5). Sesiones antiguas sin tipo = PF Amarillo.
  Coeficientes y eje (cruda/ponderada) en Opciones del entrenador → app_data
  `load-settings` (el deportista usa los de por defecto y la cruda).
  Pruebas: `node tests/carga.test.js` (casos del apartado 11).
  Fase B hecha (bloque «DOMINIO · READINESS»): cuestionario fijo
  «Wellness diario (readiness)» (`readinessTemplate`, type 'readiness', id
  'readiness', preguntas con id = clave: sueno, recup, energia, calma, dolor,
  prep; no se edita ni borra y se crea solo para cada entrenador).
  `nivelReadiness` (total 6-30, Alto/Moderado/Bajo, tope en Moderado con
  banderas), `readinessDe` (solo con las 6), `impactoColumna` (varias
  sesiones: la de más impacto), `recomendacion` (matriz; solo texto),
  `referenciaIndividual` (14 días previos, mínimo 5, DE n-1),
  `athleteReadiness` (avisos: racha baja, caída individual, caída con carga
  al alza). La decisión del entrenador se guarda en el propio cuestionario
  (`decision`); el entrenador puede añadir (con fecha atrasada), editar y
  borrar respuestas desde la ficha «Progreso». Los cuestionarios antiguos
  tipo 'wellness' se quedan en el historial pero no cuentan.
  Fase C hecha: en cada sesión (plantilla y día), solo en Preparación
  Física, `fuerza` (FUERZAS), `longForce` (LONG_FORCE), `submetodo` (solo
  HIIT/HIIT+, se preselecciona el primero y sugiere los minutos de
  referencia; se vacía con otros métodos) y `pieza` (PIEZAS). null = «Sin
  elegir»; las opciones «Sin…» son decisiones explícitas. Bloqueadas en
  Deporte, Competición y Descanso. No alteran la carga. `contenidoDia(a)`
  da el resumen corto; si la sesión no tiene fuerza, hereda la dominante
  de la semana.
  Fase D hecha (bloque «DOMINIO · PLANIFICACIÓN» + «PERFIL DEL
  DEPORTISTA» + «GENERAR SEMANA»): perfil privado del entrenador en
  app_data `athlete-profiles` ({athleteId: {nivel, posicion, nacimiento,
  altura, objetivo, fechaDiana, diasPF, minPF, testeo{capacidad:
  verde|amarillo|rojo}, expFuerza, lesiones[{zona,tipo,fecha,estado,
  restriccion}], pesos[{fecha,kg}]}}); botón «Perfil» en Deportistas.
  Fase y fuerza dominante por semana en app_data `week-plans`
  ({athleteId: {lunes: {fase, dominante}}}), barra encima de la semana en
  Planificación (con un deportista filtrado). `generarSemana` (patrón de
  7 días, orden de conservación [1,4,3,5,2], fase Competitiva: día 6
  Competición RPE 8 80 min y rojos a RPE 8) y botón «Generar semana»
  (crea sesiones sin ejercicios, `generated: true`; por defecto no toca
  los días que ya tienen algo). `avisosPerfil`: foco recomendado
  (capacidad en rojo), experiencia < 1 año con > 2 días de alto impacto,
  lesión activa. Salen en «Estado del equipo» y en «Progreso».
  Los deportistas no leen perfiles ni planes de semana (su regla de
  lectura solo permite las claves de biblioteca).
- Apartado «Carga» en el menú del entrenador (`renderLoadSection`): selector
  de deportista y su ficha «Progreso» dentro de la página. En móvil (<700px)
  las tablas de semanas y de readiness se ven como tarjetas (`.m-cards`;
  la tabla es `.d-table`) y los avisos largos saltan de línea. Al pulsar
  una semana (tarjeta, fila o su barra en la gráfica) se abre
  `weekDetail`: gráfica de 7 días (estimada discontinua / real roja) y
  cada día con sus sesiones, comentario, readiness y cuestionario de RPE.
  «Estimada» = siempre el plan (RPE objetivo × minutos), aunque la sesión
  esté hecha; «Real» = solo lo registrado (`cargaEstimadaReal`; sin
  minutos hechos, los previstos). Cruda y ponderada. Solo muestra: no
  cambia ningún cálculo.
  Tarjetas de arriba (`KPI_TILES`): cada entrenador elige cuáles y en qué
  orden con «✎ Elegir tarjetas» (`pickTilesForm`); se guarda en app_data
  `load-tiles` (lista de ids; sin guardar = `KPI_DEFAULT`, las 5 de
  siempre). Las de «un día» y «media de la semana» llevan ‹ Hoy › (`kpiNav`,
  no se guarda). Readiness semana a semana (`drawRdWeek`): barra por día
  con su puntuación encima, color por nivel; al pulsar un día, sus 6
  respuestas. La gráfica de 28 días pone la puntuación en cada punto.
- Panel: tabla «Estado del equipo»; ficha «Progreso» (`athleteProgress`)
  con gráficas SVG propias (`weeklyLoadChart` registrado/previsto,
  `acwrChart` 3 series con banda 0,8-1,5) y tabla de semanas; el historial
  del deportista muestra su evolución. Planificación (vista Semana): «Copiar
  semana» a otra semana y/o a otros deportistas (`copyWeekForm`). En el
  calendario cada sesión lleva el color de su impacto.
- Ver una sesión/cuestionario (deportista o entrenador) se abre en una
  hoja superpuesta (`openSheet`/`closeSheet`, pantalla completa en móvil).
  La sesión se pinta en tarjetas por ejercicio (miniatura del vídeo que se
  reproduce ahí mismo al pulsarla, chips de series/reps/carga/descanso,
  casilla «Hecho»), con las superseries agrupadas. Quitar algo de un día
  solo borra esa asignación; la plantilla sigue en Sesiones/Cuestionarios.

## Convenciones a mantener
- Un solo archivo `index.html`, nada de build step ni dependencias npm.
- Los cambios se prueban abriendo el archivo o la URL de Netlify
  directamente. La única prueba automática es `node tests/carga.test.js`
  (cálculos de carga); ejecútala si tocas el bloque «DOMINIO · CARGA».
- Antonio (el usuario) no es programador: explica los cambios en lenguaje
  sencillo cuando apliques algo importante, y evita dar por hecho jerga
  técnica.

## Protocolo de trabajo compartido (Claude Code, Muse y otras IA)

Antonio trabaja en esta app con más de una IA (Claude Code y Muse).
Las conversaciones de cada IA son privadas y no se comparten entre sí:
**GitHub es la memoria compartida**. Toda decisión importante debe quedar
escrita en este repositorio, no solo en un chat, para que Antonio no
tenga que repetir las cosas.

Reglas para cualquier IA que trabaje aquí:

1. **Antes de tocar nada**, lee este `CLAUDE.md` completo. Si el cambio
   toca carga o readiness, lee también
   `ESPECIFICACION-CARGA-Y-ENTRENAMIENTO.md`, que es la fuente de verdad
   de ese sistema: no inventes coeficientes, umbrales ni textos.
2. **Un cambio cada vez, en su rama y su pull request.** Casi todo vive
   en un único `index.html`: dos IA editándolo a la vez generan
   conflictos. Antes de empezar, comprueba que no haya otra pull request
   abierta tocando lo mismo; si la hay, avisa a Antonio y espera.
3. **Nunca trabajes directamente sobre `main`.** Antonio revisa cada
   pull request y es él quien fusiona; Netlify publica al fusionar.
4. **Explica cada pull request en lenguaje sencillo**: qué cambia para
   Antonio y sus deportistas, qué archivos se tocan, qué pruebas se han
   ejecutado y qué queda pendiente. Antonio no es programador.
5. **Pregunta antes de implementar** si algo es ambiguo, si hay que
   añadir campos nuevos o si cambia cualquier criterio del sistema de
   entrenamiento. Antonio revisa cada cambio antes del siguiente y no
   acepta aproximaciones.
6. **Si el cambio altera cómo funciona la app, actualiza este
   `CLAUDE.md` en la misma pull request.** Si se toma una decisión de
   producto o de criterio, anótala con fecha en `DECISIONES.md`.
7. **Pruebas**: si tocas el bloque «DOMINIO · CARGA», ejecuta
   `node tests/carga.test.js` y di el resultado en la pull request.
8. **Publicaciones agrupadas** (decidido por Antonio, 2026-12-24): cada
   Merge gasta saldo de Netlify, así que los cambios de la app se juntan
   en una sola pull request y no se abre hasta que Antonio diga que la
   tanda está completa. Lo de vídeos va en la rama `videos-ag`, que no se
   fusiona.
9. **Base de datos**: los cambios de Supabase se guardan como SQL en la
   carpeta `supabase/` y los ejecuta Antonio a mano en el SQL Editor,
   con pasos numerados. Nunca pidas ni aceptes claves secretas por chat.
10. **Fechas de calendario siempre en hora local**, nunca `toISOString()`
   para el día de una sesión. Todo texto de usuario pasa por `esc()`
   antes de pintarse en HTML.
11. **No reescribas lo que funciona.** Esta app ya está en uso con
    deportistas reales: cambios pequeños, revisables y reversibles.

