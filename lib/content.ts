import fs from 'fs';
import { join } from 'path';
import matter from 'gray-matter';

import { isEnoent } from 'lib/api';
import type { Game } from 'types/game';
import type { Manita } from 'types/manita';
import type { Presskit, PresskitField } from 'types/presskit';

const gamesDirectory = join(process.cwd(), 'notes', '_games');
const manitasDirectory = join(process.cwd(), 'notes', '_content', 'manitas');
const contentDirectory = join(process.cwd(), 'notes', '_content', 'site');

function readMarkdown(path: string) {
  return matter(fs.readFileSync(path, 'utf8'));
}

function byOrder(a: { order?: number }, b: { order?: number }) {
  return (a.order ?? Infinity) - (b.order ?? Infinity);
}

export async function getGames(): Promise<Game[]> {
  return fs
    .readdirSync(gamesDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const { data, content } = readMarkdown(
        join(gamesDirectory, entry.name, 'index.md')
      );
      return {
        ...data,
        slug: entry.name,
        description: content.trim(),
      } as Game;
    })
    .sort(byOrder);
}

export async function getManitas(): Promise<Manita[]> {
  return fs
    .readdirSync(manitasDirectory)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const { data, content } = readMarkdown(join(manitasDirectory, file));
      return { ...data, description: content.trim() } as Manita;
    })
    .sort(byOrder);
}

export async function getAboutUs(): Promise<string> {
  return readMarkdown(join(contentDirectory, 'about-us.md')).content.trim();
}

export function presskitBySlugGet<T extends PresskitField>(
  slug: string,
  fields: T[] = [] as T[]
): Pick<Presskit, T> {
  const { data, content } = readMarkdown(
    join(gamesDirectory, slug, 'presskit.md')
  );

  const items: Partial<Presskit> = {};

  // Ensure only the minimal needed data is exposed
  fields.forEach((field) => {
    if (field === 'slug') {
      items.slug = slug;
    }
    if (field === 'content') {
      items.content = content;
    }

    if (data[field]) {
      items[field] = data[field] as Presskit[typeof field];
    }
  });

  return items as Pick<Presskit, T>;
}

export async function getChangelog(slug: string): Promise<string | null> {
  try {
    return readMarkdown(
      join(gamesDirectory, slug, 'changelog.md')
    ).content.trim();
  } catch (error) {
    if (isEnoent(error)) return null;
    throw error;
  }
}
