# Decisiones · vídeos AG Football Performance y biblioteca de la app

Registro de decisiones del trabajo de vídeos (Antonio, Muse y Claude
Code). Vive solo en la rama `videos-ag`, que **no se fusiona con
`main`** (así no se publica nada en Netlify ni se gasta saldo). Con la
tanda de publicaciones de enero, estas decisiones se copiarán a
`DECISIONES.md` de `main`.

Reglas generales de trabajo: `CLAUDE.md` de `main` («Protocolo de
trabajo compartido»).

## 2026-12-25 — Sistema de trabajo y catálogo compartido

### Reparto de papeles
- **Antonio** graba clips dentro de sus sesiones normales de gimnasio
  (no hay sesiones especiales de grabación) y los sube al chat de Muse.
  Aprueba cada ficha con fecha. **Su descripción del ejercicio manda**:
  nadie renombra ni reclasifica un ejercicio mirando solo las imágenes.
- **Muse** clasifica cada clip en un pilar, le da temática, título,
  guion de voz en off y ficha; edita el vídeo de biblioteca y el short;
  lleva el registro de pilares y rendimiento; escribe las fichas en
  `videos-ag/catalogo-ejercicios.json`.
- **Claude Code** valida técnicamente cada ficha (solo dice lo que
  cambiaría y por qué) y prepara la importación a la app.

### Contenido y publicación
- Objetivo 50/50: captar clientes con YouTube y llenar la biblioteca de
  ejercicios de la app.
- Cinco pilares: MD (rendir en temporada y día de partido),
  Prevención/readaptación (rodilla, tobillo, cadera, pelvis, zona
  lumbar…), Visual/reto, Informativo (tipos de entrenamiento,
  metodología, instrumentos o apps) y Biblioteca (ejercicios puros).
- Informativo y Visual/reto alternan cada quincena. Solo YouTube por
  ahora: 2 shorts por semana, biblioteca y 1 vídeo largo cada 2 semanas.
  Siempre voz en off, sin hablar a cámara.
- Audiencia: deportistas en general. Solo el pilar MD usa lenguaje de
  partido y temporada.
- Lesiones: sin promesas de curación, lenguaje prudente.
- Los vídeos de biblioteca son **públicos** en el canal.

### El catálogo: `videos-ag/catalogo-ejercicios.json`
- Un único archivo JSON. Las fichas van en la lista `fichas`;
  `plantilla_ficha` muestra todos los campos vacíos y
  `valores_permitidos` las opciones cerradas. Ni la plantilla ni los
  valores se importan.
- Campos de cada ficha:
  - `id`: código fijo `AGFP-0001`, `AGFP-0002`… Nunca cambia ni se
    reutiliza.
  - `estado`: `borrador` (Muse) → `validada` (Claude) → `aprobada`
    (Antonio) → `importada`; o `descartada`.
  - `descripcion_antonio`: la descripción de Antonio, tal cual.
  - `nombre_es` (el que sale en la app; único y definitivo) y `nombre_en`.
  - `pilar`: uno de los cinco, escrito exactamente como en
    `valores_permitidos`.
  - `zona_corporal`: articulación o zona principal (rodilla, tobillo,
    cadera, pelvis, zona lumbar…). Clave en Prevención/readaptación.
  - `patron`, `objetivo`.
  - `momento_md`: solo en el pilar MD; en los demás, `null`.
  - `material` (lista), `nivel` (Iniciación / Intermedio / Avanzado),
    `dosis` (texto orientativo).
  - `claves_tecnicas` (lista de 2 a 4), `error_comun`, `progresion`,
    `regresion`, `precauciones`.
  - `youtube_biblioteca`: enlace del vídeo que irá a la app.
  - `youtube_visibilidad`: público / oculto / privado.
  - `youtube_short`: enlace del short, o `null`. Solo para el registro.
  - `app_carpeta`: carpeta de la app (= el pilar).
  - `app_etiquetas`: etiquetas de la app (ver regla abajo).
  - `video_madre`: `ubicacion` (`drive` o `disco`), `ruta` genérica,
    `archivado_el` (fecha o `null`) y `copia_verificada` (sí/no).
  - `validacion`: `por`, `fecha` y `cambios` (qué se cambió y por qué).
  - `aprobada_por_antonio`: fecha del OK de Antonio, o `null`.
  - `importada_el`: fecha de importación a la app, o `null`.
- **El repositorio es público**: nada personal ni de clientes en el
  catálogo, y rutas del vídeo madre genéricas (p. ej.
  `AG/2026-01/clip-003`). El código de entrenador de Antonio **no** se
  escribe en el catálogo ni en ningún archivo del repositorio.

### Almacenamiento de los vídeos madre
- Drive es el almacén caliente (solo lo reciente); un disco duro
  externo USB de 1 TB es el archivo frío.
- Cuando Drive se llene o un paquete lleve meses publicado: se copia al
  disco, se verifica la copia y solo entonces se retira de Drive. En el
  catálogo se actualiza `video_madre` (ubicación, ruta, fecha y copia
  verificada).

### Cómo pasa una ficha a la app (sin campos nuevos en la app)
- **Carpeta** = pilar: MD, Prevención/readaptación, Visual/reto,
  Informativo o Biblioteca (si no existe en la app, se crea).
- **Etiquetas** = patrón y cualidad, **solo con las etiquetas que ya
  existen en la app** (las de `valores_permitidos.app_etiquetas`, p. ej.
  «Tren inferior» + «Isométrico»). No se crean etiquetas nuevas sin OK
  de Antonio.
- Nombre ← `nombre_es`; vídeo ← `youtube_biblioteca`; el resto de la
  ficha (nombre en inglés, zona, objetivo, material, nivel, dosis,
  claves, error común, progresión, regresión, precauciones) va ordenado
  en las **notas** del ejercicio. En la app el deportista ve solo el
  nombre y el vídeo; las notas las ve el entrenador en Ejercicios.
- Los ejercicios van **solo a la cuenta de entrenador de Antonio**,
  nunca de serie para todos los entrenadores.

### Importación: con «Restaurar copia» de la app
- Claude prepara, a partir de las fichas aprobadas, un archivo con el
  formato de la copia de seguridad que solo contiene esos ejercicios.
  Antonio lo abre en Opciones → «Restaurar copia». Esa función solo
  añade (no borra ni cambia), no duplica, solo vale en su propia cuenta
  y descarga antes una copia de seguridad.
- El archivo de importación **no se sube a GitHub**: Claude se lo pasa
  a Antonio directamente. El código de entrenador lo da Antonio en el
  chat cuando haga falta.
- Solo se importan fichas con `estado: aprobada` y fecha en
  `aprobada_por_antonio`, y nunca con `youtube_visibilidad: privado`.
- Orden: primero 1 ejercicio, luego 5 y solo después el resto. Antes de
  cada importación, copia de seguridad descargada. Antonio comprueba en
  la app que aparecen y se reproducen antes del siguiente paso.
- Tras cada importación se marca la ficha como `importada` con su fecha.

## 2026-12-26 — Carpeta AG-FLUJO en Drive
- El almacén caliente de Drive es la carpeta `AG-FLUJO`, creada el
  2026-12-26 en la cuenta principal de Antonio. No está compartida
  con su otra cuenta ni con nadie más.
- Muse trabaja con esa cuenta principal; Claude también tiene acceso
  a ella, así que ambos usan la misma carpeta `AG-FLUJO`.
- Dentro, rutas genéricas por año-mes y código de ficha, por ejemplo
  `AG-FLUJO/2026-12/AGFP-0001/`. En el catálogo, `video_madre.ruta`
  apunta a esa ruta genérica, sin datos personales.
- Al vaciar al disco externo de 1 TB se copia, se verifica la copia y
  solo entonces se retira de `AG-FLUJO`, actualizando el catálogo.

## 2026-12-26 — Carpeta por paquete en Drive
- Antonio acepta una carpeta por paquete de vídeos en `AG-FLUJO`
  (ejemplo: `AG-FLUJO/2026-12/dead-bug-variantes/` con vídeos de
  biblioteca, short, guion y descripción juntos), en lugar de una
  carpeta por ficha. La ruta de cada ficha en el catálogo apunta a
  su archivo dentro del paquete.
- El vídeo de biblioteca de AGFP-0003 muestra los dos lados
  (un clip con cada mano, unidos en un solo vídeo).

## 2026-12-26 — Importaciones hechas y botón «Catálogo AG» (tanda de enero)

- Prueba con 1 ejercicio (AGFP-0001) por «Restaurar copia»: Antonio
  confirma que aparece y que el vídeo se reproduce. Marcada `importada`.
- Antonio pide un botón en la app para no depender de archivos. Claude lo
  deja preparado para la **tanda de enero** (no publicado todavía):
  - En Ejercicios, botón «📚 Catálogo AG», **solo para el responsable de
    la app**; los demás entrenadores no lo ven.
  - Lee este catálogo de la rama `videos-ag` en GitHub y muestra las
    fichas `aprobada` (con fecha de Antonio) que aún no están en la
    biblioteca. Se considera que ya está si coincide el código
    (`ex_agfp0001`…), el vídeo o el nombre.
  - Rechaza y explica: vídeo privado, etiquetas que no existen en la app,
    carpeta distinta del pilar, enlace de YouTube no reconocido.
    `borrador` y `validada` solo se cuentan como pendientes;
    `descartada` se ignora.
  - Una ficha `importada` que no esté en la biblioteca (borrada a mano)
    sale desmarcada y con aviso.
  - Antes de añadir descarga una copia de seguridad; solo añade; si falla
    la conexión no cambia nada y se puede repetir.
  - La app no escribe en GitHub: tras importar, Claude o Muse marcan las
    fichas como `importada` en el catálogo.
  - Hasta que se publique en enero, se sigue importando con el archivo
    para «Restaurar copia».
- **Para Muse:** el formato del catálogo no cambia. Importante para que el
  botón funcione: `pilar` y `app_carpeta` iguales y escritos como en
  `valores_permitidos`, etiquetas solo de `valores_permitidos.app_etiquetas`
  y `aprobada_por_antonio` con fecha `AAAA-MM-DD`.

## 2026-12-27 — Carpetas de la app según Human Ability
- Sustituye la regla anterior de carpeta = pilar. Las carpetas de
  ejercicios de la app siguen la metodología 1% de Antonio
  Expósito / Human Ability:
  1. Fundamentos · Respiración
  2. Fundamentos · Movilidad
  3. Fundamentos · Control y activación
  4. Velocidad Short (aceleraciones, sprint cortos, CoD)
  5. Velocidad Long (sprint largo lineal y multidireccional,
     técnica de carrera)
  6. Jump & Throw (saltos, pliometría, lanzamientos, balísticos)
  7. Fuerza principal (fuerza clásica)
  8. Fuerza isométrica
  9. Fuerza excéntrica
  10. Resistencia (una carpeta; el método va como etiqueta:
      HIIT corto, HIIT largo, Continuo, RSA)
  11. Play (juegos, reactividad, coordinación, agilidad con
      decisión)
- Etiquetas: zona y cualidad fina. Pilar de contenido y objetivo:
  en las notas de la ficha, no como carpeta.
- AGFP-0001 a 0003 (dead bug) van a «Fundamentos · Control y
  activación». La 0001 ya importada la mueve Antonio de carpeta
  en la app; el archivo de importación de 0002 y 0003 debe nacer
  ya con la carpeta nueva.

## 2026-12-27 — Correcciones a la entrada anterior (Claude Code, con OK de Antonio)

- **Etiquetas de Resistencia: los 6 métodos Long Force exactos** de la
  especificación (sección 4): `LISS`, `LICT`, `MICT`, `MIIT`, `HIIT`,
  `HIIT+`. **No** «HIIT corto, HIIT largo, Continuo, RSA»: así lo dice el
  documento de Antonio (`videos-ag/ESTRUCTURA-CARPETAS.md`, «ningún
  método queda fuera», sin submétodos ni intensidades fusionadas). Ya
  están en `valores_permitidos.app_etiquetas` del catálogo.
- Antonio decide que esas 6 etiquetas sean **de serie para todos los
  entrenadores** en la app (cambio de la app en la tanda de enero).
- AGFP-0002 y 0003 **ya estaban importadas** (2026-12-27) en la carpeta
  «Prevención/readaptación», igual que la 0001. Para pasar los 3 dead
  bugs a la carpeta nueva basta con que Antonio **renombre esa carpeta**
  en la app a «Fundamentos · Control y activación» (solo tiene esos 3).
- El botón «📚 Catálogo AG» (tanda de enero) se adapta: `app_carpeta`
  debe ser una de las 11 carpetas y ya no tiene que coincidir con el pilar.
- Documento de referencia guardado en `videos-ag/ESTRUCTURA-CARPETAS.md`.
- Hecho (2026-12-27): Antonio ha renombrado en la app la carpeta
  «Prevención/readaptación» a «Fundamentos · Control y activación». Los 3
  dead bugs (AGFP-0001 a 0003) ya están en la carpeta nueva.
- Cambio de Antonio (2026-12-27): los 6 métodos Long Force **no** serán
  etiquetas de serie para todos los entrenadores; son solo de su
  biblioteca (cada entrenador pone las suyas). En el catálogo se siguen
  usando igual: están en `valores_permitidos.app_etiquetas` y la
  importación los acepta.
- Antonio (2026-12-27): etiquetas de tipo de fuerza escritas completas,
  **Low Force, High Force, Fast Force, Long Force**, solo para su
  biblioteca. Ya están en `valores_permitidos.app_etiquetas`. En el
  nombre del ejercicio va la forma corta: «Sentadilla pesada (High)».
  Ver `videos-ag/CHULETA-CLASIFICACION.md`.

## 2027-01-02 — Botón «Catálogo AG» publicado y 11 carpetas creadas

- La tanda de enero ya está en la app (PR #35): a partir de ahora las
  fichas aprobadas se importan con el botón «📚 Catálogo AG» en
  Ejercicios, no con archivos para «Restaurar copia».
- Antonio ha creado a mano en la app las 11 carpetas, escritas igual que
  en `valores_permitidos.app_carpeta`. Las 10 nuevas están vacías.
- Primera importación con el botón «📚 Catálogo AG» (2027-01-02):
  AGFP-0004 a 0009 (sesión MD fuerza sin impacto), validadas, aprobadas e
  importadas el mismo día. Antonio confirma que entran las 6 y que los
  vídeos se reproducen. Pendiente: archivar los vídeos madre en Drive y
  marcar `copia_verificada`.
