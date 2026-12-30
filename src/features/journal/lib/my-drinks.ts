import { z } from 'zod';

import { PAGE_ROUTES } from '@/lib/constants/routes';

export const MY_DRINKS_TABS = [
  { id: 'want-to-try', label: 'Want to try' },
  { id: 'rated', label: 'Rated' },
  { id: 'teas', label: 'Teas' },
] as const;

export type MyDrinksTab = (typeof MY_DRINKS_TABS)[number]['id'];

// The value comes from a shared or hand-typed link, so anything else opens the first tab.
const TabParam = z.enum(['want-to-try', 'rated', 'teas']).catch('want-to-try');

export const parseMyDrinksTab = (value: unknown): MyDrinksTab => TabParam.parse(value);

export const myDrinksTabHref = (tab: MyDrinksTab) => `${PAGE_ROUTES.JOURNAL}?tab=${tab}`;
