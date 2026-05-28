---
name: feedback-test-approach
description: Use --bail flag when running tests to avoid waiting for cascade timeouts
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

When running mocha tests, always use `--bail` to stop at the first failure instead of waiting for all subsequent tests to timeout (which can take 10+ minutes).

**Why:** User explicitly called out that waiting for all timeouts is wasteful. One failure in a beforeEach/setupFixtures poisons all subsequent tests in that describe block, causing every single one to timeout at 20-30s each.

**How to apply:** Always include `--bail` when debugging test failures. Only run without `--bail` for a final confirmation pass after all issues are fixed.
