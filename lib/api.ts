import fs from 'fs';
import { join } from 'path';
import matter from 'gray-matter';

import type { Post, PostField } from 'types/post';

const postsDirectory = join(process.cwd(), 'notes', '_devlog', 'posts');

export function isEnoent(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  );
}

// A post is either a single file `<slug>.md` or a folder `<slug>/index.md`
// (so its images can sit next to it). The folder wins if both exist.
function postPathGet(slug: string) {
  const folderPath = join(postsDirectory, slug, 'index.md');
  if (fs.existsSync(folderPath)) {
    return folderPath;
  }
  return join(postsDirectory, `${slug}.md`);
}

export function postsAllSlugsGet() {
  const slugs = new Set<string>();
  fs.readdirSync(postsDirectory, { withFileTypes: true }).forEach((entry) => {
    if (entry.isFile() && entry.name.endsWith('.md')) {
      slugs.add(entry.name.replace(/\.md$/, ''));
    } else if (
      entry.isDirectory() &&
      fs.existsSync(join(postsDirectory, entry.name, 'index.md'))
    ) {
      slugs.add(entry.name);
    }
  });
  return [...slugs];
}

// Normalize post dates to YYYY/MM/DD.
// Obsidian's date picker writes YYYY-MM-DD
function postDateNormalize(value: unknown): string {
  if (value instanceof Date) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}/${m}/${d}`;
  }
  return String(value).replace(/-/g, '/');
}

function slugDecode(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export function postBySlugGet<T extends PostField>(
  slug: string,
  fields: T[] = [] as T[]
): Pick<Post, T> {
  // Route params can arrive still URL-encoded (e.g. `??` as `%3F%3F`).
  const realSlug = slugDecode(slug).replace(/\.md$/, '');
  const fullPath = postPathGet(realSlug);
  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const { data, content } = matter(fileContents);

  const items: Partial<Post> = {};

  // Ensure only the minimal needed data is exposed
  fields.forEach((field) => {
    if (field === 'slug') {
      items.slug = realSlug;
    }
    if (field === 'content') {
      items.content = content;
    }

    if (field === 'date' && data.date) {
      items.date = postDateNormalize(data.date) as Post['date'];
      return;
    }

    if (data[field]) {
      items[field] = data[field] as Post[typeof field];
    }
  });

  return items as Pick<Post, T>;
}

export function postsAllGet<T extends PostField>(fields: T[] = [] as T[]) {
  const slugs = postsAllSlugsGet();
  const items = slugs
    .map((slug) => postBySlugGet(slug, fields))
    // sort posts by date in descending order
    .sort((item, item2) => {
      const a = 'date' in item ? String(item.date) : '';
      const b = 'date' in item2 ? String(item2.date) : '';
      return a > b ? -1 : 1;
    });
  return items;
}

export function routeSlug(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}
