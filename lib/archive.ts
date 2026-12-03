export function archiveTagHref(tag: string) {
  return `/devlog/archive/tag/${encodeURIComponent(tag)}`;
}

export function archiveYearHref(year: string) {
  return `/devlog/archive/year/${encodeURIComponent(year)}`;
}
