import { test as base, expect } from '@playwright/test';

declare global {
  interface Window {
    __cspViolations?: string[];
  }
}

// Every test also fails on a console error, an uncaught page error or a CSP violation, so a page
// that renders but breaks the policy (a blocked script, a tile host outside img-src) is caught.
export const test = base.extend<{ problems: string[]; allowedProblems: RegExp[] }>({
  // Problems a test expects (e.g. the console line for a deliberate 404); everything else still fails.
  allowedProblems: [[], { option: true }],
  problems: [
    async ({ page, allowedProblems }, use) => {
      const problems: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') problems.push(`console: ${msg.text()} (${msg.location().url})`);
      });
      page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
      await page.addInitScript(() => {
        window.__cspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          window.__cspViolations?.push(
            `${event.violatedDirective} blocked ${event.blockedURI} (${event.sourceFile}:${event.lineNumber})`
          );
        });
      });
      await use(problems);
      const violations = await page.evaluate(() => window.__cspViolations ?? []).catch(() => []);
      const unexpected = [...problems, ...violations.map((v) => `csp: ${v}`)].filter(
        (problem) => !allowedProblems.some((allowed) => allowed.test(problem))
      );
      expect(unexpected).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
