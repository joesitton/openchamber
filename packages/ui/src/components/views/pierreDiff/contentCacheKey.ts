import { hash32 } from '@/lib/hash32';

export function makeContentCacheKey(contents: string): string {
  const sample = contents.length > 400
    ? `${contents.slice(0, 200)}${contents.slice(-200)}`
    : contents;
  return `${contents.length}:${hash32(sample).toString(16)}`;
}
