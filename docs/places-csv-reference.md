# Places CSV — Referencia del Google Sheet de Lugares

El sheet de Places contiene la lista de lugares (ciudades, provincias, países, etc.) que se evalúan en un sitio del censo. Se configura en el **config sheet** del sitio con la clave `places`.

Se carga desde el panel de admin (`/admin/`) con el botón "Load Places".

---

## Formato del Google Sheet

El sheet debe tener formato **tabular**:
- **Fila 1**: Headers (nombres de columna)
- **Fila 2+**: Un lugar por fila

Los headers se normalizan a **lowercase** automáticamente.

---

## Columnas

### Columna obligatoria

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | string | **Obligatoria.** Identificador único del lugar. Se convierte a lowercase. Se usa en URLs (ej: `/place/buenos_aires`). |

### Columnas reconocidas por el código

| Columna | Tipo | Requerida | Descripción |
|---------|------|-----------|-------------|
| `id` | string | Sí | Identificador único. Se convierte a lowercase automáticamente. |
| `name` | string | Sí | Nombre del lugar. Se muestra en tablas, rankings y URLs. |
| `slug` | string | No | Slug alternativo del nombre (para URLs amigables). |
| `region` | string | No | Región geográfica del lugar (ej: "Patagonia", "Noroeste"). |
| `continent` | string | No | Continente del lugar. |
| `reviewers` | string | No | Emails de revisores específicos de este lugar, separados por coma o espacio. Estos usuarios pueden revisar submissions de este lugar específico. |
| `disableforyears` | string | No | Años para los cuales este lugar está deshabilitado, separados por coma o espacio (ej: `2015,2016`). El lugar no aparecerá en la UI para esos años. |

### Columnas de traducción

Cualquier columna con el formato `{campo}@{locale}` se almacena como traducción:

| Columna | Ejemplo | Descripción |
|---------|---------|-------------|
| `name@{locale}` | `name@en` | Nombre del lugar en el idioma indicado. |
| `slug@{locale}` | `slug@en` | Slug del lugar en el idioma indicado. |
| `region@{locale}` | `region@en` | Región traducida. |

---

## Ejemplo de Google Sheet

| id | name | slug | region | reviewers | disableforyears | name@en |
|----|------|------|--------|-----------|-----------------|---------|
| buenos_aires | Buenos Aires | buenos-aires | Pampa | reviewer@org.com | | Buenos Aires |
| cordoba | Córdoba | cordoba | Centro | admin@org.com, otro@org.com | 2015 | Córdoba |
| mendoza | Mendoza | mendoza | Cuyo | | 2014,2015 | Mendoza |
| nacional | Nacional | nacional | | | | National |

---

## Cómo se procesa

1. Se descarga el CSV de la URL configurada en `Site.settings.places`
2. Headers (fila 1) se convierten a lowercase
3. Cada fila se sanitiza con XSS y se aplica `trim()`
4. Se aplica `placeMapper()`:
   - `id` → se convierte a lowercase
   - `reviewers` → se splitea por `/[\s,]+/` en un array
   - `disableforyears` → se splitea por `/[\s,]+/` en un array
   - Otros campos se copian directamente
5. Se aplica `_translationMapper()`:
   - Columnas con `@` se extraen a un objeto `translations`
   - Ej: `name@en` → `translations.en.name`
6. Se almacena en la tabla `Place` con clave compuesta (`id` + `site`)

---

## Procesamiento de campos array

Los campos `reviewers` y `disableforyears` se splitean usando el separador `/[\s,]+/` (cualquier combinación de espacios y comas):

```
CSV:       "admin@org.com, reviewer@org.com"
Resultado: ["admin@org.com", "reviewer@org.com"]

CSV:       "2014,2015,2016"
Resultado: ["2014", "2015", "2016"]

CSV:       "" (vacío)
Resultado: []
```

---

## Sistema de traducciones

Las columnas que contienen `@` en el nombre se procesan como traducciones:

```
Columnas CSV: name, name@en, name@fr, region, region@en
Fila:         "Argentina", "Argentina", "Argentine", "Sudamérica", "South America"

Se almacena como:
{
  id: "argentina",
  name: "Argentina",
  region: "Sudamérica",
  translations: {
    "en": { "name": "Argentina", "region": "South America" },
    "fr": { "name": "Argentine" }
  }
}
```

---

## Modelo de base de datos

| Campo | Tipo SQL | Nullable | Descripción |
|-------|----------|----------|-------------|
| `id` | STRING | No (PK) | Identificador del lugar |
| `site` | STRING | No (PK) | Sitio al que pertenece |
| `name` | STRING | No | Nombre del lugar |
| `slug` | STRING | Sí | Slug del nombre |
| `region` | STRING | Sí | Región geográfica |
| `continent` | STRING | Sí | Continente |
| `disableforyears` | ARRAY(STRING) | Sí | Años deshabilitados |
| `reviewers` | ARRAY(STRING) | Sí | Revisores del lugar |
| `translations` | JSONB | Sí | Traducciones por idioma |

Clave primaria compuesta: `(id, site)`

---

## Uso en la UI

- **Rankings**: Los lugares se listan en la tabla principal de rankings (`/`)
- **Detalle de lugar**: Cada lugar tiene su página (`/place/{id}`)
- **Submissions**: Los usuarios seleccionan un lugar al enviar datos
- **Revisores por lugar**: Si un lugar tiene `reviewers`, solo esos usuarios pueden revisar sus submissions
- **Años deshabilitados**: El lugar no aparece en la UI para los años listados en `disableforyears`

---

## Notas

- El `id` siempre se convierte a lowercase: `Buenos_Aires` → `buenos_aires`
- Si `reviewers` está vacío, los revisores del sitio (`Site.settings.reviewers`) aplican
- El campo `slug` es opcional; si no se define, se usa `id` en las URLs
- Columnas extra no reconocidas se ignoran (no se guardan)
- La carga es destructiva: se borran todos los Places del sitio y se re-crean desde el CSV
