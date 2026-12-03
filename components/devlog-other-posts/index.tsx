import Link from 'next/link';
import Markdown from 'components/markdown';
import PostPreview from 'components/post-preview';

import { devlogSubscribeInfo } from 'lib/site';
import type { Post } from 'types/post';

import './styles.css';

const OTHER_POSTS_MAX = 6;

type Props = {
  currentSlug?: string;
  allPosts?: Post[];
};

function DevlogOtherPosts({ allPosts = [], currentSlug }: Props) {
  const other = allPosts
    .filter((post) => post.slug !== currentSlug && post.publish)
    .slice(0, OTHER_POSTS_MAX);

  return (
    <div className="c-devlog-other-posts-keep-reading-wrapper wrapper">
      <div className="c-devlog-other-posts-keep-reading">
        <header className="c-devlog-other-posts-keep-reading-header">
          <h1 className="c-devlog-other-posts-keep-reading-title">
            Other Posts
          </h1>
          <Link className="c-pill-button" href="/devlog/archive">
            Archive
          </Link>
        </header>
        <Markdown className="c-devlog-other-posts-keep-reading-info -inverted">
          {devlogSubscribeInfo}
        </Markdown>
      </div>

      <div className="c-devlog-other-posts-grid">
        {other.map((item) => {
          return <PostPreview {...item} key={item.slug} />;
        })}
      </div>
    </div>
  );
}

export default DevlogOtherPosts;
