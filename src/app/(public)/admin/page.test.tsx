import { beforeEach, describe, expect, it, vi } from 'vitest';

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  })
);
vi.mock('next/navigation', () => ({ notFound }));
vi.mock('next/server', () => ({ connection: async () => undefined }));
const session = vi.hoisted(() => ({ user: null as { id: string } | null, admin: false }));
vi.mock('@/integrations/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: session.user } }) } }),
}));
const admin = vi.hoisted(() => ({ isAdmin: vi.fn(), listCafeQueue: vi.fn() }));
vi.mock('@/features/admin', () => {
  const stub = () => null;
  return {
    ...admin,
    AdminTabs: stub,
    CafeEditForm: stub,
    DrinkEditForm: stub,
    ReportsQueue: stub,
    ReviewQueueList: stub,
    ShopsForm: stub,
    SubmissionQueue: stub,
    TastersForm: stub,
    TeaLinksForm: stub,
    TeaPriceForm: stub,
    listApprovedCafes: async () => [],
    listApprovedDrinks: async () => [],
    listApprovedTeas: async () => [],
    listDrinkQueue: async () => [{}, {}],
    listOpenReports: async () => [],
    listReviewQueue: async () => ({ teas: [{}], shops: [{}, {}, {}] }),
    listTrustedTasters: async () => [],
  };
});
vi.mock('@/features/shops', () => ({ listShops: vi.fn() }));

import AdminPage, { generateMetadata } from './page';

beforeEach(() => {
  vi.clearAllMocks();
  session.user = null;
});

describe('admin page', () => {
  it('404s for a signed-out visitor, title included', async () => {
    await expect(AdminPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect((await generateMetadata()).title).toBe('Not found');
    expect(admin.isAdmin).not.toHaveBeenCalled();
  });

  it('404s for a signed-in non-admin without loading any queue', async () => {
    session.user = { id: 'u1' };
    admin.isAdmin.mockResolvedValue(false);
    await expect(AdminPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect((await generateMetadata()).title).toBe('Not found');
    expect(admin.listCafeQueue).not.toHaveBeenCalled();
  });

  it('counts waiting cafés, drinks and teas for an admin, not parked seller applications', async () => {
    session.user = { id: 'u1' };
    admin.isAdmin.mockResolvedValue(true);
    admin.listCafeQueue.mockResolvedValue([{}]);
    const page = await AdminPage();
    const tabs = page.props.children[1];
    expect(tabs.props).toMatchObject({ placeCount: 3, teaCount: 1, reportCount: 0 });
  });
});
