export interface ArtEntry {
  slug: string;
  title: string;
  subtitle: string;
  medium: string;
  year: string;
  description: string;
}

const artEntries: ArtEntry[] = [
  {
    slug: 'naturewalk',
    title: 'Nature Walk',
    subtitle: 'Quiet Woods — 29-Biome Dithered ASCII World',
    medium: 'WebGL / Three.js',
    year: '2026',
    description:
      'An interactive nocturnal 3D dithered multi-script ASCII walkthrough across 29 mathematically generated biomes with generative ambient music, haiku fragments, and a 3D relief chart.',
  },
];

export function getArtEntries(): ArtEntry[] {
  return artEntries;
}

export function getArtEntry(slug: string): ArtEntry | undefined {
  return artEntries.find((entry) => entry.slug === slug);
}
