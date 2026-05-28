# settings.json — Referencia de Configuración

Este archivo configura la instancia local del Open Data Survey. Ubicación: `/settings.json` en la raíz del proyecto.

Los valores pueden sobreescribirse con variables de entorno (indicadas entre paréntesis).

---

## Estructura Principal

```json
{
  "sysAdmin": "",
  "registryUrl": "",
  "test": {},
  "database": {},
  "google": {},
  "facebook": {},
  "fallback_questionset": "",
  "auth_subdomain": "id",
  "system_subdomain": "system",
  "sentry_dsn": "",
  "discussion_forum": ""
}
```

---

## Claves de Nivel Superior

| Clave | Tipo | Env Var | Default | Descripción |
|-------|------|---------|---------|-------------|
| `sysAdmin` | string (emails separados por coma) | — | `""` | Emails de administradores del sistema. Tienen acceso a todas las instancias y al panel `/control` del subdominio system. |
| `registryUrl` | string | `REGISTRY_URL` | `""` | URL de un Google Sheet con el registro de sitios. Si se define, se carga como fuente del Registry. |
| `base_domain` | string | `BASE_DOMAIN` | `"dev.census.org:5000"` | Dominio base para el ruteo de subdominios. Incluir puerto si no es 80/443. Ejemplo: `census.test:5555` |
| `connection_scheme` | string | `CONNECTION_SCHEME` | `"http"` | Esquema de conexión (`http` o `https`). Usado para construir URLs de redirección. |
| `auth_subdomain` | string | `AUTH_SUBDOMAIN` | `"id"` | Subdominio donde corren las rutas de autenticación (login, logout, OAuth callbacks). |
| `system_subdomain` | string | `SYSTEM_SUBDOMAIN` | `"system"` | Subdominio donde corre el panel de control global del sistema. |
| `urlTmpl` | string | — | `"SCHEME://SUB.DOMAIN/PATH"` | Template para construir URLs. Usa placeholders: `SCHEME`, `SUB`, `DOMAIN`, `PATH`. |
| `fallback_questionset` | string | `FALLBACK_QUESTIONSET` | `""` | URL de un questionset por defecto si un dataset no tiene uno asignado. |
| `sentry_dsn` | string | `SENTRY_DSN` | `""` | DSN de Sentry para reporte de errores. Vacío = deshabilitado. |
| `discussion_forum` | string | `DISCUSSION_FORUM` | `""` | URL del foro de discusión. Se muestra en la UI si está definido. |
| `approve_first_submission` | string | — | `"FALSE"` | Si es `"TRUE"`, la primera submission se aprueba automáticamente sin revisión. |
| `locales` | array de strings | — | `["es"]` | Idiomas disponibles por defecto. Se puede sobreescribir por sitio en el config sheet. |
| `disqus_shortname` | string | `DISQUS_SHORTNAME` | `"opendatacensus"` | Shortname de Disqus para comentarios. |
| `submission_discourse_hostname` | string | `SUBMISSION_DISCOURSE_HOSTNAME` | `"discuss.okfn.org"` | Hostname de Discourse para links de discusión de submissions. |
| `debug` | boolean | `DEBUG` | `false` | Habilita logging de debug. |
| `env` | string | `NODE_ENV` | `"development"` | Entorno: `development`, `production`, `test`. |
| `title_short` | string | — | `"Indices"` | Título corto de la aplicación. |

---

## Sección `test`

Configuración para el modo de pruebas. Cuando `test.testing` es `true`, el sistema auto-logea al usuario definido en `test.user` sin necesidad de OAuth.

```json
{
  "test": {
    "testing": true,
    "user": {
      "userid": "nicoit",
      "firstName": "Nico",
      "emails": ["nicoit@nicoit.com.ar"]
    }
  }
}
```

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `test.testing` | boolean | `true` = modo test activado. Auto-logea al usuario. |
| `test.user.userid` | string | ID del usuario de prueba. |
| `test.user.firstName` | string | Nombre mostrado en la UI ("Registrado como X"). |
| `test.user.emails` | array de strings | Emails del usuario. Deben coincidir con `adminemail` o `reviewers` del sitio para tener permisos. |

---

## Sección `database`

Configuración de PostgreSQL.

```json
{
  "database": {
    "username": "opendatacensus",
    "password": "testpass",
    "database": "opendatacensus",
    "host": "localhost",
    "port": 5433,
    "dialect": "postgres",
    "logging": false,
    "define": {
      "charset": "utf-8",
      "collate": "utf8_general_ci",
      "timestamps": true
    }
  }
}
```

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `database.username` | `DB_USER` | `"opendatacensus"` | Usuario de la base de datos. |
| `database.password` | `DB_PASS` | `""` | Contraseña de la base de datos. |
| `database.database` | `DB_NAME` | `"opendatacensus"` | Nombre de la base de datos. |
| `database.host` | `DB_HOST` | `"localhost"` | Host del servidor PostgreSQL. |
| `database.port` | `DB_PORT` | `5432` | Puerto del servidor PostgreSQL. |
| `database.dialect` | `DB_DIALECT` | `"postgres"` | Dialecto de Sequelize. Solo se soporta `postgres`. |
| `database.logging` | — | `false` | `true` para loguear queries SQL a consola. |
| `database.define.timestamps` | — | `true` | Agrega `createdAt`/`updatedAt` automáticamente. |

---

## Sección `google`

OAuth2 de Google para login.

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `google.app_id` | `GOOGLE_APP_ID` | `"unknown"` | Client ID de Google OAuth2. |
| `google.app_secret` | `GOOGLE_APP_SECRET` | `"unknown"` | Client Secret de Google OAuth2. |

---

## Sección `facebook`

OAuth de Facebook para login.

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `facebook.app_id` | `FACEBOOK_APP_ID` | `"unknown"` | App ID de Facebook. |
| `facebook.app_secret` | `FACEBOOK_APP_SECRET` | `"unknown"` | App Secret de Facebook. |

---

## Sección `mandrill` (SMTP)

Configuración de email (usado por scripts de notificación).

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `mandrill.smtp_host` | `SMTP_HOST` | `"smtp.mandrillapp.com"` | Servidor SMTP. |
| `mandrill.smtp_port` | `SMTP_PORT` | `587` | Puerto SMTP. |
| `mandrill.smtp_username` | `SMTP_USERNAME` | `""` | Usuario SMTP. |
| `mandrill.smtp_password` | `SMTP_PASSWORD` | `""` | Contraseña SMTP. |

---

## Sección `disqus`

API de Disqus para scripts de comentarios.

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `disqus.api_key` | `DISQUS_API_KEY` | `""` | API Key de Disqus. |
| `disqus.api_secret` | `DISQUS_API_SECRET` | `""` | API Secret de Disqus. |

---

## Sección `appconfig`

Configuración de la aplicación web.

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `appconfig.port` | `PORT` | `5000` | Puerto en el que escucha la aplicación. |
| `appconfig.auth_on` | `AUTH_ON` | `false` | Habilita autenticación HTTP básica (layer adicional sobre OAuth). |
| `appconfig.auth_user` | `AUTH_USER` | — | Usuario para HTTP basic auth. |
| `appconfig.auth_passhash` | `AUTH_PASSHASH` | — | Hash de contraseña para HTTP basic auth. |
| `appconfig.review_passhash` | `REVIEW_PASSHASH` | (hash hardcoded) | Hash de contraseña para acceso a revisión. |

---

## Claves de Email

| Clave | Env Var | Default | Descripción |
|-------|---------|---------|-------------|
| `email_from` | `EMAIL_FROM` | `"noreply@census.okfn.org"` | Dirección de remitente para emails. |
| `email_new_comment_subject` | `EMAIL_NEW_COMMENT_SUBJECT` | `"[Open Data Census] Comment Notification"` | Subject de notificaciones de nuevos comentarios. |

---

## Páginas de Contenido (defaults)

Estas claves definen contenido HTML por defecto para páginas. Se sobreescriben por el config sheet de cada sitio.

| Clave | Descripción |
|-------|-------------|
| `about_page` | Contenido de la página "Acerca de". |
| `contribute_page` | Contenido de la página "Contribuir". |
| `tutorial_page` | Contenido de la página "Tutorial". |
| `faq_page` | Contenido de la página "FAQ". |
| `submit_page` | Instrucciones del formulario de envío (se lee de `census/content/submit.md`). |
| `review_page` | Instrucciones de la página de revisión (se lee de `census/content/review.md`). |
| `missing_place_html` | HTML para sección "lugar faltante" en FAQ. |
| `banner_text` | Texto de banner (definir en config sheet para activar). |
| `share_submission_template` | Template de compartir submission (definir en config sheet). |
| `share_page_template` | Template de compartir página (definir en config sheet). |
| `post_submission_info` | Información post-envío (definir en config sheet). |

---

## Registry Settings (tabla `Registry`)

Cada fila en el Registry tiene un campo `settings` JSON:

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `configurl` | string (URL) | URL del Google Sheet con la configuración del sitio (formato key/value). |
| `adminemail` | string (emails separados por coma) | Emails de administradores del sitio. Tienen acceso a `/admin/`. |
| `flags` | string (separado por coma) | Features habilitadas: `characteristics`, `comments`. |

---

## Site Settings (tabla `Site`, cargadas desde el config sheet)

Estas se cargan del Google Sheet apuntado por `configurl`. El sheet tiene formato de dos columnas: `key` y `value`.

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `title` | string | Título completo del sitio. |
| `title_short` | string | Título corto. |
| `survey_year` | string/number | Año del censo activo. |
| `places` | string (URL) | URL del Google Sheet/CSV con la lista de lugares. |
| `datasets` | string (URL) | URL del Google Sheet/CSV con la lista de datasets. |
| `question_set_url` | string (URL) | URL del questionset por defecto del sitio. |
| `reviewers` | string (emails separados por coma) | Emails de revisores. Se parsea como array. |
| `locales` | string (separado por coma) | Idiomas disponibles para este sitio (ej: `es,en`). |
| `navbar_logo` | string (markdown/HTML) | Logo custom para el header. Se procesa con marked. |
| `custom_css` | string (CSS) | CSS adicional inyectado en el `<style>` del `<head>`. |
| `custom_footer` | string (HTML) | HTML adicional para el footer. |
| `google_analytics_key` | string | Tracking ID de Google Analytics. |
| `support_url` | string (URL) | URL de soporte. |
| `about_page` | string (markdown) | Contenido de la página "Acerca de". Se procesa con marked. |
| `faq_page` | string (markdown) | Contenido de la página FAQ. Soporta `{{questions}}`, `{{datasets}}`, `{{missing_place}}`. |
| `contribute_page` | string (markdown) | Contenido de "Contribuir". Se procesa con marked. |
| `tutorial_page` | string (markdown) | Contenido de "Tutorial". Se procesa con marked. |
| `methodology_page` | string (markdown) | Contenido de "Metodología". Se procesa con marked. |
| `overview_page` | string (markdown) | Contenido custom para la página principal. Se procesa con marked. |
| `submit_page` | string (markdown) | Instrucciones de la página de envío. Se procesa con marked. |
| `banner_text` | string (HTML) | Texto de banner mostrado en todas las páginas. Se procesa con marked. |
| `approve_first_submission` | string (`"TRUE"`/`"FALSE"`) | Auto-aprobar primera submission. |
| `missing_place_html` | string (HTML) | HTML para indicar lugar faltante en FAQ. |
| `share_submission_template` | string | Template para botones de compartir submission. |
| `share_page_template` | string | Template para botones de compartir página. |
| `post_submission_info` | string | Info mostrada después de un envío exitoso. |
| `index_config` | string (URL) | URL del Google Sheet con configuración del Index Generator. |

---

## Variables de Entorno

Resumen de todas las env vars reconocidas:

| Variable | Mapea a | Descripción |
|----------|---------|-------------|
| `PORT` | `appconfig.port` | Puerto de la app |
| `BASE_DOMAIN` | `base_domain` | Dominio base con puerto |
| `NODE_ENV` | `env` | Entorno de ejecución |
| `CONNECTION_SCHEME` | `connection_scheme` | `http` o `https` |
| `AUTH_SUBDOMAIN` | `auth_subdomain` | Subdominio de auth |
| `SYSTEM_SUBDOMAIN` | `system_subdomain` | Subdominio de sistema |
| `REGISTRY_URL` | `registryUrl` | URL del registry sheet |
| `FALLBACK_QUESTIONSET` | `fallback_questionset` | URL questionset default |
| `SENTRY_DSN` | `sentry_dsn` | DSN de Sentry |
| `DISCUSSION_FORUM` | `discussion_forum` | URL del foro |
| `DB_USER` | `database.username` | Usuario DB |
| `DB_PASS` | `database.password` | Pass DB |
| `DB_NAME` | `database.database` | Nombre DB |
| `DB_HOST` | `database.host` | Host DB |
| `DB_PORT` | `database.port` | Puerto DB |
| `DB_DIALECT` | `database.dialect` | Dialecto DB |
| `GOOGLE_APP_ID` | `google.app_id` | Google OAuth ID |
| `GOOGLE_APP_SECRET` | `google.app_secret` | Google OAuth secret |
| `FACEBOOK_APP_ID` | `facebook.app_id` | Facebook App ID |
| `FACEBOOK_APP_SECRET` | `facebook.app_secret` | Facebook App secret |
| `SMTP_HOST` | `mandrill.smtp_host` | Host SMTP |
| `SMTP_PORT` | `mandrill.smtp_port` | Puerto SMTP |
| `SMTP_USERNAME` | `mandrill.smtp_username` | Usuario SMTP |
| `SMTP_PASSWORD` | `mandrill.smtp_password` | Pass SMTP |
| `EMAIL_FROM` | `email_from` | Remitente email |
| `EMAIL_NEW_COMMENT_SUBJECT` | `email_new_comment_subject` | Subject notificación |
| `DISQUS_SHORTNAME` | `disqus_shortname` | Disqus shortname |
| `DISQUS_API_KEY` | `disqus.api_key` | Disqus API key |
| `DISQUS_API_SECRET` | `disqus.api_secret` | Disqus API secret |
| `SUBMISSION_DISCOURSE_HOSTNAME` | `submission_discourse_hostname` | Discourse host |
| `AUTH_ON` | `appconfig.auth_on` | HTTP basic auth |
| `AUTH_USER` | `appconfig.auth_user` | Usuario basic auth |
| `AUTH_PASSHASH` | `appconfig.auth_passhash` | Hash pass basic auth |
| `REVIEW_PASSHASH` | `appconfig.review_passhash` | Hash pass revisión |
| `DEBUG` | `debug` | Modo debug |
| `WEB_CONCURRENCY` | (server.js) | Workers del cluster (usar `1` en dev) |

---

## Ejemplo Mínimo (desarrollo local)

```json
{
  "sysAdmin": "tu@email.com",
  "registryUrl": "",
  "test": {
    "testing": true,
    "user": {
      "userid": "dev",
      "firstName": "Dev",
      "emails": ["tu@email.com"]
    }
  },
  "database": {
    "username": "opendatacensus",
    "password": "testpass",
    "database": "opendatacensus",
    "host": "localhost",
    "port": 5433,
    "dialect": "postgres",
    "logging": false
  },
  "google": {
    "app_id": "test",
    "app_secret": "test"
  },
  "facebook": {
    "app_id": "test",
    "app_secret": "test"
  }
}
```

Iniciar con:
```bash
WEB_CONCURRENCY=1 PORT=5555 BASE_DOMAIN=census.test:5555 node server.js
```
