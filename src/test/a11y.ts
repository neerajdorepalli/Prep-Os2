import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs automated axe-core accessibility audits against a rendered DOM container
 * and fails the test with readable rule details if any violations are found.
 */
export async function expectNoA11yViolations(container: HTMLElement): Promise<void> {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not compute visual canvas styles needed for color-contrast calculation
      'color-contrast': { enabled: false },
    },
  });

  const formattedViolations = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    description: v.description,
    nodes: v.nodes.map((n) => n.html),
  }));

  expect(formattedViolations).toEqual([]);
}
