import type { ReactNode } from 'react';
import classNames from 'classnames';
import ReactMarkdown from 'react-markdown';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { gruvboxDark as dark } from 'react-syntax-highlighter/dist/cjs/styles/hljs';
import remarkGfm from 'remark-gfm';
import slugify from 'slugify';
import { isValidElement } from 'react';

import RichText from 'components/rich-text';
import { getIsVideoUrl } from 'utils/video';
import './styles.css';

const SPOILER_PREFIX = 'spoiler: ';

type MarkdownChildProps = {
  node?: { tagName?: string };
  children?: ReactNode;
  src?: string;
};

function getIsSpoiler(props?: MarkdownChildProps) {
  if (props?.node?.tagName !== 'del') {
    return false;
  }
  const { children } = props;
  const res = String(children).toLowerCase().startsWith(SPOILER_PREFIX);
  return res;
}

function renderParagraph({ children }: { children?: ReactNode }) {
  // Can't put a summary inside a <p>
  // so we need remove the <p> tag if the children is a spoiler.
  const childrenProps = isValidElement(children)
    ? (children.props as MarkdownChildProps)
    : undefined;
  if (getIsSpoiler(childrenProps)) {
    return children;
  }
  if (children && childrenProps?.src) {
    return children;
  }

  return <p>{children}</p>;
}

function renderSpoiler({
  children,
  node,
}: {
  children?: ReactNode;
  node?: { tagName?: string };
}) {
  if (!children) return null;
  const isSpoiler = getIsSpoiler({ children, node });
  if (isSpoiler) {
    const child = String(children)?.slice(SPOILER_PREFIX.length);
    return (
      <details className="c-markdown-spoiler" aria-label="Spoiler">
        <summary>Spoiler</summary>
        {child}
      </details>
    );
  }
  return <del>{children}</del>;
}

function renderCode({
  className,
  children,
  ...props
}: {
  node?: unknown;
  className?: string;
  children?: ReactNode;
}) {
  const match = /language-(\w+)/.exec(className || '');
  return match ? (
    <SyntaxHighlighter
      className="c-markdown-code-wrapper"
      customStyle={{
        padding: undefined,
      }}
      style={dark}
      language={match[1]}
      PreTag="div"
      {...props}
    >
      {String(children).replace(/\n$/, '')}
    </SyntaxHighlighter>
  ) : (
    <code className={className} {...props}>
      {children}
    </code>
  );
}

function renderImage({
  node: _node,
  src,
  alt,
  ...props
}: {
  node?: unknown;
  src?: string | Blob;
  alt?: string;
}) {
  if (typeof src === 'string' && getIsVideoUrl(src)) {
    return (
      <video
        className="c-markdown-video"
        src={src}
        aria-label={alt}
        title={alt}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
      />
    );
  }

  return <img src={src as string | undefined} alt={alt} {...props} />;
}

function getIsExternal(href?: string) {
  if (!href || !/^https?:\/\//i.test(href)) {
    return false;
  }
  try {
    const { hostname } = new URL(href);
    return hostname !== 'amano.games' && !hostname.endsWith('.amano.games');
  } catch {
    return false;
  }
}

function renderLinkExternalBlank({
  node: _node,
  href,
  children,
  ...props
}: {
  node?: unknown;
  href?: string;
  children?: ReactNode;
}) {
  if (getIsExternal(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  }
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

function nodeTextGet(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(nodeTextGet).join('');
  }
  if (isValidElement(node)) {
    return nodeTextGet((node.props as { children?: ReactNode }).children);
  }
  return '';
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

function headingRendererCreate(slugs: Map<string, number>) {
  return (Tag: HeadingTag) =>
    function renderHeading({
      node: _node,
      children,
      ...props
    }: {
      node?: unknown;
      children?: ReactNode;
    }) {
      const base =
        slugify(nodeTextGet(children), { lower: true, strict: true }) ||
        'section';
      const count = slugs.get(base) ?? 0;
      slugs.set(base, count + 1);
      const id = count === 0 ? base : `${base}-${count}`;

      return (
        <Tag id={id} className="c-markdown-heading" {...props}>
          <a href={`#${id}`}>{children}</a>
        </Tag>
      );
    };
}

type Props = {
  children?: string | null;
  className?: string;
};

function Markdown({ children = null, className }: Props) {
  const customClassName = classNames('c-markdown', className);
  // Repeated titles get unique ids (title, title-1, ...)
  const headingSlugs = new Map<string, number>();
  const renderHeading = headingRendererCreate(headingSlugs);

  return (
    <RichText className={customClassName}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: renderParagraph,
          code: renderCode,
          del: renderSpoiler,
          a: renderLinkExternalBlank,
          img: renderImage,
          h1: renderHeading('h1'),
          h2: renderHeading('h2'),
          h3: renderHeading('h3'),
          h4: renderHeading('h4'),
          h5: renderHeading('h5'),
          h6: renderHeading('h6'),
        }}
      >
        {children}
      </ReactMarkdown>
    </RichText>
  );
}

export default Markdown;
