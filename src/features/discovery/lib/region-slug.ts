// The slug a region's tea list had, kept so old links to it can be forwarded.
export function regionSlug(regionName: string): string {
  const slug = regionName
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '-')
    .split('-')
    .filter(Boolean)
    .join('-');
  return `from-${slug || 'region'}`;
}
