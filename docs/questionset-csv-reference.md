# QuestionSet — Referencia del Google Sheet de Preguntas

El QuestionSet define las preguntas que los usuarios responden al evaluar un dataset en un lugar. Usa un **Google Spreadsheet con dos pestañas**: una de configuración (key/value) y otra con la lista de preguntas.

La URL del QuestionSet se define en:
- La columna `questionseturl` del CSV de Datasets (por dataset)
- La clave `question_set_url` en el config sheet del sitio (para todos los datasets)
- La clave `fallback_questionset` en settings.json (global)

Se carga automáticamente al cargar Datasets desde el admin.

---

## Arquitectura: dos pestañas

Un Google Spreadsheet de QuestionSet tiene **dos pestañas (sheets)**:

### Pestaña 1: Configuración (gid=0)

Formato **key/value** (dos columnas: `key` y `value`):

| key | value |
|-----|-------|
| `question_set_schema` | `{"properties":{ ... }}` |
| `questions` | `https://docs.google.com/spreadsheets/d/SHEET_ID/edit#gid=1` |
| `open_questions` | `exists,online_free` |

### Pestaña 2: Preguntas (gid=1)

Formato **tabular** (una pregunta por fila). La URL de esta pestaña se define en la clave `questions` de la pestaña 1.

---

## Pestaña 1: Claves de configuración

| Clave                 | Tipo         | Requerida | Descripción                                                                                                                                                                 |
| --------------------- | ------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `question_set_schema` | JSON string  | Sí        | Schema JSON que define la estructura del formulario: visibilidad, dependencias entre preguntas, y configuración de la UI. Se almacena como JSONB en `QuestionSet.qsSchema`. |
| `questions`           | URL (string) | Sí        | URL del Google Sheet con la lista de preguntas (pestaña 2). Formato: URL de Google Sheets con `#gid=` apuntando a la pestaña correcta.                                      |
| `open_questions`      | string       | No        | IDs de preguntas que determinan si una entrada es "Open", separados por coma o espacio. Las preguntas marcadas con este flag participan en el cálculo de apertura.          |

---

## Pestaña 2: Columnas de preguntas

### Columnas obligatorias

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | string | Identificador único de la pregunta. Se convierte a lowercase. Se usa como clave en las respuestas. |
| `question` | string | Texto completo de la pregunta. Soporta templates Nunjucks: `{{ datasetContext.updateEvery }}`. |
| `description` | string (markdown) | Descripción/ayuda de la pregunta. Se renderiza como Markdown (HTML). |
| `type` | string | Tipo de input del formulario (ver tabla de tipos abajo). |
| `placeholder` | string | Texto placeholder mostrado en el input vacío. |
| `icon` | string | Clase CSS del ícono (ej: `fa-check`, `fa-globe`). Se muestra en tablas de resumen. |

### Columnas opcionales

| Columna | Tipo | Requerida | Descripción |
|---------|------|-----------|-------------|
| `questionshort` | string | No | Versión corta de la pregunta. Se muestra en tablas de resumen y tooltips. |
| `order` | integer | No | Orden de aparición en el formulario. Default: `100`. Menor = primero. |
| `score` | integer | No | Peso del puntaje (se sobreescribe por `config.score.weight` si existe). Default: `0`. |
| `dependants` | string | No | IDs de preguntas que dependen de esta, separados por coma o espacio. Cuando esta pregunta se responde, las dependientes se muestran/ocultan. |
| `config` | JSON string | No | Configuración avanzada de la pregunta (opciones, scoring, validación). Ver sección Config. |

### Columnas de traducción

| Columna | Ejemplo | Descripción |
|---------|---------|-------------|
| `question@{locale}` | `question@en` | Texto de la pregunta traducido. |
| `questionshort@{locale}` | `questionshort@en` | Versión corta traducida. |
| `description@{locale}` | `description@en` | Descripción traducida. |
| `placeholder@{locale}` | `placeholder@en` | Placeholder traducido. |

---

## Ejemplo: Pestaña 2 (Questions)

| id | question | questionshort | description | type | placeholder | icon | order | score | dependants | config |
|----|----------|---------------|-------------|------|-------------|------|-------|-------|------------|--------|
| exists | ¿Existen estos datos? | Existe | Indica si los datos existen en algún formato... | likert | | fa-check | 1 | 0 | digital,public | `{"valuesDesc":["No","Sí"],"score":{"weight":5,"passValue":"Yes"}}` |
| digital | ¿Están en formato digital? | Digital | Los datos están disponibles en formato electrónico... | likert | | fa-laptop | 2 | 0 | online | `{"valuesDesc":["No","Sí"],"score":{"weight":5,"passValue":"Yes"}}` |
| online | ¿Están disponibles en línea? | En línea | Los datos se pueden descargar de Internet... | likert | | fa-globe | 3 | 0 | online_free,url | `{"valuesDesc":["No","Sí"],"score":{"weight":5,"passValue":"Yes"}}` |
| online_free | ¿Son de acceso gratuito? | Gratuito | No requieren pago para acceder... | likert | | fa-dollar | 4 | 0 | | `{"valuesDesc":["No","Sí"],"score":{"weight":15,"passValue":"Yes"}}` |
| url | URL de los datos | URL | Proporcione el enlace directo a los datos... | text | http://... | fa-link | 10 | 0 | | `{}` |
| format | ¿En qué formato están? | Formato | Seleccione los formatos disponibles... | checkbox | | fa-file | 5 | 0 | | `{"options":["CSV","XLS","JSON","PDF","HTML"],"score":{"weight":10,"passAnyOption":true}}` |

---

## Campo `config` — Configuración avanzada

El campo `config` es un JSON string que controla el comportamiento de scoring y las opciones de la pregunta.

### Estructura del config

```json
{
  "valuesDesc": ["No", "Sí"],
  "options": ["CSV", "XLS", "JSON", "PDF"],
  "score": {
    "weight": 5,
    "passValue": "Yes",
    "passAnyOption": true
  }
}
```

### Claves reconocidas en config

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `valuesDesc` | array de strings | Etiquetas descriptivas para los valores (usado en tipos `likert`). |
| `options` | array de strings | Opciones disponibles para tipos `checkbox` o `select`. |
| `score.weight` | integer | Peso del puntaje de esta pregunta. Sobreescribe la columna `score`. |
| `score.passValue` | string o array | Valor(es) que se consideran "aprobados" (la pregunta suma puntos). |
| `score.passAnyOption` | boolean | Si `true`, cualquier opción seleccionada (de `options`) se considera aprobada. |

### Lógica de scoring

La función `question.pass(answer)` evalúa si una respuesta "pasa":

1. **Si `config.score.passValue` existe**: la respuesta debe ser igual a `passValue` (o estar incluida si `passValue` es array)
2. **Si `config.score.passAnyOption` es true y `config.options` existe**: cualquier opción seleccionada que esté en `options` pasa
3. **Si ninguno está definido**: la pregunta nunca pasa (score siempre 0)

---

## Tipos de pregunta (`type`)

| Tipo | Descripción | Uso con config |
|------|-------------|----------------|
| `likert` | Escala tipo sí/no o múltiples niveles | `valuesDesc` define las etiquetas, `passValue` define qué valor suma puntos |
| `text` | Campo de texto libre | `placeholder` se muestra como guía |
| `textarea` | Área de texto multilínea | Para respuestas largas (URLs, comentarios) |
| `checkbox` | Selección múltiple | `options` define las opciones disponibles |
| `select` | Selección única (dropdown) | `options` define las opciones disponibles |
| `source` | Campo especial para URLs de fuente | Usado para referenciar la fuente del dato |

---

## Campo `question_set_schema` — Schema del formulario

El `question_set_schema` es un **array JSON** que define la visibilidad, habilitación y dependencias entre preguntas en el formulario de envío. Se almacena en `QuestionSet.qsSchema`.

El schema controla:
- El **orden** de las preguntas en el formulario (`position`)
- La **visibilidad** inicial de cada pregunta (`defaultProperties.visible`)
- Si la pregunta está **habilitada** para responder (`defaultProperties.enabled`)
- Si la pregunta es **obligatoria** (`defaultProperties.required`)
- **Dependencias condicionales**: mostrar/ocultar preguntas según la respuesta a otra (`ifProvider`)

### Estructura del schema

El schema es un **array de objetos**, uno por cada pregunta:

```json
[
  {
    "id": "question_id",
    "position": 1,
    "defaultProperties": {
      "visible": true,
      "enabled": true,
      "required": true
    },
    "ifProvider": []
  }
]
```

### Campos de cada entrada

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `id` | string | Sí | ID de la pregunta. **Debe coincidir** con el `id` de la pestaña de Questions. |
| `position` | integer | Sí | Posición/orden en el formulario. Se usa para el label numérico (ej: "B1.", "B2."). Las preguntas se ordenan por este valor. Soporta decimales para sub-preguntas (ej: `1.1`). |
| `defaultProperties` | object | Sí | Estado inicial de la pregunta antes de evaluar dependencias. |
| `defaultProperties.visible` | boolean | Sí | Si la pregunta se muestra inicialmente. `false` = oculta hasta que una dependencia la active. |
| `defaultProperties.enabled` | boolean | Sí | Si el input está habilitado. `false` = deshabilitado (grayed out). |
| `defaultProperties.required` | boolean | Sí | Si la pregunta es obligatoria para enviar el formulario. |
| `ifProvider` | array | Sí | Array de dependencias. Vacío `[]` = pregunta raíz (siempre en su estado default). |

### Estructura de `ifProvider` (dependencias)

Cada entrada en `ifProvider` define una condición bajo la cual se modifican las propiedades de la pregunta:

```json
{
  "providerId": "otra_pregunta_id",
  "value": "Yes",
  "properties": {
    "visible": true,
    "enabled": true,
    "required": false
  }
}
```

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `providerId` | string | Sí | ID de la pregunta "padre" de la que se depende. |
| `value` | string | No* | Valor que debe tener el padre para activar esta condición. |
| `isNotEmpty` | boolean | No* | Si `true`, la condición se cumple cuando el padre tiene cualquier valor no vacío. |
| `properties` | object | Sí | Propiedades que se aplican cuando la condición se cumple. Sobreescriben `defaultProperties`. |
| `properties.visible` | boolean | Sí | Hacer visible la pregunta. |
| `properties.enabled` | boolean | Sí | Habilitar el input. |
| `properties.required` | boolean | Sí | Hacer obligatoria. |

*Se debe usar `value` O `isNotEmpty`, no ambos.

### Lógica de evaluación de dependencias

El sistema evalúa las dependencias así (código en `QuestionForm.jsx`):

1. Empieza con `defaultProperties` de la pregunta
2. Para cada entrada en `ifProvider`:
   - Busca el estado actual del `providerId`
   - Verifica que el provider esté **visible** y **habilitado** (recursivo)
   - Si la condición se cumple (`value` coincide o `isNotEmpty` es true):
     - Aplica `properties` sobre las defaultProperties (merge)
3. El resultado final determina si la pregunta se muestra, habilita y valida

**Importante**: Las dependencias son **transitivas**. Si A depende de B y B depende de C, cuando C se oculta, B se oculta, y por lo tanto A también se oculta (aunque su condición directa con B se cumpla).

### Múltiples dependencias (OR lógico)

Una pregunta puede tener múltiples entradas en `ifProvider`. Si **cualquiera** de las condiciones se cumple, las propiedades se aplican:

```json
{
  "id": "location",
  "position": 12,
  "defaultProperties": {"visible": false, "enabled": false, "required": false},
  "ifProvider": [
    {
      "providerId": "online_free",
      "value": "Yes",
      "properties": {"visible": true, "enabled": true, "required": true}
    },
    {
      "providerId": "online_otherwise",
      "value": "Yes",
      "properties": {"visible": true, "enabled": true, "required": true}
    }
  ]
}
```

En este ejemplo, `location` se muestra si `online_free` = "Yes" **O** `online_otherwise` = "Yes".

### Ejemplo completo real (simplificado)

```json
[
  {
    "id": "collector_gov",
    "position": 1,
    "defaultProperties": {"visible": true, "enabled": true, "required": true},
    "ifProvider": []
  },
  {
    "id": "online_free",
    "position": 2,
    "defaultProperties": {"visible": false, "enabled": false, "required": false},
    "ifProvider": [
      {
        "providerId": "collector_gov",
        "value": "Yes",
        "properties": {"visible": true, "enabled": true, "required": true}
      }
    ]
  },
  {
    "id": "format",
    "position": 3,
    "defaultProperties": {"visible": false, "enabled": false, "required": false},
    "ifProvider": [
      {
        "providerId": "collector_gov",
        "value": "Yes",
        "properties": {"visible": true, "enabled": true, "required": false}
      }
    ]
  },
  {
    "id": "licence_url",
    "position": 4,
    "defaultProperties": {"visible": false, "enabled": false, "required": false},
    "ifProvider": [
      {
        "providerId": "open_licence",
        "value": "Yes",
        "properties": {"visible": true, "enabled": true, "required": false}
      }
    ]
  }
]
```

### Patrones comunes

**Pregunta raíz** (siempre visible, obligatoria):
```json
{
  "id": "exists",
  "position": 1,
  "defaultProperties": {"visible": true, "enabled": true, "required": true},
  "ifProvider": []
}
```

**Pregunta condicional simple** (se muestra si otra = "Yes"):
```json
{
  "id": "digital",
  "position": 2,
  "defaultProperties": {"visible": false, "enabled": false, "required": false},
  "ifProvider": [
    {"providerId": "exists", "value": "Yes", "properties": {"visible": true, "enabled": true, "required": true}}
  ]
}
```

**Pregunta condicional inversa** (se muestra si otra = "No"):
```json
{
  "id": "alternative_source",
  "position": 5,
  "defaultProperties": {"visible": false, "enabled": false, "required": false},
  "ifProvider": [
    {"providerId": "online_free", "value": "No", "properties": {"visible": true, "enabled": true, "required": false}}
  ]
}
```

**Pregunta opcional** (visible pero no obligatoria):
```json
{
  "id": "comments",
  "position": 10,
  "defaultProperties": {"visible": true, "enabled": true, "required": false},
  "ifProvider": []
}
```

---

## Wizard para generar el schema

Se incluye un script interactivo para generar el `question_set_schema`:

```bash
# Crear schema desde cero (interactivo)
node scripts/questionset-wizard.js

# Cargar schema existente de la DB y editarlo
node scripts/questionset-wizard.js --from-db argentina

# Cargar desde un archivo JSON y editarlo
node scripts/questionset-wizard.js --from-json schema.json
```

El wizard ofrece tres modos:
1. **Paso a paso**: define cada pregunta, sus propiedades y dependencias interactivamente
2. **Lista de IDs**: ingresás los IDs de tus preguntas y solo definís las dependencias
3. **Desde la DB**: carga el schema actual del sitio para editarlo

Al finalizar genera el JSON listo para pegar en la celda `value` de la fila `question_set_schema` del Google Sheet.

---

## Campo `open_questions`

Define qué preguntas determinan si una entrada es "Open" (datos abiertos):

```
open_questions = "exists,online_free,format"
```

- Se splitea por coma/espacio
- Las preguntas con estos IDs reciben `openquestion: true` en la DB
- Usado en cálculos y visualizaciones de "apertura" de datos

---

## Cómo se procesa

1. Se obtiene la URL del QuestionSet (por dataset, sitio o fallback)
2. Se descarga la pestaña 1 (config) como CSV key/value
3. Se parsea `question_set_schema` como JSON
4. Se parsean `open_questions` como array (split por coma/espacio)
5. Se genera un ID único para el QuestionSet: `SHA1(siteId + qsurl)`
6. Se crea el registro `QuestionSet` en la DB
7. Se descarga la pestaña 2 (questions) de la URL en `raw.questions`
8. Para cada fila de pregunta:
   - `id` → lowercase
   - `description` → procesado con Markdown
   - `dependants` → split por coma/espacio en array
   - `config` → `JSON.parse()` del string
   - `score` → se toma de `config.score.weight` (prioridad) o de la columna `score`
   - `openquestion` → `true` si el `id` está en `open_questions`
   - Se aplica `_translationMapper()` para traducciones
9. Se asocian los datasets al QuestionSet creado

---

## Modelo de base de datos: QuestionSet

| Campo | Tipo SQL | Nullable | Descripción |
|-------|----------|----------|-------------|
| `id` | STRING | No (PK) | Hash SHA1 de `siteId + qsurl` |
| `site` | STRING | No (PK) | Sitio al que pertenece |
| `qsSchema` | JSONB | No | Schema JSON del formulario |

Clave primaria compuesta: `(id, site)`

---

## Modelo de base de datos: Question

| Campo | Tipo SQL | Nullable | Descripción |
|-------|----------|----------|-------------|
| `id` | STRING | No (PK) | Identificador de la pregunta |
| `site` | STRING | No (PK) | Sitio al que pertenece |
| `questionsetid` | STRING | No (FK) | ID del QuestionSet padre |
| `question` | STRING | No | Texto de la pregunta (soporta Nunjucks templates) |
| `questionshort` | TEXT | Sí | Versión corta de la pregunta |
| `description` | TEXT | No | Descripción (HTML renderizado desde Markdown) |
| `type` | STRING | No | Tipo de input |
| `placeholder` | STRING | No | Texto placeholder |
| `config` | JSONB | Sí | Configuración avanzada |
| `score` | INTEGER | No | Peso del puntaje (de `config.score.weight`) |
| `order` | INTEGER | No | Orden de aparición (default 100) |
| `icon` | STRING | No | Clase CSS del ícono |
| `dependants` | ARRAY(TEXT) | Sí | IDs de preguntas dependientes |
| `openquestion` | BOOLEAN | No | Si determina "apertura" (default false) |
| `translations` | JSONB | Sí | Traducciones por idioma |

Clave primaria compuesta: `(id, site)`

---

## Relaciones

```
QuestionSet (1) ──── hasMany ────→ Question (N)
QuestionSet (1) ──── hasMany ────→ Dataset (N)
```

- Un QuestionSet tiene muchas Questions
- Un QuestionSet puede ser compartido por múltiples Datasets (si tienen la misma `questionseturl`)
- Si se borra un QuestionSet, las Questions se borran en cascada
- Si se borra un QuestionSet, los Datasets quedan con `questionsetid: NULL`

---

## Notas

- Múltiples datasets pueden compartir el mismo QuestionSet (se agrupa por URL)
- El ID del QuestionSet es un hash SHA1, no es legible por humanos
- La carga es destructiva: se borran todos los QuestionSets y Questions del sitio y se re-crean
- El campo `question` soporta templates Nunjucks con contexto `{ datasetContext: { updateEvery: dataset.updateevery } }`
- El `score` final de una pregunta viene de `config.score.weight`, NO de la columna `score` directamente
- Si `config` está vacío, la pregunta no contribuye al score (weight = 0)
- Las preguntas sin `config.score.passValue` ni `config.score.passAnyOption` nunca "pasan" (siempre score 0)
