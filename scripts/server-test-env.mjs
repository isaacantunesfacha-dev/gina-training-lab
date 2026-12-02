/**
 * Environment for a `server.ts` process started by a test: the caller's
 * environment without the AI key or any Salesforce/HubSpot credentials, so a
 * developer's shell never leaks real CRM access into a test server.
 */
export function serverTestEnv(overrides = {}) {
  const env = { ...process.env };
  delete env.GEMINI_API_KEY;
  for (const key of Object.keys(env)) {
    if (/^(SALESFORCE|HUBSPOT)_/i.test(key)) delete env[key];
  }
  return { ...env, ...overrides };
}
