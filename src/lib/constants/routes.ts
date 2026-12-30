export const PAGE_ROUTES = {
  HOME: '/',
  SEARCH: '/search',
  EXPLORE: '/explore',
  DRINKS: '/drinks',
  TOP: '/top',
  REGIONS: '/regions',
  // Link with a plain <a>: an in-app navigation scrolls before the section has streamed in.
  SUPPLY: '/regions#supply',
  SHOPS: '/shops',
  CAFES: '/cafes',
  TASTERS: '/tasters',
  HOW_WE_RATE: '/about/how-we-rate',
  JOURNAL: '/journal',
  LEARN: '/learn',
  SELL: '/sell',
  ACCOUNT: '/account',
  ADMIN: '/admin',
} as const;

export const API_ROUTES = {
  HEALTH: '/api/health',
} as const;
