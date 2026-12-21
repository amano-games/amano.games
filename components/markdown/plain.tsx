import MarkdownBase, { type MarkdownProps } from './base';

// Markdown without syntax highlighting, safe to use in client components.
function MarkdownPlain(props: MarkdownProps) {
  return <MarkdownBase {...props} />;
}

export default MarkdownPlain;
