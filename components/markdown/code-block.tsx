/* eslint-disable react/no-danger */
import { bundledLanguages, codeToHtml } from 'shiki';

const THEME = 'gruvbox-dark-hard';

type Props = {
  code: string;
  lang: string;
};

// Async server component: highlights at render time, ships plain HTML.
async function CodeBlock({ code, lang }: Props) {
  const html = await codeToHtml(code, {
    lang: lang in bundledLanguages ? lang : 'text',
    theme: THEME,
  });

  // Shiki escapes the code; the HTML is generated on the server, not user input.
  return (
    <div
      className="c-markdown-code-wrapper"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export default CodeBlock;
