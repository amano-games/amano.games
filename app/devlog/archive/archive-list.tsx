import Link from 'next/link';

import { postsAllGet } from 'lib/api';
import { archiveTagHref, archiveYearHref } from 'lib/archive';
import { devlogSubscribeInfo } from 'lib/site';
import type { Post } from 'types/post';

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

export function archivePostsGet() {
  return postsAllGet(['publish', 'title', 'date', 'slug', 'tags']).filter(
    (item) => item.publish
  );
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

type Props = {
  title: string;
  posts: Pick<Post, 'title' | 'date' | 'slug' | 'tags'>[];
  filtered?: boolean;
  tagActive?: string;
};

export default function ArchiveList({
  title,
  posts,
  filtered = false,
  tagActive,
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
      <header className="p-devlog-archive-header">
        <div className="p-devlog-archive-header-row">
          <h1 className="p-devlog-archive-header-title">{title}</h1>
          {filtered ? (
            <Link href="/devlog/archive" className="c-pill-button">
              All posts
            </Link>
          ) : null}
        </div>
        <Markdown className="p-devlog-archive-header-info -inverted">
          {devlogSubscribeInfo}
        </Markdown>
      </header>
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
                        <div
                          className="p-devlog-archive-post-tags"
                          data-hide="mobile"
                        >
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
      <span className="p-devlog-archive-count">
        {posts.length} {posts.length === 1 ? 'post' : 'posts'}
      </span>
    </div>
  );
}
