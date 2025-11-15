# Copilot instructions for contributors and AI agents

This repo is an Express-based email/phone breach analyzer (server + frontend). These notes highlight project structure, common patterns, important files, and concrete examples an AI coding assistant can use to make safe, useful changes quickly.

- Architecture (big picture)
  - `server.js` boots an Express app and wires controllers in `api/controllers/` to service-layer modules in `api/services/`.
  - Controllers: `emailController.js`, `phoneController.js` — validate inputs, call services, format responses.
  - Services: `api/services/*` implement core logic (e.g. `breachService.js`, `googleSearchService.js`, `simpleSearchService.js`, `visualizationService.js`). Services expose helper APIs like `initializeServices()`, `getActiveSources()`.
  - Public frontend lives under `public/` and integrates via the API endpoints (e.g. POST `/api/check-email`, `/api/visualize`).

- Important runtime and environment details
  - Run locally: `npm install` then `npm run create-env` to create a `.env` template. Use `npm run dev` (nodemon) for development or `npm start` for production.
  - Key env vars: `HIBP_API_KEY`, `GOOGLE_CUSTOM_SEARCH_API_KEY`, `GOOGLE_CUSTOM_SEARCH_ENGINE_ID`, `FRONTEND_URL`, `PORT`.
  - If API keys are missing the services intentionally fall back to demo data or skip web searches — code checks for placeholders and logs that fallback behavior.

- Dataflow and conventions to preserve
  - Controllers mask and never log full PII. Examples:
    - Email logs: `email.substring(0,3)+'***@'+domain` in `emailController.js`.
    - Phone masking uses regex in `phoneController.js` and `visualizationService.maskIdentifier()`.
  - Breach object shape (common fields): Name, Title, Domain, BreachDate, AddedDate, PwnCount, Description, DataClasses, IsVerified, Source, RiskLevel. See `breachService.getFallbackBreachData()` and Google/Simple search processors.
  - Rate limiting: global `/api/` limiter + stricter `emailCheckLimiter` used on endpoints that call external providers. Keep new heavy endpoints protected by similar limiters.
  - Aggregation pattern: `breachService.checkAllSources()` uses `Promise.allSettled()` to call multiple sources and then `removeDuplicates()` by `Name-Domain`.

- How to add a new breach source (concrete steps)
  1. Add a new entry in `breachService.sources` with `active`, `baseUrl`, `requiresApiKey`, `rateLimit`.
  2. Implement a `checkXxx(email)` function in `api/services/` that follows existing error/timeout handling patterns (return `[]` on 404, throw `RateLimitError` for 429, throw `ExternalAPIError` for 5xx).
  3. Add the call to `checkAllSources()`’s Promise list and ensure the return items follow the breach object shape.

- Tests, lint, and quality
  - Tests run with `npm test` (Jest). Unit tests target files under `api/` (see `package.json` jest config).
  - Code style: ESLint with `standard` config and Prettier settings are in `package.json` (semi, singleQuote, tabWidth=2).

- Debugging and common troubleshooting
  - Missing HIBP key: service logs a warning and returns demo entries; look at `breachService.checkHaveIBeenPwned()`'s early return.
  - Google search skipped when keys are missing or placeholders are detected in `googleSearchService` (check `testApiConnection()` and `searchEmailBreaches()` guards).
  - Rate limit errors are surfaced with specific error.name values (`RateLimitError`) — controllers map these to 429 responses.

- Quick examples for AI edits
  - Masking: when editing logs, follow existing masking patterns in controllers and `visualizationService.maskIdentifier()`.
  - New route: create express route in `server.js`, call corresponding controller, and add route-specific limiter similar to `emailCheckLimiter`.

If anything above is unclear or you want more detail on a specific file (for example `piiDetectionService.js` or `riskCategorizationService.js`), tell me which area to expand and I will update this guidance.

---
Please review this draft and tell me any missing details or preferences (level of verbosity, additional examples, or other conventions you'd like enforced). 
