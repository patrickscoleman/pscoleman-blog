import type { Metadata } from 'next';
import { NatureWalkCanvas } from '@/components/naturewalk/NatureWalkCanvas';
import { pageAlternates, socialMetadata } from '@/lib/site';
import './naturewalk.css';

const description =
  'Nature Walk — an interactive nocturnal 3D dithered multi-script ASCII walkthrough across 29 mathematically generated biomes with generative ambient sound.';

export const metadata: Metadata = {
  title: 'Nature Walk · Art',
  description,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Nature Walk',
  },
  alternates: pageAlternates('/art/naturewalk'),
  ...socialMetadata(
    'Nature Walk · Patrick Coleman',
    description,
    '/art/naturewalk',
  ),
};

export default function NatureWalkPage() {
  return <NatureWalkCanvas />;
}
