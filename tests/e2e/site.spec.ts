import { expect, test } from '@playwright/test';

test('all requested routes render real content', async ({ page }) => {
  const routes = ['/', '/docs/', '/docs/getting-started/', '/docs/language/', '/docs/standard-library/', '/docs/compiler/', '/docs/diagnostics/', '/playground/', '/specification/', '/roadmap/', '/changelog/', '/contributing/', '/404'];
  for (const route of routes) {
    const response = await page.goto(route);
    if (route !== '/404') expect(response?.ok(), route).toBeTruthy();
    await expect(page.locator('main')).not.toBeEmpty();
  }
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
  await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Tokens', exact: true })).toBeDisabled();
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
  const hello = page.locator('#panel-hello');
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
  const error = page.locator('#panel-type-error');
  await error.getByRole('tab', { name: 'Diagnostics', exact: true }).click();
  await expect(error.locator('#type-error-check')).toContainText('error[P4001]: expected `bool`, found `i64`');
  await expect(error.locator('#type-error-check')).toContainText('exit status 1');
  const fibonacci = page.getByRole('tab', { name: 'Fibonacci' });
  await fibonacci.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Hello, Pinguer!' })).toHaveAttribute('aria-selected', 'true');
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
