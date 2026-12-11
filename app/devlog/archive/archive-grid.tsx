import { archiveHref } from 'lib/archive';
import type { Post } from 'types/post';

import PostPreview from 'components/post-preview';

import { ArchiveHeader, ArchiveStats } from './archive-list';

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
  return (
    <div className="p-devlog-archive wrapper -inverted">
      <ArchiveHeader title={title} filtered={filtered} view="grid" />
      <div className="p-devlog-archive-grid">
        {posts.map((item) => (
          <PostPreview {...item} tagView="grid" key={item.slug} />
        ))}
      </div>
      <ArchiveStats
        posts={posts}
        view={{ href: listHref, label: 'List view' }}
      />
    </div>
  );
}
