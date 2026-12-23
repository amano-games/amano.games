import { MEDIA_EXTENSIONS } from './constants';

export interface MediaEmbed {
  start: number;
  end: number;
  link: string;
  alt: string;
}

const WIKI_EMBED = /!\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/g;

const MARKDOWN_EMBED = /!\[([^\]]*)\]\((<[^>]+>|[^)\s]+)\)/g;

const WIDTH_ALIAS = /^\d+$/;

const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

// Images and videos both embed with the same `![…]` syntax.
export function findMediaEmbeds(source: string): MediaEmbed[] {
  const found = [
    ...collectEmbeds(source, WIKI_EMBED, (match) => {
      const link = match[1] ?? '';

      return { link, alt: wikiAlt(link, match[2] ?? '') };
    }),
    ...collectEmbeds(source, MARKDOWN_EMBED, (match) => {
      const link = match[2] ?? '';

      return { link, alt: markdownAlt(link, match[1] ?? '') };
    }),
  ];

  found.sort((left, right) => left.start - right.start);

  return found;
}

export function isRemoteUrl(link: string): boolean {
  return HAS_SCHEME.test(stripWrap(link).trim());
}

export function resolveLinkPath(raw: string): string {
  return safeDecode(withoutQueryOrHash(stripWrap(raw)));
}

export function fileNameOf(link: string): string {
  return lastPathPart(resolveLinkPath(link));
}

export function extensionOf(link: string): string {
  const base = fileNameOf(link);
  const dot = base.lastIndexOf('.');
  let ext = '';

  if (dot >= 0) {
    ext = base.slice(dot + 1).toLowerCase();
  }

  return ext;
}

export function isMediaLink(link: string): boolean {
  return MEDIA_EXTENSIONS.has(extensionOf(link));
}

function collectEmbeds(
  source: string,
  pattern: RegExp,
  read: (match: RegExpExecArray) => { link: string; alt: string },
): MediaEmbed[] {
  const found: MediaEmbed[] = [];

  for (const match of source.matchAll(pattern)) {
    const { link, alt } = read(match);

    if (isMediaLink(link)) {
      found.push({
        start: match.index,
        end: match.index + match[0].length,
        link,
        alt,
      });
    }
  }

  return found;
}

// Wiki alias is often a width (`![[foo.png|300]]`), not a caption.
function wikiAlt(link: string, alias: string): string {
  let result = fileNameOf(link);

  if (alias !== '' && WIDTH_ALIAS.test(alias) === false) {
    result = alias;
  }

  return result;
}

function markdownAlt(link: string, alt: string): string {
  let result = alt.trim();

  if (result === '') {
    result = fileNameOf(link);
  }

  return result;
}

function stripWrap(value: string): string {
  let result = value.trim();

  if (result.startsWith('<') && result.endsWith('>')) {
    result = result.slice(1, -1);
  }

  return result;
}

function withoutQueryOrHash(value: string): string {
  return value.split(/[?#]/)[0] ?? '';
}

function lastPathPart(path: string): string {
  const parts = path.split('/');

  return parts[parts.length - 1] ?? path;
}

function safeDecode(value: string): string {
  let decoded = value;

  try {
    decoded = decodeURIComponent(value);
  } catch {}

  return decoded;
}
