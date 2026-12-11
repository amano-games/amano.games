import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { url } from 'lib/site';
import { createMetadata } from 'lib/metadata';
import { archiveTagHref } from 'lib/archive';

import ArchiveGrid, { ARCHIVE_GRID_FIELDS } from '../../../archive-grid';
import { archivePostsGet, archiveTagsGet } from '../../../archive-list';

export const dynamic = 'force-static';
export const dynamicParams = false;

type Props = {
  params: Promise<{ tag: string }>;
};

export async function generateStaticParams() {
  return archiveTagsGet().map((tag) => ({ tag }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = decodeURIComponent((await params).tag);
  return createMetadata({
    title: `AMANO Devlog #${tag}`,
    image: `${url}/devlog-preview.png`,
    path: archiveTagHref(tag, 'grid'),
  });
}

export default async function ArchiveGridTag({ params }: Props) {
  const tag = decodeURIComponent((await params).tag);
  const posts = archivePostsGet(ARCHIVE_GRID_FIELDS).filter((item) =>
    (item.tags ?? []).includes(tag)
  );

  if (posts.length === 0) {
    notFound();
  }

  return (
    <ArchiveGrid
      title={`#${tag}`}
      posts={posts}
      listHref={archiveTagHref(tag)}
      filtered
    />
  );
}
