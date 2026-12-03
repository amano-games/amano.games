import type { Metadata } from 'next';

import { url } from 'lib/site';
import { createMetadata } from 'lib/metadata';

import ArchiveList, { archivePostsGet } from './archive-list';

export const dynamic = 'force-static';

export const metadata: Metadata = createMetadata({
  title: 'AMANO Devlog',
  image: `${url}/devlog-preview.png`,
  path: '/devlog/archive',
});

export default async function Archive() {
  return <ArchiveList title="Archive" posts={archivePostsGet()} />;
}
