export type ArchiveView = 'list' | 'grid';

export function archiveHref(view: ArchiveView = 'list') {
  return view === 'grid' ? '/devlog/archive/grid' : '/devlog/archive';
}

export function archiveTagHref(tag: string, view: ArchiveView = 'list') {
  return `${archiveHref(view)}/tag/${encodeURIComponent(tag)}`;
}

export function archiveYearHref(year: string, view: ArchiveView = 'list') {
  return `${archiveHref(view)}/year/${encodeURIComponent(year)}`;
}
