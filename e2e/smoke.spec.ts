import { expect, test } from './fixtures';

test.describe('public pages', () => {
  test('home leads with the café guide and keeps the at-home row', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'The trusted guide to hojicha and matcha drinks in Singapore and JB',
      })
    ).toBeVisible();
    // Café rails hide until there is café data, so the always-on row is what we can rely on.
    const atHome = page.getByRole('region', { name: 'Brew it at home' });
    await expect(atHome).toBeVisible();
    await expect(atHome.getByRole('link', { name: 'Explore teas' })).toHaveAttribute(
      'href',
      '/explore'
    );
  });

  test('searching from the header lands on Search with results', async ({ page, isMobile }) => {
    // The header field only shows from the lg breakpoint; phones reach /search through an icon.
    test.skip(isMobile, 'header search field is desktop only');
    await page.goto('/learn');
    await page
      .getByRole('search')
      .getByRole('searchbox', { name: 'Search cafés, drinks and teas' })
      .fill('matcha');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/search\?.*q=matcha/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Results for “matcha”' })
    ).toBeVisible();
    // Any match lands under a Cafés, Drinks or Teas heading; an empty catalogue shows the
    // no-match heading instead.
    const main = page.locator('#main-content');
    await expect(
      main
        .getByRole('heading', { level: 2, name: /^(Cafés|Drinks|Teas)$/ })
        .first()
        .or(main.getByRole('heading', { level: 2, name: 'Nothing matches “matcha”' }))
        .or(main.getByText('No cafés or drinks match “matcha” yet.'))
        .first()
    ).toBeVisible();
  });

  test('a tea page shows its name, rating and similar teas', async ({ page }) => {
    await page.goto('/explore');
    const firstTea = page.locator('main a[href^="/products/"]').first();
    const empty = page.getByText(/^No teas rated yet/);
    await expect(firstTea.or(empty)).toBeVisible();
    if (await empty.isVisible()) return;
    await firstTea.click();
    await expect(page).toHaveURL(/\/products\/[^/]+$/);
    await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty();
    await expect(page.getByText(/Not yet rated|\d rating/).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Similar teas' })).toBeVisible();
    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    expect(JSON.parse(ld ?? '{}')).toMatchObject({ '@type': 'Product' });
  });

  test('regions shows the map and the list of regions, or says there are none', async ({
    page,
  }) => {
    await page.goto('/regions');
    await expect(page.getByRole('heading', { level: 1, name: 'Tea regions' })).toBeVisible();
    const map = page.getByRole('region', { name: 'Map of tea-growing regions' });
    const empty = page.getByText('No regions listed yet.');
    const list = page.locator('main ul a[href^="/explore"]').first();
    // The map only draws when a region has coordinates; the list alone is a valid page, and with
    // both present the union matches two elements, so take the first.
    await expect(map.or(list).or(empty).first()).toBeVisible();
    if (await empty.isVisible()) return;
    await expect(list).toBeVisible();
    if (await map.count()) await expect(map).toHaveClass(/leaflet-container/);
  });

  test('shops lists shops beside a map, or says there are none', async ({ page }) => {
    await page.goto('/shops');
    await expect(page.getByRole('heading', { level: 1, name: 'Tea shops' })).toBeVisible();
    const map = page.getByRole('region', { name: 'Map of shops' });
    const empty = page.getByText('No tea shops listed yet.');
    await expect(map.or(empty)).toBeVisible();
    if (await empty.isVisible()) return;
    await expect(map).toHaveClass(/leaflet-container/);
    await expect(page.getByRole('link', { name: 'Directions' }).first()).toBeVisible();
  });

  test('top lists renders', async ({ page }) => {
    await page.goto('/top');
    await expect(page.getByRole('heading', { level: 1, name: 'Top drinks' })).toBeVisible();
  });

  test('tea lists live under /top/teas', async ({ page }) => {
    await page.goto('/top/teas');
    await expect(page.getByRole('heading', { level: 1, name: 'Top teas at home' })).toBeVisible();
  });

  test.describe('old tea list links', () => {
    // /top/matcha ends in not-found while too few teas are rated, and the browser logs that 404.
    test.use({
      allowedProblems: [
        /^console: Failed to load resource: .*status of 404.* \(https?:\/\/[^/]+\/top\/(teas\/)?matcha\)$/,
      ],
    });

    test('an old tea list link lands on /top/teas, and a junk slug is not found', async ({
      page,
    }) => {
      // The group's loading boundary flushes the shell first, so over HTTP the 308 shows as a 200
      // plus a client redirect; the unit tests hold the 308 itself. /top/matcha is a list only once
      // enough teas are rated, so either outcome is right, but never a page left at /top/matcha.
      await page.goto('/top/matcha');
      await page.waitForLoadState('networkidle');
      if (page.url().endsWith('/top/teas/matcha')) {
        await expect(page.getByRole('link', { name: 'All tea lists' })).toBeVisible();
      } else {
        await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Top drinks');
      }
    });
  });
});

test.describe('café guide', () => {
  test('cafés lists cafés on a map, or says there are none', async ({ page }) => {
    await page.goto('/cafes');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hojicha and matcha cafés' })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Singapore' })).toBeVisible();
    // Scoped to main: while a Suspense boundary streams in, React holds a hidden copy of its
    // content outside main, and strict mode counts hidden matches too.
    const main = page.locator('#main-content');
    await expect(
      main
        .locator('ul a[href^="/cafes/"]')
        .first()
        .or(main.getByText(/^No cafés (listed|match)/))
    ).toBeVisible();
  });

  test('an unknown short café link ends in a real 404', async ({ request }) => {
    const hop = await request.get('/c/no-such-cafe-zzz', { maxRedirects: 0 });
    expect(hop.status()).toBe(308);
    expect(hop.headers()['location']).toMatch(/\/cafes\/no-such-cafe-zzz$/);
    const landed = await request.get('/c/no-such-cafe-zzz');
    expect(landed.status()).toBe(404);
  });

  test('tasters lists tasters, or says there are none', async ({ page }) => {
    await page.goto('/tasters');
    await expect(page.getByRole('heading', { level: 1, name: 'Trusted tasters' })).toBeVisible();
    const main = page.locator('#main-content');
    await expect(
      main.locator('ul a[href^="/u/"]').first().or(main.getByText('No trusted tasters yet.'))
    ).toBeVisible();
  });

  test('how we rate explains the scoring', async ({ page }) => {
    await page.goto('/about/how-we-rate');
    await expect(page.getByRole('heading', { level: 1, name: 'How we rate' })).toBeVisible();
  });
});

test.describe('interactions', () => {
  test('Log a drink asks a signed-out visitor to sign in', async ({ page }) => {
    await page.goto('/');
    // Until the session resolves the button does nothing, so retry the click. Phones have the
    // tab bar's "Log"; desktop has the navbar's "Log a drink".
    await expect(async () => {
      await page
        .getByRole('button', { name: /^Log( a drink)?$/ })
        .first()
        .click();
      await expect(page.getByRole('dialog', { name: 'Join Matchoji' })).toBeVisible({
        timeout: 1_500,
      });
    }).toPass();
  });

  test('the theme toggle switches to dark', async ({ page }) => {
    await page.goto('/');
    await page.getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });
});

test.describe('search engine files', () => {
  test('robots.txt links the sitemap and the sitemap lists the public pages', async ({
    request,
  }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
    const sitemap = await (await request.get('/sitemap.xml')).text();
    // Tea and café entries depend on data, and /cafes stays out (noindex) until a café exists, so
    // only the always-listed pages are checked.
    expect(sitemap).toContain('/explore</loc>');
    expect(sitemap).toContain('/regions</loc>');
  });
});
