# Datasets CSV — Referencia del Google Sheet de Datasets

El sheet de Datasets contiene la lista de categorías de datos que se evalúan en cada lugar (ej: "Presupuesto", "Gasto público", "Legislación"). Se configura en el **config sheet** del sitio con la clave `datasets`.

Se carga desde el panel de admin (`/admin/`) con el botón "Load Datasets". Automáticamente después de cargar datasets, se cargan también los QuestionSets asociados.

---

## Formato del Google Sheet

El sheet debe tener formato **tabular**:
- **Fila 1**: Headers (nombres de columna)
- **Fila 2+**: Un dataset por fila

Los headers se normalizan a **lowercase** automáticamente.

---

## Columnas

### Columnas obligatorias

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | string | **Obligatoria.** Identificador único del dataset. Se convierte a lowercase. Se usa en URLs (ej: `/dataset/budget`). |
| `name` o `title` | string | **Obligatoria (una de las dos).** Nombre del dataset. Se prefiere `name` si ambas existen. |
| `description` | string (markdown) | **Obligatoria.** Descripción del dataset. Se procesa como Markdown. |

### Columnas reconocidas por el código

| Columna | Tipo | Requerida | Descripción |
|---------|------|-----------|-------------|
| `id` | string | Sí | Identificador único. Se convierte a lowercase automáticamente. |
| `name` | string | Sí* | Nombre del dataset. Tiene prioridad sobre `title`. |
| `title` | string | Sí* | Nombre alternativo del dataset. Se usa si `name` no existe. |
| `description` | string (markdown) | Sí | Descripción del dataset. Se renderiza como Markdown (HTML). |
| `category` | string | No | Categoría del dataset (ej: "Social", "Económico"). Se usa para agrupar en la UI. |
| `icon` | string | No | Clase CSS del ícono (ej: `fa-money`, `fa-balance-scale`). Se muestra en la UI. |
| `order` | integer | No | Orden de aparición relativo a otros datasets. Default: `100`. Menor = primero. |
| `reviewers` | string | No | Emails de revisores específicos de este dataset, separados por coma o espacio. |
| `disableforyears` | string | No | Años para los cuales este dataset está deshabilitado, separados por coma o espacio. |
| `updateevery` | string | No | Frecuencia de actualización esperada (ej: "yearly", "monthly"). Se usa en el texto de las preguntas via template `{{ datasetContext.updateEvery }}`. |
| `questionseturl` | string (URL) | No | URL del Google Sheet del QuestionSet para este dataset. Si no se define, usa `Site.settings.question_set_url` o `fallback_questionset` de settings.json. |
| `characteristics:0` | string | No | Primera característica del dataset. |
| `characteristics:1` | string | No | Segunda característica del dataset. |
| `characteristics:N` | string | No | N-ésima característica (sin límite). |

### Columnas de traducción

Cualquier columna con el formato `{campo}@{locale}` se almacena como traducción:

| Columna | Ejemplo | Descripción |
|---------|---------|-------------|
| `name@{locale}` | `name@en` | Nombre del dataset en el idioma indicado. |
| `description@{locale}` | `description@en` | Descripción traducida (se procesa como Markdown). |
| `category@{locale}` | `category@en` | Categoría traducida. |
| `characteristics:0@{locale}` | `characteristics:0@en` | Característica traducida. |

---

## Ejemplo de Google Sheet

| id | name | description | category | icon | order | reviewers | updateevery | questionseturl | characteristics:0 | characteristics:1 |
|----|------|-------------|----------|------|-------|-----------|-------------|----------------|-------------------|--------------------|
| budget | Presupuesto | Datos del presupuesto nacional... | Económico | fa-money | 1 | reviewer@org.com | yearly | https://docs.google.com/spreadsheets/d/ABC/edit | Ley de presupuesto | Ejecución presupuestaria |
| spending | Gasto público | Detalle del gasto por partida... | Económico | fa-credit-card | 2 | | yearly | | Transacciones | Proveedores |
| legislation | Legislación | Textos de leyes y proyectos... | Gobierno | fa-gavel | 10 | admin@org.com | monthly | https://docs.google.com/spreadsheets/d/DEF/edit | | |

---

## Cómo se procesa

1. Se descarga el CSV de la URL configurada en `Site.settings.datasets`
2. Headers (fila 1) se convierten a lowercase
3. Cada fila se sanitiza con XSS y se aplica `trim()`
4. Se aplica `datasetMapper()`:
   - `id` → se convierte a lowercase
   - `name` → se toma `name` o `title` (prioridad a `name`)
   - `description` → se procesa como Markdown con `marked()`
   - `order` → se parsea como entero, default `100`
   - `reviewers` → se splitea por `/[\s,]+/` en un array
   - `disableforyears` → se splitea por `/[\s,]+/` en un array
   - `characteristics:N` → se recolectan todos los valores no vacíos en un array
   - `qsurl` → se resuelve la URL del QuestionSet (ver prioridades abajo)
5. Se aplica `_translationMapper()`:
   - Columnas con `@` se extraen a un objeto `translations`
   - Columnas `characteristics:N@locale` se agrupan como array dentro de la traducción
6. Se almacena en la tabla `Dataset` con clave compuesta (`id` + `site`)
7. **Automáticamente se cargan los QuestionSets** asociados a los datasets

---

## Resolución de QuestionSet URL

La URL del QuestionSet se determina con esta prioridad (primera que exista):

1. Columna `questionseturl` del CSV (específica por dataset)
2. `Site.settings.question_set_url` (del config sheet del sitio)
3. `config.fallback_questionset` (de settings.json)
4. Si ninguna existe → warning en consola, el dataset no tendrá preguntas

Múltiples datasets pueden compartir el mismo QuestionSet URL. El sistema agrupa datasets por URL y crea un solo QuestionSet para el grupo.

---

## Columnas de características

Las columnas que matchean el patrón `characteristics:N` (donde N es un número) se recolectan en un array:

```
Columnas CSV:   characteristics:0    characteristics:1    characteristics:2
Valores:        "Open source"        "Bulk download"      "API access"

Resultado en DB: ["Open source", "Bulk download", "API access"]
```

- Solo se incluyen valores no vacíos
- El número N determina el orden
- No hay límite de columnas characteristics
- Solo se procesan si el sitio tiene el flag `characteristics` habilitado en el Registry

---

## Modelo de base de datos

| Campo | Tipo SQL | Nullable | Descripción |
|-------|----------|----------|-------------|
| `id` | STRING | No (PK) | Identificador del dataset |
| `site` | STRING | No (PK) | Sitio al que pertenece |
| `name` | STRING | No | Nombre del dataset |
| `description` | TEXT | No | Descripción (HTML renderizado desde Markdown) |
| `category` | STRING | Sí | Categoría para agrupación |
| `icon` | STRING | Sí | Clase CSS del ícono |
| `order` | INTEGER | No | Orden de aparición (default 100) |
| `reviewers` | ARRAY(STRING) | Sí | Revisores del dataset |
| `disableforyears` | ARRAY(STRING) | Sí | Años deshabilitados |
| `characteristics` | ARRAY(STRING) | Sí | Características del dataset |
| `updateevery` | STRING | Sí | Frecuencia de actualización |
| `qsurl` | STRING | Sí | URL del QuestionSet |
| `questionsetid` | STRING | Sí (FK) | ID del QuestionSet asociado (se asigna automáticamente) |
| `translations` | JSONB | Sí | Traducciones por idioma |

Clave primaria compuesta: `(id, site)`

---

## Uso en la UI

- **Rankings**: Los datasets son las columnas en la tabla principal
- **Detalle de dataset**: Cada dataset tiene su página (`/dataset/{id}`)
- **Submissions**: Los usuarios seleccionan un dataset al enviar datos
- **Formulario de envío**: Las preguntas vienen del QuestionSet asociado
- **Íconos**: Se muestran con `<i class="fa {icon}">` en tablas y detalle
- **Categorías**: Se pueden usar para filtrar/agrupar datasets

---

## Notas

- El `id` siempre se convierte a lowercase: `Budget` → `budget`
- `description` se almacena como HTML (procesado con Markdown)
- Si `name` y `title` existen ambas, se usa `name`
- `questionseturl` puede ser diferente por dataset, permitiendo preguntas distintas
- La columna `updateevery` se interpola en el texto de preguntas como `{{ datasetContext.updateEvery }}`
- La carga es destructiva: se borran todos los Datasets y QuestionSets del sitio y se re-crean
- Columnas extra no reconocidas se guardan en el registro pero son ignoradas por el código
