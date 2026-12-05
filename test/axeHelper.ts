// Runs axe on a rendered container. Colour contrast is checked in the browser e2e, not in jsdom.
export async function axeViolations(container: Element): Promise<string[]> {
  const axe = (await import('axe-core')).default;
  const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  if (results.passes.length < 3) throw new Error('axe did not run its rules');
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}
