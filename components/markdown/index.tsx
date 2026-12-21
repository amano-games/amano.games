import type { ReactNode } from 'react';
import { isValidElement } from 'react';

import CodeBlock from './code-block';
import MarkdownBase, { type MarkdownProps } from './base';

// Server-only: highlights fenced code blocks with Shiki.
// Client components should use `components/markdown/plain`.

type CodeProps = { className?: string; children?: ReactNode };

function renderPre({ children }: { children?: ReactNode }) {
  const codeProps = isValidElement(children)
    ? (children.props as CodeProps)
    : undefined;
  const match = /language-(\S+)/.exec(codeProps?.className || '');
  if (!codeProps || !match) {
    return <pre>{children}</pre>;
  }
  const code = String(codeProps.children).replace(/\n$/, '');
  return <CodeBlock code={code} lang={match[1].toLowerCase()} />;
}

function Markdown(props: MarkdownProps) {
  return <MarkdownBase {...props} renderPre={renderPre} />;
}

export default Markdown;
