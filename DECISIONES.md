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
