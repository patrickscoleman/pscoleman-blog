import type { Metadata } from 'next';
import Link from 'next/link';
import { Arrow } from '@/components/arrow';
import { getArtEntries } from '@/lib/art';
import { pageAlternates, socialMetadata } from '@/lib/site';

const description =
  'Interactive generative art and visual experiments by Patrick Coleman.';

export const metadata: Metadata = {
  title: 'Art',
  description,
  alternates: pageAlternates('/art'),
  ...socialMetadata('Art · Patrick Coleman', description, '/art'),
};

export default function ArtPage() {
  const works = getArtEntries();
  return (
    <main id="main-content" tabIndex={-1} className="index-main">
      <p className="eyebrow">Generative / Interactive</p>
      <h1 className="index-title">Art</h1>
      <ol className="translation-list">
        {works.map((work, index) => (
          <li key={work.slug}>
            <Link className="translation-row" href={`/art/${work.slug}`}>
              <span className="translation-number" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="translation-title-group">
                <span className="translation-title">{work.title}</span>
                <span className="translation-author">{work.subtitle}</span>
              </span>
              <span className="translation-language">
                {work.medium}
                <span className="translation-form">{work.year}</span>
              </span>
              <Arrow />
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
