# Especificación · Carga y tipos de entrenamiento

Reglas del sistema de entrenamiento de Antonio José González (basado en la metodología de Antonio Expósito / Human Ability, adaptado a entrenamiento online) para implementar en la app **Athlete Performance**.

Este documento es la fuente de verdad. Está validado y probado en el planificador HTML previo. **No inventes coeficientes, umbrales ni redacciones: usa exactamente los de aquí.**

---

## 1. Tipos de sesión y semáforo de impacto

Cuatro tipos de sesión:

```
'Preparación Física' | 'Deporte-Entrenamiento' | 'Deporte-Competición' | 'Descanso'
```

El **impacto** es el modelo del semáforo. Importante: no mide el estímulo sobre el sistema nervioso, sino **el peaje o fatiga generado sobre las estructuras del organismo**.

| Impacto | Cuándo | Asignación | Color |
|---|---|---|---|
| `Verde` | Bajo impacto. Baja intensidad | Manual (solo en Preparación Física) | `#3f9142` |
| `Amarillo` | Impacto moderado. Alta intensidad sin pagar peaje, o menor | Manual (solo en Preparación Física) | `#d9a521` |
| `Rojo` | Alto impacto. Alta intensidad con fatiga considerable, pagando peaje | Manual (solo en Preparación Física) | `#cf2e2e` |
| `Deporte` | Sesión del deporte | **Automático** si tipo = Deporte-Entrenamiento | `#c76a8b` |
| `Competición` | Partido o prueba | **Automático** si tipo = Deporte-Competición | `#9c4f7d` |
| `Descanso` | Día sin carga | **Automático** si tipo = Descanso | `#5f92aa` |

Reglas de bloqueo en la interfaz:

- En **Preparación Física** el impacto lo elige el entrenador entre Verde / Amarillo / Rojo.
- En los otros tres tipos el impacto **no es editable**: se deriva del tipo.
- En Deporte y Competición se bloquean también fuerza, Long Force y pieza (no aplican).
- En Descanso se bloquean además RPE y minutos, y la carga es 0.

---

## 2. Cálculo de la carga

### 2.1 Carga cruda (sRPE de Foster)

```
cargaCruda = RPE × minutos
```

- `RPE` en escala 0-10 (CR-10 de Foster).
- `minutos` = duración real de la sesión.
- Si el tipo es `Descanso`, la carga es **0**.
- Se aplica **igual a los cuatro tipos de sesión**. Esto es importante: la versión anterior usaba RPE × horas en deporte y RPE a secas en preparación física, lo que las hacía comparables por casualidad. No repitas ese error.

**Qué RPE se usa:** si existe RPE real registrado por el deportista tras la sesión, se usa ese. Si no, se usa el RPE objetivo que fijó el entrenador. Hay que distinguir visualmente los días **registrados** (dato real) de los **previstos** (estimación): en los gráficos, los previstos se pintan atenuados.

### 2.2 Carga ponderada por especificidad

Cada sesión tiene un coeficiente según su tipo e impacto. La escalera es **suave y centrada en 1,0** a propósito: respeta la jerarquía de especificidad sin disparar la magnitud global, de modo que los umbrales de ACWR y monotonía siguen siendo interpretables.

```
cargaPonderada = cargaCruda × coeficiente
```

| Sesión | Coeficiente por defecto |
|---|---|
| Preparación Física · Verde | **0,90** |
| Preparación Física · Amarillo | **1,00** |
| Preparación Física · Rojo | **1,15** |
| Deporte-Entrenamiento | **1,30** |
| Deporte-Competición | **1,50** |

Los cinco valores deben ser **editables por el entrenador** desde los ajustes, con estos como valor inicial.

```js
function coeficiente(tipo, impacto, coefs) {
  if (tipo === 'Deporte-Competición')   return coefs.compet;
  if (tipo === 'Deporte-Entrenamiento') return coefs.deporte;
  if (impacto === 'Rojo')     return coefs.pfRojo;
  if (impacto === 'Amarillo') return coefs.pfAmarillo;
  return coefs.pfVerde;
}
```

### 2.3 Advertencias que deben aparecer en la interfaz

Esto no es decoración: es la honestidad del sistema y el entrenador lo necesita para defenderlo.

- **No existe coeficiente validado en la literatura.** Los TRIMP de Edwards usan 1-5 por zona de FC y están reconocidos como carentes de fundamento fisiológico. El de Stagno (1,25 / 1,71 / 2,54 / 3,61 / 5,16) sí se derivó midiendo lactato, y su forma es exponencial, no lineal. Ponderar es criterio del entrenador, no un hecho.
- **Ponderar por color se acerca al doble cómputo.** El semáforo se define por bandas de RPE (Verde 0-4, Amarillo 5-6, Rojo 7-10), así que el color es en parte una etiqueta del propio RPE: multiplicar por él se parece a calcular RPE² × minutos. Ponderar por **tipo de sesión** está mejor justificado, porque "es un partido" sí aporta información nueva (cambios de dirección, contactos, activación emocional).
- **Ponderar baja la monotonía.** Al separar más los días sube la desviación típica semanal, y la monotonía es media/DE. Una escalera marcada puede apagar avisos legítimos.

Por eso: **mostrar siempre la UA cruda junto a la ponderada**, en columnas separadas, nunca solo una.

### 2.4 Eje de peaje (independiente de la carga)

Segundo eje, que **no se mezcla** con la carga interna. Responde al marco de Vanrenterghem et al. (2017), que separa la vía fisiológica de la biomecánica porque los tejidos (hueso, tendón, cartílago) se adaptan mucho más despacio que el sistema cardiorrespiratorio, y un número único enmascara ese desfase.

| Impacto | Puntos de peaje |
|---|---|
| Verde | 1 |
| Amarillo | 2 |
| Rojo | 3 |
| Deporte | 3 |
| Competición | 3,5 |
| Descanso | 0 |

Se acumula por semana. Es una métrica más, nunca un multiplicador de la carga.

---

## 3. Métricas derivadas

Todas se calculan sobre el eje elegido por el entrenador (**cruda** o **ponderada**). Por defecto, **cruda**.

### 3.1 Semanales (bloques de 7 días)

```
suma      = Σ cargaDiaria (7 días)
media     = suma / 7
DE        = raíz( Σ(x - media)² / 6 )        ← n-1, con n = 7
monotonía = DE > 0 ? media / DE : 0
strain    = suma × monotonía
peaje     = Σ peajeDiario (7 días)
delta     = (sumaActual - sumaAnterior) / sumaAnterior
```

### 3.2 ACWR (ratio agudo:crónico)

```
agudo   = Σ carga de los días [i-6 .. i]        (7 días)
crónico = Σ carga de los días [i-27 .. i]       (28 días)
ACWR    = crónico > 0 ? agudo / (crónico / 4) : null
```

- Solo se calcula a partir del día 28 del plan y hasta el día de hoy. Antes, mostrar "requiere 28 días".
- Banda de referencia: **0,8 – 1,5**.
- Calcular **tres series**: total, solo preparación física y solo deporte. Verlas por separado es lo que permite saber de dónde viene una subida.

**Aviso honesto para la interfaz:** el ACWR está muy cuestionado en la literatura reciente. Preséntalo como una señal más, nunca como un semáforo de lesión.

### 3.3 Umbrales de aviso

| Aviso | Condición |
|---|---|
| Monotonía alta | monotonía > 2,0 en una semana cerrada |
| Salto de carga | \|delta\| > 25 % respecto a la semana anterior |
| ACWR fuera de banda | ACWR < 0,8 (infracarga) o > 1,5 (riesgo alto) |

Una semana solo genera avisos si está **cerrada**: todos sus días registrados y anterior a la semana en curso. Las semanas en curso o futuras se marcan "En curso" / "Prevista" y no disparan nada.

---

## 4. Long Force · métodos y submétodos

Continuo de métodos de acondicionamiento, de menor a mayor intensidad:

| Método | Descripción | Criterio neuromuscular | Sistema energético | RPE de referencia |
|---|---|---|---|---|
| `LISS` | Low Intensity Steady State · continuo a baja intensidad y ritmo constante (LSD) | Low Force | Oxidativo | 3-5 |
| `LICT` | Low Intensity Continuous Training · circuitos de resistencia muscular, acumulación de volumen | Low Force | Oxidativo | 3-5 |
| `MICT` | Moderate Intensity Continuous Training · tempo runs, continuo sin superar umbral | Low/High Force | Transición aeróbico-glucolítica | 6-7 |
| `MIIT` | Moderate Intensity Interval Training · series de umbral con recuperación | Low/High Force | Transición aeróbico-glucolítica | 6-7 |
| `HIIT` | High Intensity Interval Training | High Force | Glucolítico (láctico) | 8-9 |
| `HIIT+` | Interválico y repetido de muy alta intensidad | Fast Force | ATP-PC (aláctico) | 9-10 |

Más la opción **`Sin trabajo Long Force`**.

### 4.1 Submétodos

**Solo HIIT y HIIT+ tienen submétodo.** MICT y MIIT no se desdoblan (decisión tomada).

Al elegir `HIIT`:

| Submétodo | Descripción | Duración de referencia |
|---|---|---|
| `LI · Long Intervals` | Series de más de 60 s a alta intensidad, con recuperación | 30 min |
| `SI · Short Intervals` | Series de menos de 60 s a alta intensidad, con recuperación | 25 min |

Al elegir `HIIT+`:

| Submétodo | Descripción | Duración de referencia |
|---|---|---|
| `SIT → RLS` | Repeated Long Sprint · sprints de 15" a 30" o más | 25 min |
| `RST → RSS` | Repeated Short Sprint · sprints de 3" a 10" | 20 min |
| `HICT` | High Intensity Continuous Training · p. ej. bici con resistencia extremadamente alta, 10-20 min | 15 min |

La duración de referencia solo **sugiere** los minutos al elegir el submétodo; el entrenador la sobrescribe siempre.

Comportamiento: si el método cambia a uno sin submétodos, el submétodo se vacía. Si cambia a HIIT o HIIT+, se preselecciona el primero de su lista.

---

## 5. Campos del día de entrenamiento

| Campo | Valores | Notas |
|---|---|---|
| Tipo | los 4 de la sección 1 | Siempre editable |
| Impacto | según sección 1 | Bloqueado salvo en Preparación Física |
| Fuerza del día | `Low Force`, `Low+High`, `High Force`, `High+Fast`, `Fast Force`, `Fast+High (contraste)`, **`Sin trabajo de fuerza`** | Hereda la dominante de la semana hasta que se elige otra |
| Long Force | los 6 métodos + **`Sin trabajo Long Force`** | |
| Submétodo | según 4.1 | Solo visible con HIIT o HIIT+ |
| Pieza | `Fundamentos`, `Repeated HIT`, `Heavy Lifts`, `Jump & Throw`, **`Sin pieza`** | |
| RPE objetivo | 0-10 | Lo fija el entrenador antes de la sesión |
| RPE sesión | 0-10 | Lo reporta el deportista después |
| Minutos | 0-300 | |
| Notas | texto libre | |

**Las tres opciones "sin" son independientes entre sí.** Un día puede ser solo de fuerza, solo de acondicionamiento, mixto o ninguno de los dos. Ninguna afecta al cálculo de la carga. Etiquétalas con el texto completo ("Sin trabajo de fuerza"), nunca con un guion suelto: debe leerse como una decisión, no como un campo sin rellenar.

### 5.1 Fuerza dominante → sistema energético (nivel macrociclo)

```
Low Force              → Oxidativo
Low+High               → Oxidativo–Glucolítico (transición)
High Force             → Glucolítico
High+Fast              → Glucolítico
Fast Force             → ATP–PC
Fast+High (contraste)  → ATP–PC
```

### 5.2 Fase → bloque ATR

```
General     → Acumulación
Específica  → Transformación
Competitiva → Realización
```

---

## 6. Readiness · cuestionario Wellness

### 6.1 Las seis preguntas

Escala 1-5. **Las seis están escritas para que 5 sea siempre lo bueno.** Esto es crítico: en la versión original, fatiga, estrés y dolor iban en sentido contrario, y sumarlas en bruto daba puntuaciones sin sentido (alguien con dolor y estrés máximos podía sacar 30). No cambies la dirección de ninguna.

| Clave | Pregunta | 1 | 5 |
|---|---|---|---|
| `sueno` | ¿Cómo has dormido hoy? | muy mal | perfecto |
| `recup` | ¿Cómo de recuperado te sientes? | muy fatigado | totalmente recuperado |
| `energia` | ¿Cómo está tu nivel de energía? | sin energía | lleno de energía |
| `calma` | ¿Cómo de tranquilo te sientes? | muy estresado | muy tranquilo |
| `dolor` | ¿Estás libre de molestias o dolor? | dolor importante | ninguna molestia |
| `prep` | ¿Cómo de preparado te sientes para entrenar hoy? | nada preparado | totalmente preparado |

Las anclas de cada extremo deben mostrarse siempre bajo la pregunta. Sin anclas, cada deportista interpreta el 3 a su manera.

### 6.2 Puntuación y nivel

Rango real: 6-30.

| Total | Nivel | Color | Interpretación |
|---|---|---|---|
| 25-30 | **Alto** | `#3f9142` | Buena disponibilidad para entrenar |
| 19-24 | **Moderado** | `#d9a521` | Precaución y posible ajuste |
| ≤ 18 | **Bajo** | `#cf2e2e` | Reducir o modificar el impacto |

El cuestionario solo puntúa si están las seis respuestas. Incompleto = sin puntuación, no se promedia ni se grafica.

### 6.3 Regla de seguridad (obligatoria)

> La puntuación total no debe ocultar una señal importante.

```
si (dolor ≤ 2) o (energia === 1) o (recup === 1):
    el nivel NO puede ser 'Alto' → se topa en 'Moderado'
```

Se aplica aunque la suma llegue a 30. La interfaz debe mostrar **qué señal concreta lo ha provocado** ("molestias 2/5", "energía 1/5", "recuperación 1/5"). Sin esa explicación, a las dos semanas nadie entiende por qué un 27 salió amarillo.

```js
function nivelReadiness(r) {
  const total = ['sueno','recup','energia','calma','dolor','prep']
    .reduce((t, k) => t + Number(r[k]), 0);
  let nivel = total >= 25 ? 'Alto' : (total >= 19 ? 'Moderado' : 'Bajo');
  const banderas = [];
  if (Number(r.dolor)   <= 2) banderas.push(`molestias ${r.dolor}/5`);
  if (Number(r.energia) === 1) banderas.push('energía 1/5');
  if (Number(r.recup)   === 1) banderas.push('recuperación 1/5');
  const topado = banderas.length > 0 && nivel === 'Alto';
  if (topado) nivel = 'Moderado';
  return { total, nivel, banderas, topado };
}
```

### 6.4 Matriz readiness × impacto programado

Cruza el readiness del día con el impacto que ya estaba planificado.

| | 🟢 Low (Verde) | 🟡 Moderate (Amarillo) | 🔴 High (Rojo / Deporte / Competición) |
|---|---|---|---|
| **Readiness Alto** | Realizar | Realizar | Realizar |
| **Readiness Moderado** | Realizar | Ajustar | Reducir impacto |
| **Readiness Bajo** | Realizar | Reducir | Cambiar sesión |

Textos de cada casilla:

- **Realizar** — La sesión se puede hacer tal y como está planificada.
- **Ajustar** — Mantén la sesión, pero recorta volumen o baja un punto el RPE objetivo.
- **Reducir impacto** — Baja el día de alto a moderado impacto antes de entrenar.
- **Reducir** — Baja el día de moderado a bajo impacto, o recorta el volumen.
- **Cambiar sesión** — Cambia la sesión: pásala a bajo impacto, Fundamentos o trabajo regenerativo.

Mapeo de impacto a columna: `Verde → Verde`, `Amarillo → Amarillo`, `Rojo / Deporte / Competición → Rojo`. En días de `Descanso` no hay recomendación.

**REGLA CRÍTICA: la recomendación es solo texto. El plan NO se modifica nunca de forma automática.** Un sistema que cambia el plan solo pierde la confianza del entrenador a la tercera vez que se equivoca. La decisión es suya.

### 6.5 Referencia individual

Las bandas fijas tienen un punto débil: un deportista que siempre puntúa 22 no está en amarillo permanente, ese es su normal. Por eso, además del nivel absoluto:

```
media   = media de los totales de los 14 días ANTERIORES (solo días respondidos)
mínimo  = 5 días respondidos; con menos, mostrar "sin referencia todavía"
DE      = desviación típica muestral (n-1) de esos valores
señal   = total < (media - DE)   →  "claramente por debajo de su normalidad"
```

Mostrar siempre la diferencia en puntos respecto a su media.

### 6.6 Decisión final

Desplegable que **solo registra** lo que el entrenador hizo. No modifica nada:

```
'Sin decidir' | 'Mantener sesión' | 'Reducir volumen' | 'Reducir intensidad' | 'Cambiar impacto' | 'Sesión suspendida'
```

Su valor está en el histórico: a los dos meses permite ver si el readiness avisaba bien o si se ignoraba sin consecuencias.

### 6.7 Avisos de readiness

| Aviso | Condición | Gravedad |
|---|---|---|
| Racha baja | 2 o más días consecutivos con nivel Bajo | Alta |
| Caída individual | total < media − DE (ver 6.5) | Media |
| Caída con carga al alza | lo anterior **y además** la carga de la semana en curso supera la de la anterior | Alta — es la combinación que más conviene vigilar |

### 6.8 Quién responde y cuándo

En la app, lo responde **el deportista** desde su vista (el planificador anterior lo rellenaba el entrenador porque no había vista de deportista). El entrenador debe poder:

- Ver el readiness de cualquier día en el panel del deportista.
- Editar o introducir una respuesta con **fecha retroactiva**, para los días que llegan con retraso.
- Borrar la respuesta de un día.

Los días sin responder no rompen nada: no cuentan en medias, no se grafican y no generan avisos.

---

## 7. Plantilla semanal según disponibilidad

La disponibilidad del deportista (días de preparación física por semana y minutos por sesión) **genera la plantilla del microciclo**, no es un dato decorativo.

Patrón base de 7 días:

| Día | Tipo | Impacto | Fuerza | Long Force | Pieza | RPE obj. |
|---|---|---|---|---|---|---|
| 1 | Preparación Física | Rojo | dominante de la semana | HIIT | Heavy Lifts | 7 |
| 2 | Preparación Física | Verde | Low Force | LISS | Fundamentos | 3 |
| 3 | Preparación Física | Amarillo | Low Force | MIIT | Repeated HIT | 5 |
| 4 | Preparación Física | Rojo | dominante de la semana | HIIT+ (SIT → RLS) | Heavy Lifts | 7 |
| 5 | Preparación Física | Verde | Low Force | LICT | Jump & Throw | 4 |
| 6 | Deporte-Entrenamiento | Deporte | — | — | — | 7 (90 min) |
| 7 | Descanso | Descanso | — | — | — | — |

Si el deportista entrena menos de 5 días de preparación física, los sobrantes pasan a `Descanso` siguiendo este **orden de prioridad de conservación**: `[1, 4, 3, 5, 2]` (los dos rojos primero, luego el amarillo, luego los verdes).

Los minutos por defecto de cada día de preparación física salen de la disponibilidad del deportista.

En semanas de fase **Competitiva**, el día 6 pasa a `Deporte-Competición` (RPE objetivo 8, 80 min) y los días rojos suben su RPE objetivo a 8.

---

## 8. Perfil del deportista

Campos que influyen en la planificación (no son ficha decorativa):

| Campo | Efecto |
|---|---|
| Disponibilidad (días/semana, minutos/sesión) | Genera la plantilla del microciclo (sección 7) |
| Testeo de las 4 capacidades (Velocidad, Fuerza, Resistencia, **Fundamentos**) con semáforo verde/amarillo/rojo | Calcula el **foco recomendado**: si alguna está en rojo, el foco va ahí **independientemente del deporte**, porque primero se atiende a que el atleta sea completo. Genera aviso. |
| Experiencia en entrenamiento de fuerza | Semáforo: rojo < 1 año, amarillo 1-2 años, verde > 2 años. Con rojo y más de 2 días de alto impacto en la semana, generar aviso sugiriendo limitar a 2 y reforzar Fundamentos |
| Historial lesional estructurado (zona, tipo, fecha, estado, restricción) | Las lesiones en estado `Activa` generan aviso permanente en el panel |

Resto de campos: nombre, deporte, nivel o categoría, posición o rol, fecha de nacimiento, altura, registro de peso con fecha, objetivo principal y fecha diana, notas.

**Fundamentos** es la cuarta capacidad y engloba estructura (arquetipo y postura), respiración (cualitativa y cuantitativa), movimiento tridimensional (locomoción, flexión, extensión, rotación global) y sistema propioceptivo-visual-vestibular.

---

## 9. Modelo de datos sugerido (Supabase)

```sql
-- Ajustes de carga, por entrenador
create table ajustes_carga (
  coach_id          uuid primary key references auth.users,
  coef_pf_verde     numeric not null default 0.90,
  coef_pf_amarillo  numeric not null default 1.00,
  coef_pf_rojo      numeric not null default 1.15,
  coef_deporte      numeric not null default 1.30,
  coef_competicion  numeric not null default 1.50,
  fuente_avisos     text    not null default 'cruda'   -- 'cruda' | 'ponderada'
);

-- Un día del plan
create table dias_plan (
  id            uuid primary key default gen_random_uuid(),
  atleta_id     uuid not null references atletas(id) on delete cascade,
  fecha         date not null,
  tipo          text not null,            -- ver sección 1
  impacto       text not null,
  fuerza        text,                     -- null = sin trabajo de fuerza
  long_force    text,                     -- null = sin trabajo long force
  submetodo     text,                     -- solo HIIT / HIIT+
  pieza         text,                     -- null = sin pieza
  rpe_objetivo  smallint check (rpe_objetivo between 0 and 10),
  rpe_sesion    smallint check (rpe_sesion between 0 and 10),
  minutos       smallint check (minutos between 0 and 300),
  notas         text,
  unique (atleta_id, fecha)
);

-- Respuesta diaria del cuestionario
create table wellness (
  id            uuid primary key default gen_random_uuid(),
  atleta_id     uuid not null references atletas(id) on delete cascade,
  fecha         date not null,
  sueno         smallint check (sueno   between 1 and 5),
  recup         smallint check (recup   between 1 and 5),
  energia       smallint check (energia between 1 and 5),
  calma         smallint check (calma   between 1 and 5),
  dolor         smallint check (dolor   between 1 and 5),
  prep          smallint check (prep    between 1 and 5),
  decision      text default 'Sin decidir',
  creado_en     timestamptz default now(),
  unique (atleta_id, fecha)
);
```

**No guardes en base de datos la carga, la monotonía, el strain, el ACWR ni el nivel de readiness.** Son todos derivados: calcúlalos en una capa de dominio pura, a partir de los días y las respuestas. Así, cuando el entrenador cambie un coeficiente, todo el histórico se recalcula solo y queda coherente.

---

## 10. Constantes listas para copiar

```ts
export const TIPOS = ['Preparación Física','Deporte-Entrenamiento','Deporte-Competición','Descanso'] as const;

export const IMPACTO_COLOR = {
  Verde: '#3f9142', Amarillo: '#d9a521', Rojo: '#cf2e2e',
  Deporte: '#c76a8b', 'Competición': '#9c4f7d', Descanso: '#5f92aa',
} as const;

export const PEAJE = {
  Verde: 1, Amarillo: 2, Rojo: 3, Deporte: 3, 'Competición': 3.5, Descanso: 0,
} as const;

export const COEF_DEFECTO = {
  pfVerde: 0.90, pfAmarillo: 1.00, pfRojo: 1.15, deporte: 1.30, compet: 1.50,
};

export const FUERZAS = [
  'Low Force','Low+High','High Force','High+Fast','Fast Force','Fast+High (contraste)','Sin trabajo de fuerza',
] as const;

export const SISTEMA_ENERGETICO = {
  'Low Force': 'Oxidativo',
  'Low+High': 'Oxidativo–Glucolítico (transición)',
  'High Force': 'Glucolítico',
  'High+Fast': 'Glucolítico',
  'Fast Force': 'ATP–PC',
  'Fast+High (contraste)': 'ATP–PC',
} as const;

export const LONG_FORCE = ['LISS','LICT','MICT','MIIT','HIIT','HIIT+','Sin trabajo Long Force'] as const;

export const SUBMETODOS = {
  HIIT: [
    { k: 'LI · Long Intervals',  desc: 'Series de más de 60 s a alta intensidad, con recuperación',  min: 30 },
    { k: 'SI · Short Intervals', desc: 'Series de menos de 60 s a alta intensidad, con recuperación', min: 25 },
  ],
  'HIIT+': [
    { k: 'SIT → RLS', desc: 'Repeated Long Sprint · sprints de 15" a 30" o más', min: 25 },
    { k: 'RST → RSS', desc: 'Repeated Short Sprint · sprints de 3" a 10"',       min: 20 },
    { k: 'HICT',      desc: 'High Intensity Continuous Training · p. ej. bici con resistencia extremadamente alta, 10-20 min', min: 15 },
  ],
} as const;

export const PIEZAS = ['Fundamentos','Repeated HIT','Heavy Lifts','Jump & Throw','Sin pieza'] as const;

export const WELLNESS = [
  { k: 'sueno',   q: '¿Cómo has dormido hoy?',                           lo: 'muy mal',          hi: 'perfecto' },
  { k: 'recup',   q: '¿Cómo de recuperado te sientes?',                  lo: 'muy fatigado',     hi: 'totalmente recuperado' },
  { k: 'energia', q: '¿Cómo está tu nivel de energía?',                  lo: 'sin energía',      hi: 'lleno de energía' },
  { k: 'calma',   q: '¿Cómo de tranquilo te sientes?',                   lo: 'muy estresado',    hi: 'muy tranquilo' },
  { k: 'dolor',   q: '¿Estás libre de molestias o dolor?',               lo: 'dolor importante', hi: 'ninguna molestia' },
  { k: 'prep',    q: '¿Cómo de preparado te sientes para entrenar hoy?', lo: 'nada preparado',   hi: 'totalmente preparado' },
] as const;

export const READINESS_COLOR = { Alto: '#3f9142', Moderado: '#d9a521', Bajo: '#cf2e2e' } as const;

export const MATRIZ = {
  Alto:     { Verde: 'Realizar', Amarillo: 'Realizar', Rojo: 'Realizar' },
  Moderado: { Verde: 'Realizar', Amarillo: 'Ajustar',  Rojo: 'Reducir impacto' },
  Bajo:     { Verde: 'Realizar', Amarillo: 'Reducir',  Rojo: 'Cambiar sesión' },
} as const;

export const DECISIONES = [
  'Sin decidir','Mantener sesión','Reducir volumen','Reducir intensidad','Cambiar impacto','Sesión suspendida',
] as const;

export const UMBRALES = {
  monotonia: 2.0,
  deltaSemanal: 0.25,
  acwrMin: 0.8,
  acwrMax: 1.5,
  ventanaMediaWellness: 14,
  minDiasWellness: 5,
};
```

---

## 11. Casos de prueba

Estos son los casos que validaron la implementación anterior. Úsalos como tests.

**Carga**

| Entrada | Esperado |
|---|---|
| PF Amarillo, RPE 8, 60 min | cruda 480 · ponderada 480 (×1,00) · peaje 2 |
| PF Verde, RPE 3, 60 min | cruda 180 · ponderada 162 (×0,90) · peaje 1 |
| PF Rojo, RPE 8, 60 min | cruda 480 · ponderada 552 (×1,15) · peaje 3 |
| Deporte-Entrenamiento, RPE 7, 90 min | cruda 630 · ponderada 819 (×1,30) · peaje 3 |
| Deporte-Competición, RPE 9, 80 min | cruda 720 · ponderada 1080 (×1,50) · peaje 3,5 |
| Descanso | cruda 0 · ponderada 0 · peaje 0 |
| Día con "sin fuerza", "sin Long Force" y "sin pieza", RPE 6, 70 min | cruda 420 — las opciones "sin" no alteran la carga |

**Readiness**

| Entrada | Esperado |
|---|---|
| 5,5,5,5,5,5 | total 30 · Alto · sin banderas |
| 4,4,4,4,3,3 | total 22 · Moderado |
| 3,2,3,2,3,2 | total 15 · Bajo |
| 5,5,5,5,**2**,5 | total 27 · **Moderado** · bandera "molestias 2/5" · topado = true |
| 5,5,**1**,5,5,5 | total 26 · **Moderado** · bandera "energía 1/5" · topado = true |
| Solo dos respuestas | sin puntuación (null), no se grafica |

**Matriz**

| Entrada | Esperado |
|---|---|
| Alto + Rojo | Realizar |
| Moderado + Amarillo | Ajustar |
| Moderado + Rojo | Reducir impacto |
| Moderado + Competición | Reducir impacto |
| Bajo + Amarillo | Reducir |
| Bajo + Rojo | Cambiar sesión |
| Bajo + Verde | Realizar |
| Cualquiera + Descanso | sin recomendación |

**Media individual**

| Entrada | Esperado |
|---|---|
| 6 días previos con media 24,5 y hoy 16 | −8,5 pts · marcado como por debajo de su normalidad |
| 4 días previos respondidos | "sin referencia todavía" |

---

## 12. Lo que NO se hace (decisiones tomadas)

- **No se desdoblan MICT ni MIIT** en submétodos. Solo HIIT y HIIT+.
- **No se aplica el ajuste automáticamente.** El readiness recomienda; el entrenador decide.
- **No se usa RPE diferenciado** (respiratorio y muscular por separado). Se valoró y se descartó para no duplicar el dato que tiene que enviar el deportista.
- **No se alinean los rangos de RPE del semáforo** (Verde 0-4, Amarillo 5-6, Rojo 7-10) con los de los apuntes Long Force (LISS/LICT 3-5, MICT/MIIT 6-7, HIIT 8-9, HIIT+ 9-10). Es una incoherencia consciente, decidida por el entrenador.
- **No se mezcla el peaje con la carga.** Son dos ejes separados a propósito.
- **No se oculta nunca la UA cruda.** Siempre visible junto a la ponderada.

---

## Fuentes de las decisiones

- Foster (sRPE, monotonía, strain) — método base, sin ponderación.
- Edwards (1993) TRIMP por zonas 1-5 — precedente de ponderar por intensidad, sin fundamento fisiológico demostrado.
- Stagno et al. (2007), *J Sports Sci* 25:629-634 — ponderación derivada de lactato (1,25 / 1,71 / 2,54 / 3,61 / 5,16), forma exponencial.
- Revisión de validez del sRPE — correlación alta en aeróbico (r = 0,52-0,97), baja en intermitente (r = 0,14-0,32) y menor en fuerza.
- Vanrenterghem et al. (2017), *Sports Medicine* — separar vía fisiológica y biomecánica; base del eje de peaje.
- Impellizzeri, Marcora y Coutts (2019) — carga interna frente a externa.
- Apuntes Long Force (Human Ability) — métodos, criterios neuromusculares, sistemas energéticos y entrenamientos asociados.
