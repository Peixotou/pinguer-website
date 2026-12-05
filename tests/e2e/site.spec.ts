import { expect, test } from '@playwright/test';

test('all requested routes render real content', async ({ page }) => {
  const routes = ['/', '/docs/', '/docs/getting-started/', '/docs/language/', '/docs/standard-library/', '/docs/decisions/', '/docs/cli/', '/docs/compiler/', '/docs/diagnostics/', '/docs/diagnostic-codes/', '/explorer/', '/playground/', '/specification/', '/specification/adr-0039-code-generation/', '/roadmap/', '/changelog/', '/contributing/', '/404'];
  for (const route of routes) {
    const response = await page.goto(route);
    if (route !== '/404') expect(response?.ok(), route).toBeTruthy();
    await expect(page.locator('main')).not.toBeEmpty();
  }
});

test('status pages state what the synchronized compiler does', async ({ page }) => {
  await page.goto('/docs/getting-started/');
  await expect(page.locator('main')).toContainText('clang 16 or newer, or Apple clang 15 or newer');
  await expect(page.locator('main')).toContainText('no official release');
  await expect(page.locator('main')).toContainText('Linux x86-64');
  await page.goto('/roadmap/');
  const part = (name: string) => page.locator('.roadmap-parts li', { hasText: name });
  await expect(part('Phase 04A').locator('.status-pill')).toHaveText('Complete');
  await expect(part('Phase 04B').locator('.status-pill')).toHaveText('Complete');
  await expect(page.locator('.roadmap-list > li', { hasText: 'Phase 05' }).locator('.status-pill').first()).toHaveText('Not marked complete');
  await expect(page.locator('.page-header')).toContainText('has not been released');
  // An item that the roadmap wraps over several lines is shown whole.
  await expect(page.locator('.roadmap-list > li', { hasText: 'Phase 01.5' }).locator('p').first()).toContainText('a diagnostic limit and streamed CLI output.');
  await page.goto('/docs/diagnostic-codes/#p6005');
  await expect(page.locator('#p6005')).toBeInViewport();
  await expect(page.locator('#p6005')).toContainText('failed to compile or link the program');
});

test('navigation, search, and theme work with the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pinguer', exact: true })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  const search = page.getByRole('searchbox', { name: 'Search documentation' });
  await expect(search).toBeFocused();
  await search.fill('type system');
  await expect(page.getByRole('option').first()).toContainText('Type System');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/specification\/type-system\//);
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('playground uses real editor state, local persistence, terminal allowlist, and Ping', async ({ page }) => {
  await page.goto('/playground/');
  await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.view-lines')).toContainText('Hello, Pinguer!');
  const toolbar = page.getByRole('toolbar', { name: 'Playground tools' });
  for (const action of ['Check', 'Tokens', 'AST', 'PIR', 'LLVM IR', 'Build', 'Run']) {
    const button = toolbar.getByRole('button', { name: action, exact: true });
    await expect(button, action).toBeDisabled();
    await expect(button, action).toHaveAttribute('title', /no WebAssembly backend/);
  }
  await expect(page.getByRole('link', { name: 'Explorer' })).toHaveAttribute('href', '/explorer/');
  await page.locator('.monaco-editor').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('func main() {}');
  await expect(page.locator('.view-lines')).toContainText('func main()');
  await page.reload();
  await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.view-lines')).toContainText('func main()');
  const command = page.getByRole('textbox', { name: 'Terminal command' });
  await command.fill('run');
  await command.press('Enter');
  await expect(page.getByRole('log')).toContainText('unavailable');
  await command.fill('rm -rf /');
  await command.press('Enter');
  await expect(page.getByRole('log')).toContainText('Unknown command');
  const ping = page.getByRole('searchbox', { name: 'Ask Ping or search a keyword' });
  await ping.fill('let');
  await expect(page.locator('.wiki-content h2')).toHaveText('let');
  await expect(page.locator('.wiki-content')).toContainText('immutable local binding');
  await expect(page.locator('.wiki-content')).toContainText('Related topics');
  await ping.fill('runtime traps');
  await expect(page.locator('.wiki-content h2')).toHaveText('runtime traps');
  await expect(page.locator('.wiki-content')).toContainText('exits with status 101');
  await ping.fill('P6005');
  await expect(page.locator('.wiki-content h2')).toHaveText('P6005');
  await expect(page.locator('.wiki-content a', { hasText: 'Read the full source' })).toHaveAttribute('href', '/docs/diagnostic-codes/#p6005');
  await ping.fill('');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Contextual assistance').uncheck();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.monaco-editor').click();
  await page.keyboard.press('ControlOrMeta+Home');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect(page.locator('.wiki-content h2')).toHaveText('Ask Ping');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.locator('.view-lines')).toContainText('Hello, Pinguer!');
});

test('the editor suggests completions while typing and Tab accepts them', async ({ page }) => {
  await page.goto('/playground/');
  await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  await page.locator('.monaco-editor').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.type('import std.io\n\nfunc main() {\n');
  await page.keyboard.type('io.pri');
  const widget = page.locator('.suggest-widget');
  await expect(widget).toBeVisible();
  await expect(widget.locator('.monaco-list-row').first()).toContainText('println');
  await page.keyboard.press('Tab');
  await expect(widget).toBeHidden();
  await expect(page.locator('.view-lines')).toContainText('io.println()');
  // The cursor is left between the parentheses.
  await page.keyboard.type('"hi"');
  await expect(page.locator('.view-lines')).toContainText('io.println("hi")');
  // A snippet of a statement, accepted with Enter.
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.type('mai');
  await expect(widget.locator('.monaco-list-row').first()).toContainText('func main');
  await page.keyboard.press('Enter');
  await expect(page.locator('.view-lines')).toContainText('func main() {');
});

test('mobile playground switches panels and documentation stays reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/playground/');
  await expect(page.getByRole('tab', { name: 'Editor' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Terminal' }).click();
  await expect(page.getByRole('textbox', { name: 'Terminal command' })).toBeVisible();
  await page.getByRole('tab', { name: 'Docs' }).click();
  await expect(page.getByRole('searchbox', { name: 'Ask Ping or search a keyword' })).toBeVisible();
  const width = await page.locator('.wiki-panel').evaluate(element => element.getBoundingClientRect().width);
  expect(width).toBeGreaterThan(350);
});

test('compiler explorer shows each recorded stage of the official examples', async ({ page }) => {
  await page.goto('/explorer/');
  await expect(page.getByRole('heading', { name: 'Compiler Explorer', level: 1 })).toBeVisible();
  await expect(page.locator('.page-header .revision')).toContainText('Recorded Example Output');
  const hello = page.locator('#hello');
  await expect(hello.locator('#hello-source')).toContainText('io.println("Hello, Pinguer!")');
  const stages = hello.getByRole('tablist', { name: 'Stages of Hello, Pinguer!' });
  for (const [tab, panel, text] of [
    ['Tokens', '#hello-tokens', 'Keyword(Import)'],
    ['AST', '#hello-ast', 'Func #1'],
    ['PIR', '#hello-pir', 'print "Hello, Pinguer!"'],
    ['LLVM IR', '#hello-llvm', 'define i32 @main()'],
    ['Output', '#hello-run', 'Hello, Pinguer!']
  ] as const) {
    await stages.getByRole('tab', { name: tab, exact: true }).click();
    await expect(hello.locator(panel)).toBeVisible();
    await expect(hello.locator(panel)).toContainText(text);
    await expect(hello.locator(panel)).toContainText('Recorded Example Output');
    await expect(hello.locator('#hello-source')).toBeHidden();
  }
  await expect(hello.locator('#hello-run')).toContainText('pinguer run hello.pgr');
  await page.getByRole('tab', { name: 'A type error' }).click();
  await expect(hello).toBeHidden();
  const error = page.locator('#type-error');
  await error.getByRole('tab', { name: 'Diagnostics', exact: true }).click();
  await expect(error.locator('#type-error-check')).toContainText('error[P4001]: expected `bool`, found `i64`');
  await expect(error.locator('#type-error-check')).toContainText('exit status 1');
  const fibonacci = page.getByRole('tab', { name: 'Fibonacci' });
  await fibonacci.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Hello, Pinguer!' })).toHaveAttribute('aria-selected', 'true');
  await expect(hello).toBeVisible();
  const sourceTab = stages.getByRole('tab', { name: 'Source Code', exact: true });
  await sourceTab.click();
  await page.keyboard.press('End');
  await expect(stages.getByRole('tab', { name: 'Output', exact: true })).toBeFocused();
  await expect(hello.locator('#hello-run')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(sourceTab).toHaveAttribute('aria-selected', 'true');
  await expect(hello.locator('#hello-source')).toBeVisible();
  await expect(hello.locator('#hello-source')).toHaveAttribute('tabindex', '0');
});

test('a malformed fragment leaves the explorer working', async ({ page }) => {
  await page.goto('/explorer/#%');
  await page.getByRole('tab', { name: 'Fibonacci' }).click();
  await expect(page.locator('#fibonacci')).toBeVisible();
});

test('examples show their recorded output and open in the explorer', async ({ page }) => {
  await page.goto('/docs/examples/');
  const fibonacci = page.locator('section', { has: page.locator('#fibonacci') });
  await expect(fibonacci.locator('.recorded-output')).toContainText('pinguer run fibonacci.pgr');
  await expect(fibonacci.locator('.recorded-output')).toContainText('20: 6765');
  await expect(fibonacci.locator('.recorded-output')).toContainText('Recorded Example Output');
  await fibonacci.getByRole('link', { name: 'Every compiler stage in the Compiler Explorer' }).click();
  await expect(page).toHaveURL(/\/explorer\/#fibonacci$/);
  await expect(page.getByRole('tab', { name: 'Fibonacci' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#fibonacci')).toBeVisible();
});

test('share link restores code from a private URL fragment', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/playground/');
  await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  await page.locator('.monaco-editor').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('func main() { let x = 7 }');
  await page.getByRole('button', { name: 'Share' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain('/playground/#code=');
  await page.goto(link);
  await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.view-lines')).toContainText('let x = 7');
});
