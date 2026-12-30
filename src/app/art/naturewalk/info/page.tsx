import type { Metadata } from 'next';
import Link from 'next/link';
import {
  GUIDE_AUDIO_SHADER,
  GUIDE_FLORA_TERRAIN,
  GUIDE_REALMS,
  GUIDE_WEATHER,
  GUIDE_WILDLIFE,
  type GuideRealm,
} from '@/lib/naturewalk/fieldGuide';
import { pageAlternates, socialMetadata } from '@/lib/site';
import './info.css';

const description =
  'Complete field guide to Nature Walk: all 29 biomes, botanical flora, 21+ wildlife species, 16 weather systems, generative music, and the mathematical equations driving the world.';

export const metadata: Metadata = {
  title: 'Nature Walk Field Guide',
  description,
  alternates: pageAlternates('/art/naturewalk/info'),
  ...socialMetadata(
    'Nature Walk Field Guide · Patrick Coleman',
    description,
    '/art/naturewalk/info',
  ),
};

const CLIMATE_GROUPS: GuideRealm['climate'][] = [
  'Forests & Groves',
  'Highlands, Ice & Stone',
  'Arid & Volcanic',
  'Wetlands & Rivers',
  'Coasts & Open Sea',
];

export default function NatureWalkInfoPage() {
  return (
    <main id="main-content" tabIndex={-1} className="nw-guide-main">
      <nav aria-label="Field guide navigation" className="nw-guide-nav">
        <div className="nw-guide-links">
          <Link href="/art/naturewalk" className="nw-guide-link">
            ← Enter Nature Walk
          </Link>
          <Link href="/art" className="nw-guide-link">
            ← All Art
          </Link>
        </div>
        <span>29 Realms · 21+ Species · 16 Weather States</span>
      </nav>

      <header className="nw-guide-header">
        <p className="eyebrow">Field Guide &amp; Mathematical Index</p>
        <h1 className="nw-guide-title">Nature Walk</h1>
        <p className="nw-guide-lead">
          An atlas of everything living inside the nocturnal 3D dithered
          multi-script ASCII world—every biome, plant, animal, weather system,
          musical algorithm, and the exact mathematical equations governing
          them.
        </p>

        <div className="nw-guide-toc">
          <a href="#realms">29 Realms</a>
          <a href="#flora">Flora &amp; Terrain</a>
          <a href="#wildlife">Wildlife</a>
          <a href="#weather">Weather</a>
          <a href="#audio-shader">Music &amp; ASCII Pipeline</a>
        </div>
      </header>

      <section id="realms" className="nw-guide-section">
        <h2 className="nw-guide-section-title">The 29 Realms</h2>
        <p className="nw-guide-section-sub">
          Each realm regenerates its place name and 3D relief map position on
          open, blending naturally across climate ecotones.
        </p>

        {CLIMATE_GROUPS.map((group) => {
          const realms = GUIDE_REALMS.filter((r) => r.climate === group);
          return (
            <div key={group}>
              <h3 className="nw-guide-group-title">
                {group} ({realms.length})
              </h3>
              <div className="nw-guide-grid">
                {realms.map((realm) => (
                  <article key={realm.id} className="nw-guide-card">
                    <div className="nw-guide-card-head">
                      <h4 className="nw-guide-card-name">
                        {realm.symbol} {realm.name}
                      </h4>
                      <span className="nw-guide-card-tag">
                        {realm.musicMode}
                      </span>
                    </div>
                    <p className="nw-guide-card-desc">{realm.description}</p>
                    <p className="nw-guide-meta">
                      <strong>Seen here:</strong> {realm.inhabitants}
                    </p>
                    <p className="nw-guide-meta">
                      <strong>Weather:</strong> {realm.weather}
                    </p>
                    <div className="nw-guide-eq">ƒ {realm.equation}</div>
                  </article>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <section id="flora" className="nw-guide-section">
        <h2 className="nw-guide-section-title">
          Botanical Flora &amp; Terrain Algorithms
        </h2>
        <p className="nw-guide-section-sub">
          Procedural plants, flowers, and landforms sculpted with classical
          botanical geometry and geomorphology equations.
        </p>
        <div className="nw-guide-grid">
          {GUIDE_FLORA_TERRAIN.map((item) => (
            <article key={item.name} className="nw-guide-card">
              <div className="nw-guide-card-head">
                <h3 className="nw-guide-card-name">{item.name}</h3>
                <span className="nw-guide-card-tag">{item.category}</span>
              </div>
              <p className="nw-guide-card-desc">{item.summary}</p>
              <p className="nw-guide-meta">
                <strong>Where:</strong> {item.locations}
              </p>
              <div className="nw-guide-eq">ƒ {item.equation}</div>
            </article>
          ))}
        </div>
      </section>

      <section id="wildlife" className="nw-guide-section">
        <h2 className="nw-guide-section-title">
          Wildlife &amp; Ecological Interactions
        </h2>
        <p className="nw-guide-section-sub">
          Every mammal, bird, bat, reptile, amphibian, marine creature, and
          insect with its biome habitat and biomechanical movement law.
        </p>
        <div className="nw-guide-grid">
          {GUIDE_WILDLIFE.map((item) => (
            <article key={item.name} className="nw-guide-card">
              <div className="nw-guide-card-head">
                <h3 className="nw-guide-card-name">{item.name}</h3>
                <span className="nw-guide-card-tag">{item.category}</span>
              </div>
              <p className="nw-guide-card-desc">{item.summary}</p>
              <p className="nw-guide-meta">
                <strong>Habitat:</strong> {item.locations}
              </p>
              <div className="nw-guide-eq">ƒ {item.equation}</div>
            </article>
          ))}
        </div>
      </section>

      <section id="weather" className="nw-guide-section">
        <h2 className="nw-guide-section-title">
          Weather &amp; Atmospheric Physics
        </h2>
        <p className="nw-guide-section-sub">
          Driven by a biome-gated Continuous-Time Markov Chain (CTMC) and shared
          Ornstein-Uhlenbeck stochastic wind gusts.
        </p>
        <div className="nw-guide-grid">
          {GUIDE_WEATHER.map((item) => (
            <article key={item.name} className="nw-guide-card">
              <div className="nw-guide-card-head">
                <h3 className="nw-guide-card-name">{item.name}</h3>
                <span className="nw-guide-card-tag">{item.category}</span>
              </div>
              <p className="nw-guide-card-desc">{item.summary}</p>
              <p className="nw-guide-meta">
                <strong>Biomes:</strong> {item.locations}
              </p>
              <div className="nw-guide-eq">ƒ {item.equation}</div>
            </article>
          ))}
        </div>
      </section>

      <section id="audio-shader" className="nw-guide-section">
        <h2 className="nw-guide-section-title">
          Generative Music &amp; ASCII Shader Pipeline
        </h2>
        <p className="nw-guide-section-sub">
          Web Audio procedural synthesis and 3-pass Half-Float HDR WebGL
          dithered multi-script rendering.
        </p>
        <div className="nw-guide-grid">
          {GUIDE_AUDIO_SHADER.map((item) => (
            <article key={item.name} className="nw-guide-card">
              <div className="nw-guide-card-head">
                <h3 className="nw-guide-card-name">{item.name}</h3>
                <span className="nw-guide-card-tag">{item.category}</span>
              </div>
              <p className="nw-guide-card-desc">{item.summary}</p>
              <p className="nw-guide-meta">
                <strong>Scope:</strong> {item.locations}
              </p>
              <div className="nw-guide-eq">ƒ {item.equation}</div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
