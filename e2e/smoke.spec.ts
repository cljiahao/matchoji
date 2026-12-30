import type { Locator, Page } from '@playwright/test';

import { expect, test } from './fixtures';

// Being in the viewport is not enough: a heading under the sticky header passes that too.
async function expectClearOfHeader(page: Page, heading: Locator) {
  await expect(heading).toBeInViewport();
  // The site header is the sticky navigation that holds the home link.
  const header = page
    .getByRole('navigation')
    .filter({ has: page.getByRole('link', { name: 'Matchoji' }) })
    .first();
  await expect(async () => {
    const top = await header.boundingBox();
    const box = await heading.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(top!.y + top!.height);
  }).toPass();
}

test.describe('public pages', () => {
  test('home offers drinks by tea and a way into Teas', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Find a hojicha or matcha worth the trip' })
    ).toBeVisible();
    // Scoped to main: a streaming Suspense boundary holds a hidden copy outside it.
    const main = page.locator('#main-content');
    // Lists and verdicts follow the data, so only the tiles (or the empty-city line) are certain.
    await expect(
      main.getByRole('list', { name: 'Browse by tea' }).or(main.getByText(/^No drinks listed in /))
    ).toBeVisible();
    const tiles = main.getByRole('list', { name: 'Browse by tea' });
    if (await tiles.count()) {
      await expect(tiles.getByRole('link', { name: /Hojicha/ })).toHaveAttribute(
        'href',
        '/drinks?city=singapore&base=hojicha'
      );
      await expect(tiles.getByRole('link', { name: /Matcha/ })).toHaveAttribute(
        'href',
        '/drinks?city=singapore&base=matcha'
      );
    }
    const atHome = main.getByRole('region', { name: 'Make it at home' });
    await expect(atHome.getByRole('link', { name: /^Browse (\d+ )?teas?$/ })).toHaveAttribute(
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
    const list = page.locator('main ul a[href^="/explore?region="]').first();
    // The map only draws when a region has coordinates; the list alone is a valid page, and with
    // both present the union matches two elements, so take the first.
    await expect(map.or(list).or(empty).first()).toBeVisible();
    if (await empty.isVisible()) return;
    await expect(list).toBeVisible();
    if (await map.count()) await expect(map).toHaveClass(/leaflet-container/);
  });

  test('regions carries the supply figures and their sources', async ({ page }) => {
    await page.goto('/regions');
    await expect(
      page.getByRole('heading', { level: 2, name: 'Tea supply in numbers' })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Aichi Prefecture' })).toBeVisible();
  });

  test('an old supply link lands on the figures, clear of the header', async ({ page }) => {
    await page.goto('/regions/supply');
    await expect(page).toHaveURL(/\/regions#supply$/);
    const heading = page.getByRole('heading', { level: 2, name: 'Tea supply in numbers' });
    await expect(heading).toBeInViewport();
    await expectClearOfHeader(page, heading);
  });

  // The page is streamed, so the browser can finish loading at a moment when the section is not
  // in the document yet, and it then stops looking for the anchor. Withholding the id until after
  // load makes that moment certain instead of a matter of timing.
  for (const path of ['/regions/supply', '/regions#supply']) {
    test(`${path} lands on the figures when they arrive late`, async ({ page }) => {
      await page.addInitScript(() => {
        const held: Element[] = [];
        const observer = new MutationObserver(() => {
          const section = document.getElementById('supply');
          if (!section) return;
          section.removeAttribute('id');
          held.push(section);
        });
        observer.observe(document, { childList: true, subtree: true });
        addEventListener('load', () =>
          setTimeout(() => {
            observer.disconnect();
            for (const section of held) section.id = 'supply';
            document.documentElement.dataset.anchorHeld = String(held.length);
          }, 500)
        );
      });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-anchor-held', /^[1-9]/);
      await expectClearOfHeader(
        page,
        page.getByRole('heading', { level: 2, name: 'Tea supply in numbers' })
      );
    });
  }

  // The installed service worker answers some navigations itself, past page.route, so the empty
  // page would sometimes never be served and these tests would test something else.
  test.describe('loads cut off before the figures', () => {
    test.use({ serviceWorkers: 'block' });

    // A first load that gets as far as the section scrolls to it, and the reload then restores that
    // place. Answering it with an empty page makes the reload come first every time.
    test('a reload before the figures arrived still lands on them', async ({ page }) => {
      await page.route('**/regions', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><link rel="icon" href="data:,"><title>Waiting</title>',
        })
      );
      await page.goto('/regions#supply');
      await page.unroute('**/regions');
      await page.reload();
      await expectClearOfHeader(
        page,
        page.getByRole('heading', { level: 2, name: 'Tea supply in numbers' })
      );
    });

    // The reload that comes between is cut off before the section, so the browser saves the top as
    // the reader's place; the next reload must not read that as the reader having chosen the top.
    test('a reload after a cut-off reload still lands on the figures', async ({ page }) => {
      const heading = page.getByRole('heading', { level: 2, name: 'Tea supply in numbers' });
      await page.goto('/regions#supply');
      await expectClearOfHeader(page, heading);
      await page.route('**/regions', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><link rel="icon" href="data:,"><title>Waiting</title>',
        })
      );
      await page.reload();
      await page.unroute('**/regions');
      await page.reload();
      await expectClearOfHeader(page, heading);
    });

    // A plain /regions page is at the top whatever the reader does next, so it must not leave "top"
    // as the place for the #supply load that follows it.
    test('a reload of a cut-off #supply load still lands on the figures after a plain /regions page', async ({
      page,
    }) => {
      const heading = page.getByRole('heading', { level: 2, name: 'Tea supply in numbers' });
      await page.goto('/regions');
      await expect(heading).toBeVisible();
      await page.goto('/explore');
      await page.route('**/regions', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><link rel="icon" href="data:,"><title>Waiting</title>',
        })
      );
      await page.goto('/regions#supply');
      await page.unroute('**/regions');
      await page.reload();
      await expectClearOfHeader(page, heading);
    });
  });

  test('the tea pages share one row of section links', async ({ page }) => {
    await page.goto('/learn');
    const nav = page.getByRole('navigation', { name: 'Tea sections' });
    await expect(nav.getByRole('link', { name: 'Learn' })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('link', { name: 'Teas' }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Teas' })).toBeVisible();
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

  test('drinks lists drinks, or says there are none', async ({ page }) => {
    await page.goto('/drinks');
    await expect(page.getByRole('heading', { level: 1, name: 'Drinks' })).toBeVisible();
    // Scoped to main: the footer links both cities too.
    const main = page.locator('#main-content');
    await expect(main.getByRole('link', { name: 'Johor Bahru' })).toHaveAttribute(
      'href',
      '/drinks?city=johor-bahru'
    );
    await expect(
      main
        .locator('ul a[href^="/cafes/"]')
        .first()
        .or(main.getByText(/^No drinks (listed|match)/))
    ).toBeVisible();
  });

  test('old drink list links redirect straight to the filtered list', async ({ request }) => {
    const moved = async (path: string) => {
      const response = await request.get(path, { maxRedirects: 0 });
      return [response.status(), response.headers()['location']?.replace(/^https?:\/\/[^/]+/, '')];
    };
    expect(await moved('/top')).toEqual([308, '/drinks']);
    expect(await moved('/top?city=johor-bahru')).toEqual([308, '/drinks?city=johor-bahru']);
    expect(await moved('/top/singapore-hojicha-latte')).toEqual([
      308,
      '/drinks?city=singapore&base=hojicha&style=latte',
    ]);
    expect(await moved('/top/johor-bahru-matcha-iced-latte')).toEqual([
      308,
      '/drinks?city=johor-bahru&base=matcha&style=latte',
    ]);
    expect(await moved('/top/matcha')).toEqual([308, '/explore?category=matcha']);
    expect((await request.get('/top/no-such-list-zzz')).status()).toBe(404);
  });

  test('retired tea and supply pages redirect permanently', async ({ request }) => {
    const moved = async (path: string) => {
      const response = await request.get(path, { maxRedirects: 0 });
      return [response.status(), response.headers()['location']?.replace(/^https?:\/\/[^/]+/, '')];
    };
    expect(await moved('/top/teas')).toEqual([308, '/explore']);
    expect(await moved('/regions/supply')).toEqual([308, '/regions#supply']);
    expect(await moved('/top/teas/matcha')).toEqual([308, '/explore?category=matcha']);
    expect(await moved('/top/teas/best-value-hojicha')).toEqual([
      308,
      '/explore?category=hojicha&sort=bestvalue',
    ]);
    expect((await request.get('/top/teas/no-such-list-zzz')).status()).toBe(404);
  });
});

test.describe('café guide', () => {
  test('cafés lists cafés on a map, or says there are none', async ({ page }) => {
    await page.goto('/cafes');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hojicha and matcha cafés' })
    ).toBeVisible();
    // Scoped to main: the footer links the city too, and while a Suspense boundary streams in,
    // React holds a hidden copy of its content outside main, which strict mode counts.
    const main = page.locator('#main-content');
    await expect(main.getByRole('link', { name: 'Singapore' })).toBeVisible();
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

test.describe('navigation', () => {
  test('the menu offers drinks, cafés and teas', async ({ page, isMobile }) => {
    await page.goto('/learn');
    const menu = isMobile
      ? page.getByRole('navigation', { name: 'Sections', exact: true })
      : page
          .getByRole('navigation')
          .filter({ has: page.getByRole('link', { name: 'Matchoji' }) })
          .first();
    await expect(menu.getByRole('link', { name: 'Drinks', exact: true })).toHaveAttribute(
      'href',
      '/drinks'
    );
    await expect(menu.getByRole('link', { name: 'Cafés' })).toHaveAttribute('href', '/cafes');
    if (isMobile) {
      await expect(menu.getByRole('link', { name: 'My drinks' })).toHaveAttribute(
        'href',
        '/journal'
      );
    } else {
      await expect(menu.getByRole('link', { name: 'Teas' })).toHaveAttribute('href', '/explore');
    }
  });

  test('the footer links the cities and offers to suggest a café', async ({ page }) => {
    await page.goto('/learn');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'Johor Bahru' })).toHaveAttribute(
      'href',
      '/drinks?city=johor-bahru'
    );
    await footer.getByRole('button', { name: 'Suggest a café' }).click();
    await expect(page.getByRole('dialog', { name: 'Join Matchoji' })).toBeVisible();
  });

  test.describe('a missing café', () => {
    test.use({ allowedProblems: [/status of 404/] });

    test('points to the drinks list', async ({ page }) => {
      await page.goto('/cafes/no-such-cafe-zzz');
      await expect(
        page.locator('#main-content').getByRole('link', { name: 'Drinks', exact: true })
      ).toHaveAttribute('href', '/drinks');
    });
  });
});

test.describe('interactions', () => {
  test('Rate a drink asks a signed-out visitor to sign in', async ({ page }) => {
    await page.goto('/learn');
    // Phones have the tab bar's "Rate"; desktop has the navbar's "Rate a drink". A signed-out
    // visitor picks a café first, and is asked to sign in for a tea brewed at home.
    await page
      .getByRole('button', { name: /^Rate( a drink)?$/ })
      .first()
      .click();
    const flow = page.getByRole('dialog', { name: 'Rate a drink' });
    await expect(flow.getByRole('combobox', { name: 'Search cafés' })).toBeVisible();
    await flow.getByRole('button', { name: 'I brewed a tea at home' }).click();
    await expect(page.getByRole('dialog', { name: 'Join Matchoji' })).toBeVisible();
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
    expect(sitemap).not.toContain('/top');
    expect(sitemap).not.toContain('/regions/supply');
  });
});
