export const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  m4v: 'video/x-m4v',
};

export const MEDIA_EXTENSIONS = new Set(Object.keys(CONTENT_TYPE_BY_EXT));

export const FALLBACK_CONTENT_TYPE = 'application/octet-stream';

export enum Visibility {
  Public = 'public',
  Private = 'private',
}

export const ACL_BY_VISIBILITY: Record<Visibility, string> = {
  [Visibility.Public]: 'public-read',
  [Visibility.Private]: 'private',
};

export const S3_SERVICE = 's3';

export const AWS_ALGORITHM = 'AWS4-HMAC-SHA256';

export const AWS_REQUEST = 'aws4_request';

export const COMMAND_ID = 'upload-and-replace-media';

export const COMMAND_NAME = 'Upload and replace images and videos';

// Credentials are never in this list.
export const FRONTMATTER_KEY = {
  path: 's3_path',
  bucket: 's3_bucket',
  region: 's3_region',
  endpoint: 's3_endpoint',
  publicBaseUrl: 's3_public_base_url',
  visibility: 's3_visibility',
} as const;
