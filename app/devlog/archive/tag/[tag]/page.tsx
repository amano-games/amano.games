import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { url } from 'lib/site';
import { createMetadata } from 'lib/metadata';

import { archiveTagHref } from 'lib/archive';

import ArchiveList, {
  archivePostsGet,
  archiveTagsGet,
} from '../../archive-list';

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
    path: archiveTagHref(tag),
  });
}

export default async function ArchiveTag({ params }: Props) {
  const tag = decodeURIComponent((await params).tag);
  const posts = archivePostsGet().filter((item) =>
    (item.tags ?? []).includes(tag)
  );

  if (posts.length === 0) {
    notFound();
  }

  return (
    <ArchiveList
      title={`#${tag}`}
      posts={posts}
      tagActive={tag}
      gridHref={archiveTagHref(tag, 'grid')}
      filtered
    />
  );
}
