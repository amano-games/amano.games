import Link from 'next/link';

import { archiveHref, archiveYearHref } from 'lib/archive';
import type { Post } from 'types/post';

import PostPreview from 'components/post-preview';

import { ArchiveHeader, ArchiveStats, archivePostYear } from './archive-list';

type Props = {
  title: string;
  posts: (Pick<
    Post,
    'title' | 'date' | 'slug' | 'tags' | 'authors' | 'excerpt' | 'cover'
  > & {
    words: number;
  })[];
  filtered?: boolean;
  listHref?: string;
};

export const ARCHIVE_GRID_FIELDS: ('authors' | 'excerpt' | 'cover')[] = [
  'authors',
  'excerpt',
  'cover',
];

export default function ArchiveGrid({
  title,
  posts,
  filtered = false,
  listHref = archiveHref('list'),
}: Props) {
  const years = new Map<string, Props['posts']>();
  posts.forEach((item) => {
    const year = archivePostYear(item);
    years.set(year, [...(years.get(year) ?? []), item]);
  });

  return (
    <div className="p-devlog-archive wrapper -inverted">
      <ArchiveHeader title={title} filtered={filtered} view="grid" />
      <div className="p-devlog-archive-grid-years">
        {[...years].map(([year, items]) => (
          <section key={year} className="p-devlog-archive-grid-section">
            <h3 className="p-devlog-archive-grid-year">
              <Link href={archiveYearHref(year, 'grid')}>{year}</Link>
            </h3>
            <div className="p-devlog-archive-grid">
              {items.map((item) => (
                <PostPreview {...item} tagView="grid" key={item.slug} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <ArchiveStats
        posts={posts}
        view={{ href: listHref, label: 'List view' }}
      />
    </div>
  );
}
