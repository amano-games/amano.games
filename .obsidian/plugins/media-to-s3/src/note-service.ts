import { App, TFile } from 'obsidian';

import { CONTENT_TYPE_BY_EXT, FALLBACK_CONTENT_TYPE } from './constants';
import {
  fileNameOf,
  findMediaEmbeds,
  isRemoteUrl,
  resolveLinkPath,
  type MediaEmbed,
} from './embeds';
import {
  resolveNoteConfig,
  type PluginSettings,
  type ReadyConfig,
} from './settings';
import type { S3Credentials, S3Driver } from './s3-driver';

export interface RunResult {
  uploaded: number;
  skipped: number;
  failed: number;
}

// Enough to overlap network round-trips without holding many large
// video buffers in memory at once.
const UPLOAD_CONCURRENCY = 3;

export class NoteService {
  private readonly app: App;
  private readonly getSettings: () => PluginSettings;
  private readonly driver: S3Driver;

  public constructor(
    app: App,
    getSettings: () => PluginSettings,
    driver: S3Driver
  ) {
    this.app = app;
    this.getSettings = getSettings;
    this.driver = driver;
  }

  public resolveConfig(file: TFile): ReadyConfig | null {
    const cache = this.app.metadataCache.getFileCache(file);

    return resolveNoteConfig(this.getSettings(), cache?.frontmatter);
  }

  // Upload local embeds and rewrite only those that succeed.
  // Empty path puts the file at the bucket root: PUT {bucket}/sampler.png
  //
  //   ![[sampler.png]]
  //        |
  //        v
  // PUT {endpoint}/{bucket}/{path}/sampler.png
  //        |
  //        v
  // ![sampler.png]({publicBaseUrl}/{path}/sampler.png)
  public async uploadAndReplace(
    file: TFile,
    config: ReadyConfig,
    auth: S3Credentials
  ): Promise<RunResult> {
    const source = await this.app.vault.read(file);
    const embeds = findMediaEmbeds(source);
    const uploads = new Map<string, Promise<EmbedResult>>();
    const outcomes = await mapLimit(embeds, UPLOAD_CONCURRENCY, (embed) => {
      return this.uploadEmbed(file, embed, config, auth, uploads);
    });
    const result: RunResult = {
      uploaded: 0,
      skipped: 0,
      failed: 0,
    };
    // Embeds are sorted by start, so the rewrite is a single forward pass.
    const parts: string[] = [];
    let cursor = 0;

    embeds.forEach((embed, index) => {
      const outcome = outcomes[index];

      switch (outcome?.kind) {
        case EmbedOutcome.Uploaded:
          parts.push(
            source.slice(cursor, embed.start),
            `![${embed.alt}](${outcome.url})`
          );
          cursor = embed.end;
          result.uploaded += 1;
          break;
        case EmbedOutcome.Skipped:
          result.skipped += 1;
          break;
        default:
          result.failed += 1;
      }
    });

    if (result.uploaded > 0) {
      parts.push(source.slice(cursor));
      await this.app.vault.modify(file, parts.join(''));
    }

    return result;
  }

  private async uploadEmbed(
    note: TFile,
    embed: MediaEmbed,
    config: ReadyConfig,
    auth: S3Credentials,
    uploads: Map<string, Promise<EmbedResult>>
  ): Promise<EmbedResult> {
    let outcome: Promise<EmbedResult> = Promise.resolve({
      kind: EmbedOutcome.Failed,
    });

    if (isRemoteUrl(embed.link)) {
      outcome = Promise.resolve({ kind: EmbedOutcome.Skipped });
    } else {
      const media = this.app.metadataCache.getFirstLinkpathDest(
        resolveLinkPath(embed.link),
        note.path
      );

      if (media instanceof TFile) {
        const objectKey = buildObjectKey(config.path, fileNameOf(media.name));
        const existing = uploads.get(objectKey);

        if (existing !== undefined) {
          outcome = existing;
        } else {
          outcome = this.uploadFile(media, objectKey, config, auth);
          uploads.set(objectKey, outcome);
        }
      }
    }

    return outcome;
  }

  private async uploadFile(
    media: TFile,
    objectKey: string,
    config: ReadyConfig,
    auth: S3Credentials
  ): Promise<EmbedResult> {
    let outcome: EmbedResult = { kind: EmbedOutcome.Failed };

    try {
      const bytes = await this.app.vault.readBinary(media);

      await this.driver.putObject(
        auth,
        {
          endpoint: config.endpoint,
          region: config.region,
          bucket: config.bucket,
          key: objectKey,
        },
        bytes,
        CONTENT_TYPE_BY_EXT[media.extension.toLowerCase()] ??
          FALLBACK_CONTENT_TYPE,
        config.visibility
      );

      outcome = {
        kind: EmbedOutcome.Uploaded,
        url: buildPublicUrl(config.publicBaseUrl, objectKey),
      };
    } catch (error) {
      console.error('media-to-s3 upload failed', media.path, error);
    }

    return outcome;
  }
}

enum EmbedOutcome {
  Uploaded,
  Skipped,
  Failed,
}

type EmbedResult =
  | { kind: EmbedOutcome.Uploaded; url: string }
  | { kind: EmbedOutcome.Skipped }
  | { kind: EmbedOutcome.Failed };

// Run `task` over `items` with at most `limit` in flight; results keep input order.
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;

  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index] as T);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker)
  );

  return results;
}

function buildObjectKey(path: string, fileName: string): string {
  const prefix = path.replace(/^\/+|\/+$/g, '');
  let key = fileName;

  if (prefix !== '') {
    key = `${prefix}/${fileName}`;
  }

  return key;
}

function buildPublicUrl(base: string, objectKey: string): string {
  const segments = objectKey
    .split('/')
    .filter((part) => part !== '')
    .map(encodeURIComponent);

  return `${base.replace(/\/+$/, '')}/${segments.join('/')}`;
}
