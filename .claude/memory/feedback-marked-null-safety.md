---
name: feedback-marked-null-safety
description: "marked v4+ throws on null/undefined — always wrap imports with || '' fallback in opendatasurvey"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

When importing `marked` in the opendatasurvey codebase, always use a null-safe wrapper pattern:

```javascript
const {marked: markedParser} = require('marked');
const marked = function(str) {
  return markedParser(str || '');
};
```

**Why:** marked v4+ throws `Error: marked(): input parameter is undefined or null` instead of returning empty string like v0.3 did. Site config settings (tutorial_page, about_page, etc.) are often undefined when not configured in the Google Sheet.

**How to apply:** Every file that imports marked and passes user/config data to it needs this wrapper. Already applied in: `census/filters.js`, `census/controllers/pages.js`, `census/controllers/census.js`, `census/controllers/utils.js`, `census/loaders/index.js`. The only safe direct import is `census/config/index.js` which reads from `fs.readFileSync` (always returns string).

Related: [[project-opendatasurvey-modernization]]
