import Link from 'next/link';

import { postsAllGet } from 'lib/api';
import {
  archiveHref,
  archiveTagHref,
  archiveYearHref,
  type ArchiveView,
} from 'lib/archive';
import { devlogSubscribeInfo } from 'lib/site';
import type { Post, PostField } from 'types/post';

import Box from 'components/box';
import Markdown from 'components/markdown';

import './styles.css';

const options: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
};

const dateFormat = new Intl.DateTimeFormat('en-UK', {
  year: 'numeric',
});

const wordFormat = new Intl.NumberFormat('en-US');

function wordsCount(content: string) {
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

const ARCHIVE_FIELDS = ['publish', 'title', 'date', 'slug', 'tags'] as const;

export function archivePostsGet<T extends PostField = never>(fields: T[] = []) {
  return postsAllGet([...ARCHIVE_FIELDS, ...fields, 'content'])
    .filter((item) => item.publish)
    .map(({ content, ...item }) => ({
      ...item,
      words: wordsCount(content ?? ''),
    }));
}

export function archivePostYear(item: Pick<Post, 'date'>) {
  return dateFormat.format(Date.parse(item.date));
}

export function archiveYearsGet() {
  return [...new Set(archivePostsGet().map(archivePostYear))];
}

export function archiveTagsGet() {
  const tags = new Set<string>();
  archivePostsGet().forEach((item) => {
    (item.tags ?? []).forEach((tag) => tags.add(tag));
  });
  return [...tags];
}

type ArchiveHeaderProps = {
  title: string;
  filtered?: boolean;
  view?: ArchiveView;
};

export function ArchiveHeader({
  title,
  filtered = false,
  view = 'list',
}: ArchiveHeaderProps) {
  return (
    <header className="p-devlog-archive-header">
      <div className="p-devlog-archive-header-row">
        <h1 className="p-devlog-archive-header-title">{title}</h1>
        {filtered ? (
          <Link href={archiveHref(view)} className="c-pill-button">
            All posts
          </Link>
        ) : null}
      </div>
      <Markdown className="p-devlog-archive-header-info -inverted">
        {devlogSubscribeInfo}
      </Markdown>
    </header>
  );
}

type ArchiveStatsProps = {
  posts: { words: number }[];
  view: { href: string; label: string };
};

export function ArchiveStats({ posts, view }: ArchiveStatsProps) {
  const words = posts.reduce((acc, item) => acc + item.words, 0);
  return (
    <div className="p-devlog-stats">
      <span>
        {posts.length} {posts.length === 1 ? 'post' : 'posts'}
      </span>
      <Link href={view.href}>{view.label}</Link>
      <span>
        {wordFormat.format(words)} {words === 1 ? 'word' : 'words'}
      </span>
    </div>
  );
}

type Props = {
  title: string;
  posts: (Pick<Post, 'title' | 'date' | 'slug' | 'tags'> & {
    words: number;
  })[];
  filtered?: boolean;
  tagActive?: string;
  gridHref?: string;
};

export default function ArchiveList({
  title,
  posts,
  filtered = false,
  tagActive,
  gridHref = archiveHref('grid'),
}: Props) {
  const list = posts.reduce<Record<string, Props['posts']>>((acc, item) => {
    const key = archivePostYear(item);
    const group = acc[key] || [];
    group.push(item);
    acc[key] = group;
    return acc;
  }, {});

  return (
    <div className="p-devlog-archive wrapper -inverted">
      <ArchiveHeader title={title} filtered={filtered} />
      <Box inverted>
        {[...Object.entries(list)].reverse().map(([key, value]) => {
          return (
            <section key={key}>
              <header className="p-devlog-archive-section-header">
                <h3>
                  <Link href={archiveYearHref(key)}>{key}</Link>
                </h3>
              </header>
              <ol className="p-devlog-archive-list">
                {value.map((item) => {
                  const datePosted = new Date(item.date);
                  const dateParsed = datePosted.toLocaleDateString(
                    undefined,
                    options
                  );
                  const tags = item.tags ?? [];
                  const slugEncoded = encodeURIComponent(item.slug);
                  return (
                    <li key={item.slug} className="p-devlog-archive-list-item">
                      <Link
                        href={`/devlog/${slugEncoded}`}
                        className="p-devlog-archive-list-item-inner"
                      >
                        <span
                          className="p-devlog-archive-post-date"
                          data-hide="mobile"
                        >
                          <time>{dateParsed}</time>
                        </span>
                        <span>{item.title}</span>
                      </Link>
                      {tags.length > 0 ? (
                        <div className="p-devlog-archive-post-tags">
                          {tags.map((tag) => {
                            return (
                              <Link
                                key={tag}
                                href={archiveTagHref(tag)}
                                aria-current={
                                  tag === tagActive ? 'page' : undefined
                                }
                              >
                                #{tag}
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </Box>
      <ArchiveStats
        posts={posts}
        view={{ href: gridHref, label: 'Grid view' }}
      />
    </div>
  );
}
