import type { Metadata } from 'next';

import { url } from 'lib/site';
import { createMetadata } from 'lib/metadata';
import { archiveHref } from 'lib/archive';

import ArchiveGrid, { ARCHIVE_GRID_FIELDS } from '../archive-grid';
import { archivePostsGet } from '../archive-list';

export const dynamic = 'force-static';

export const metadata: Metadata = createMetadata({
  title: 'AMANO Devlog',
  image: `${url}/devlog-preview.png`,
  path: archiveHref('grid'),
});

export default async function ArchiveGridPage() {
  return (
    <ArchiveGrid title="Archive" posts={archivePostsGet(ARCHIVE_GRID_FIELDS)} />
  );
}
