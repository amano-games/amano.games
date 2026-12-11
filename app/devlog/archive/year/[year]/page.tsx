import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { url } from 'lib/site';
import { createMetadata } from 'lib/metadata';
import { archiveYearHref } from 'lib/archive';

import ArchiveList, {
  archivePostYear,
  archivePostsGet,
  archiveYearsGet,
} from '../../archive-list';

export const dynamic = 'force-static';
export const dynamicParams = false;

type Props = {
  params: Promise<{ year: string }>;
};

export async function generateStaticParams() {
  return archiveYearsGet().map((year) => ({ year }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { year } = await params;
  return createMetadata({
    title: `AMANO Devlog ${year}`,
    image: `${url}/devlog-preview.png`,
    path: archiveYearHref(year),
  });
}

export default async function ArchiveYear({ params }: Props) {
  const { year } = await params;
  const posts = archivePostsGet().filter(
    (item) => archivePostYear(item) === year
  );

  if (posts.length === 0) {
    notFound();
  }

  return (
    <ArchiveList
      title={year}
      posts={posts}
      gridHref={archiveYearHref(year, 'grid')}
      filtered
    />
  );
}
