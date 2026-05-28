# registryUrl — Referencia del Google Sheet de Registry

El `registryUrl` es la URL de un Google Sheet que contiene la lista de todos los sitios (censuses) registrados en la instancia. Se configura en `settings.json` o con la variable de entorno `REGISTRY_URL`.

Cuando se ejecuta "Load Registry" desde el panel de sistema (`http://system.census.test:5555/control`), el sistema descarga este sheet como CSV y crea/actualiza un registro en la tabla `Registry` por cada fila.

---

## Formato del Google Sheet

El sheet debe tener formato **tabular** (no key/value):
- **Fila 1**: Headers (nombres de columna)
- **Fila 2+**: Un sitio por fila

Los headers se normalizan a lowercase automáticamente.

---

## Columnas

### Columna obligatoria

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `censusid` | string | **Obligatoria.** Identificador único del sitio. Se usa como subdominio (ej: `argentina` → `argentina.census.test`). Se almacena como `id` en la tabla Registry. |

### Columnas reconocidas por el código

Todas las columnas excepto `censusid` se almacenan dentro del campo JSONB `settings` del registro. Las siguientes son leídas activamente por el código:

| Columna | Tipo | Requerida | Descripción |
|---------|------|-----------|-------------|
| `configurl` | URL (string) | Sí | URL del Google Sheet de configuración del sitio. Formato key/value con dos columnas (`key`, `value`). Es la fuente de datos del `Site`. Sin esto, el sitio no se puede cargar. |
| `adminemail` | string | Sí | Emails de los administradores del sitio, separados por coma o espacio. Estos usuarios pueden acceder a `/admin/` y realizar acciones administrativas (reload config, places, datasets, etc). |
| `flags` | string | No | Features opcionales habilitadas para el sitio, separadas por coma. Valores reconocidos: `characteristics`, `comments`. |

### Columnas opcionales (se guardan en settings)

Cualquier otra columna que agregues al sheet se almacena en `settings` y queda disponible como `registry.settings.<columna>`. Ejemplos comunes:

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `description` | string | Descripción del sitio (informativa). |
| `url` | string | URL pública del sitio. |
| `country` | string | País del censo. |
| `status` | string | Estado del sitio (active, inactive, etc). |

---

## Ejemplo de Google Sheet

| censusid | configurl | adminemail | flags |
|----------|-----------|------------|-------|
| argentina | https://docs.google.com/spreadsheets/d/ABC123/edit#gid=0 | admin@example.com, otro@example.com | characteristics,comments |
| colombia | https://docs.google.com/spreadsheets/d/DEF456/edit#gid=0 | admin@colombia.org | |
| mexico | https://docs.google.com/spreadsheets/d/GHI789/edit#gid=0 | user@mexico.org | comments |

---

## Formato de URL del Sheet

El sistema acepta URLs de Google Sheets en estos formatos:

**Formato nuevo (recomendado):**
```
https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit#gid={TAB_INDEX}
```

**Formato antiguo (legacy):**
```
https://docs.google.com/spreadsheet/ccc?key={SHEET_ID}#gid={TAB_INDEX}
```

El `#gid=` es opcional. Si no se incluye, se usa la primera pestaña (gid=0).

Internamente se convierte a:
```
https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={TAB_INDEX}
```

**Importante:** El sheet debe ser accesible públicamente (cualquiera con el link puede ver) o ser publicado. Si es privado, la descarga fallará.

---

## Cómo se procesa

1. Se descarga el CSV de la URL
2. Primera fila = headers (se convierten a lowercase)
3. Cada fila siguiente se convierte en un objeto con las keys del header
4. Los valores se sanitizan con XSS (excepto `custom_css`)
5. Se hace `trim()` en todos los valores
6. Para cada fila:
   - `reg.censusid` → se usa como `id` del registro
   - Todo lo demás → se almacena como JSON en `settings`
   - Si `adminemail` existe, se splitea por coma/espacio en un array

---

## Flujo de carga

```
registryUrl (Google Sheet)
    ↓ loadRegistry()
Registry (tabla DB: id + settings JSONB)
    ↓ para cada registry con configurl
    ↓ loadConfig(siteId)
Site (tabla DB: id + settings JSONB + indexSettings JSONB)
    ↓ loadData() con settings.places
Place (tabla DB: filas de lugares)
    ↓ loadTranslatedData() con settings.datasets
Dataset (tabla DB: filas de datasets)
    ↓ loadQuestionSets() con dataset.qsurl
QuestionSet + Question (tablas DB)
```

---

## Relación con el Config Sheet

Cada registro en el Registry apunta a un **config sheet** via `configurl`. Ese config sheet tiene formato **key/value** (dos columnas: `key` y `value`) y define la configuración completa del sitio.

Ver `docs/settings-reference.md` → sección "Site Settings" para la lista completa de claves del config sheet.

---

## Flags disponibles

| Flag | Efecto |
|------|--------|
| `characteristics` | Habilita la visualización de características adicionales en las entradas. |
| `comments` | Habilita la sección de comentarios en las entradas. |

---

## Configuración en settings.json

```json
{
  "registryUrl": "https://docs.google.com/spreadsheets/d/SHEET_ID/edit#gid=0"
}
```

O por variable de entorno:
```bash
REGISTRY_URL="https://docs.google.com/spreadsheets/d/SHEET_ID/edit#gid=0"
```

Si `registryUrl` está vacío o no definido, el botón "Load Registry" en el panel de sistema fallará. En ese caso, los registros deben crearse manualmente en la base de datos:

```javascript
const models = require('./census/models');
await models.Registry.upsert({
  id: 'argentina',
  settings: {
    configurl: 'https://docs.google.com/spreadsheets/d/SHEET_ID/edit#gid=0',
    adminemail: 'admin@example.com'
  }
});
```

---

## Notas

- El `censusid` determina el subdominio: `argentina` → `http://argentina.census.test:5555/`
- Los emails en `adminemail` se comparan con los emails del usuario logueado para determinar acceso admin
- El sheet debe tener al menos las columnas `censusid` y `configurl` para ser funcional
- Columnas extra no rompen nada — simplemente se guardan en `settings`
- La carga es idempotente: usa `upsert`, por lo que re-cargar actualiza los registros existentes
