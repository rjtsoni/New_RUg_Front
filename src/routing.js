export function slugifyRouteSegment(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/&/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function collectionPath(value, categories = []) {
  const requested = String(value || 'All rugs');
  const match = categories.find(item => item.name?.toLowerCase() === requested.toLowerCase() || item.slug?.toLowerCase() === requested.toLowerCase());
  return `/collections/${slugifyRouteSegment(match?.slug || match?.name || requested)}`;
}
