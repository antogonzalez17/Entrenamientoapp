# Registro de decisiones — Athlete Performance

Decisiones de producto y de criterio tomadas por Antonio, con fecha.
Sirve para que cualquier IA (Claude Code, Muse u otra) y el propio
Antonio sepan qué se decidió y por qué, sin depender de chats antiguos.
Las reglas de trabajo están en `CLAUDE.md` («Protocolo de trabajo
compartido») y el sistema de carga en
`ESPECIFICACION-CARGA-Y-ENTRENAMIENTO.md`.

## 2026-12-24 — Trabajo conjunto Claude Code + Muse

- Antonio conecta su GitHub a Muse y decide trabajar en la app con
  ambas IA en conjunto. GitHub es la memoria compartida: las decisiones
  importantes se escriben en el repositorio, no solo en un chat.
- Se añade el protocolo de trabajo compartido a `CLAUDE.md` y se crea
  este registro. Cambio solo de documentación: no se toca la app.
- Revisión de solo lectura hecha ese día (sin tocar código): la carga y
  el readiness cumplen la especificación y `node tests/carga.test.js`
  pasa entero. Riesgos a vigilar, por orden: copia de seguridad de la
  base de datos (no hay automática ni restauración), política de
  privacidad sin revisión legal, registro de entrenadores abierto con
  `?invite=coach`, estructura inicial de Supabase fuera del repo y
  borrado de cuenta solo para deportistas.

## 2026-12-24 — Restaurar una copia de seguridad

- Antonio pide poder recuperar la copia completa (.json) desde Opciones →
  «Tus datos», solo para el entrenador.
- Criterio: restaurar **solo añade lo que falta**; nunca borra ni
  sobrescribe nada de lo que hay (sobre todo RPE, minutos, comentarios y
  respuestas de los deportistas). Restaurar dos veces no duplica.
- Decisiones de Antonio sobre las dudas planteadas:
  1. Lo que se borró a propósito después de la copia vuelve si se
     restaura: se avisa en el resumen y cada apartado se puede desplegar
     para ver qué volvería (no se eligen elementos sueltos, solo apartados).
  2. «Ya existe» también si se recreó igual: mismo nombre en biblioteca y
     carpetas; mismo deportista + día + nombre en asignaciones.
  3. Notas y perfiles se tratan enteros: solo se recuperan si el
     deportista no tiene nada ahora (no se mezclan). Los planes de semana
     sí se recuperan semana a semana.
- No se recupera nada de deportistas que ya no están en el equipo
  (aparecen como omitidos). Los ajustes de carga y el canal de YouTube no
  se tocan; la llave de Google sigue sin ir en la copia.
- Antes de restaurar se descarga sola una copia del estado actual.
- La descarga de la copia pasa a leer todo de la base de datos en ese
  momento; si falla alguna lectura, no descarga (antes podía salir
  incompleta sin avisar). El archivo lleva `formato: 2`; las copias
  anteriores (sin número) se aceptan.
- Fuera de este cambio: copias automáticas, recrear cuentas borradas.
  No hace falta tocar Supabase.

## 2026-12-24 — Registro de entrenadores solo con invitación

- Hasta ahora cualquiera podía crearse una cuenta de entrenador (botón
  «Crear cuenta» o enlace `?invite=coach`). No veía datos ajenos, pero
  usaba el plan gratuito de Supabase. Se cierra en la base de datos, no
  solo en la pantalla.
- Decisiones de Antonio:
  1. Solo él puede invitar entrenadores (tabla `app_admins`).
  2. Cada invitación sirve una sola vez y caduca a los 7 días; se puede
     anular mientras esté pendiente.
  3. Las cuentas de entrenador que ya existen (la suya y la de un amigo
     que aún no la usa) se quedan como están.
- El enlace antiguo `?invite=coach` deja de servir y lo explica. El
  enlace de deportistas no cambia (queda pendiente valorar más adelante
  si también se limita).
- Cambio de Supabase: `supabase/4-invitaciones-entrenador.sql`, que
  ejecuta Antonio poniendo su email en el paso 5.

## 2026-12-24 — Carga día a día de cada semana

- En «Carga», al pulsar una semana se ve la carga de cada día, estimada y
  real, con las sesiones, el comentario del deportista y los cuestionarios
  de readiness y de RPE de ese día.
- Criterio de Antonio: «estimada» es siempre su plan (RPE objetivo ×
  minutos previstos) aunque la sesión ya esté hecha, y «real» solo lo que
  registra el deportista; así ve cuánto se desvía de lo planificado. Se
  muestran las dos cargas, cruda y ponderada.
- Es solo una vista: no cambia ningún cálculo ni ningún aviso de la
  especificación.

## 2026-12-24 — Tarjetas a elegir y readiness día a día en «Carga»

- Cada entrenador elige qué tarjetas ve arriba de la ficha (y en qué
  orden). Su elección se guarda en su cuenta (app_data `load-tiles`): le
  sale igual en cualquier dispositivo y no cambia lo que ven los demás
  entrenadores. Sin elegir, salen las cinco de antes.
- Tarjetas disponibles: carga de la semana en curso, última semana
  cerrada, carga de un día (estimada y real, con flechas), sesiones sin
  registrar, monotonía de la semana en curso, ACWR hoy, readiness de un día
  (con flechas), media de readiness de la semana (con flechas) y
  cumplimiento 28 días.
- Readiness: además de la gráfica de 28 días, una vista semana a semana
  con la puntuación de cada día; al pulsar un día se ven sus 6 respuestas.
- Solo muestran datos: no cambia ningún cálculo ni aviso.

## 2027-01-02 — Arreglo del ping «Mantener Supabase activo»

- El workflow que evita que Supabase pause el proyecto gratuito fallaba
  desde el 24 dic 2026: consultaba la tabla `app_data` sin sesión y
  Supabase responde 401 «permission denied for table app_data» al rol
  anónimo (los permisos están más cerrados que cuando se creó).
- Arreglo aprobado por Antonio: el ping ahora comprueba un código de
  invitación de entrenador que no existe con la función pública
  `check_coach_invite` (la de la pantalla de registro). Toca la base de
  datos, responde «no_valida» y no enseña ni cambia ningún dato.
- No se abre ningún permiso de lectura anónimo sobre las tablas ni se
  toca RLS. Verificado antes de la PR: la petición equivalente responde
  200 «no_valida».
