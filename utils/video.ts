const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v'];

export function getIsVideoUrl(src?: string | null) {
  if (!src) return false;
  const [path] = src.split(/[?#]/);
  const ext = path.split('.').pop()?.toLowerCase();
  return !!ext && VIDEO_EXTENSIONS.includes(ext);
}
