# Code0 development log

Tool: Code0 (CodeZero) VS Code extension. Chat provider: OpenRouter 
## 1. Security review of the Express app (backend/src/app.js)

**What I asked Code0**
"Review src/app.js as a security reviewer. Check the CORS, rate limit, body size
limit and error handler. What could leak information or be abused? Be specific."

**What Code0 did**
It read app.js, env.js, upload.middleware.js and document.routes.js, then handed
the review to its Security Reviewer agent. The helper appeared stuck, so Code0
gave a direct review with line references and the helper's report arrived
afterwards. 
**My Findings :**
- The error handler sends the message of any 4xx error to the client, so a
  controller that throws with an id, path or user data would leak it.
- The error handler logs the full err.message to the console.
- RateLimit-* headers show the throttle budget.
- No trust proxy setting, so every user behind a proxy would share one IP.
- /api/health counted against the rate limit; non-/api paths were not limited.
- Multer memory storage holds up to 5 x 10 MB per request, which is a DoS risk
  with concurrent uploads.
- The %PDF- signature check can be spoofed.
- CORS origin comes from an env variable and must be set correctly in production.

