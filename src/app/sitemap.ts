import type { MetadataRoute } from 'next';
import { getArtEntries } from '@/lib/art';
import { getTranslations } from '@/lib/translations';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    '/',
    '/translations',
    ...getTranslations().map((entry) => `/translations/${entry.slug}`),
    '/art',
    ...getArtEntries().map((entry) => `/art/${entry.slug}`),
    '/art/naturewalk/info',
  ].map((pathname) => ({
    url: `https://pscoleman.me${pathname}`,
  }));
}
