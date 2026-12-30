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
import { ZONE_LIST } from '@/lib/naturewalk/types';
import { pageAlternates, socialMetadata } from '@/lib/site';
import './info.css';

const description =
  'Complete field guide to Nature Walk: all 29 biomes, botanical flora, 21+ wildlife species, 16 weather systems, generative music, and the mathematical equations driving the world.';

export const metadata: Metadata = {
  title: 'Nature Walk Field Guide',
  description,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Nature Walk · Field Guide',
  },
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

const ACCENT_BY_ID = new Map<string, string>(
  ZONE_LIST.map((zone) => [zone.id, zone.mapColorAccent]),
);

export default function NatureWalkInfoPage() {
  return (
    <main id="main-content" tabIndex={-1} className="nw-guide-stage">
      <nav aria-label="Field guide HUD" className="nw-guide-hud">
        <div className="nw-guide-hud-left">
          <span className="nw-guide-hud-title">
            <span className="nw-guide-beacon" aria-hidden="true">
              ●
            </span>{' '}
            NATURE WALK · FIELD GUIDE
          </span>
          <span className="nw-guide-hud-meta">
            29 REALMS · 21+ SPECIES · 16 WEATHER STATES
          </span>
        </div>
        <div className="nw-guide-hud-actions">
          <Link href="/art/naturewalk" className="nw-guide-hud-btn">
            [ WALK ]
          </Link>
          <Link href="/art" className="nw-guide-hud-btn">
            [ ART ]
          </Link>
        </div>
      </nav>

      <div className="nw-guide-shell">
        <header className="nw-guide-header">
          <div className="nw-guide-glyphs" aria-hidden="true">
            · : ~ ░ ▒ 山 川 木 雨 雪 火 ✦ ◌ ≋ ▲ ƒ
          </div>
          <p className="nw-guide-kicker">
            &gt; CODEX.INDEX · PROCEDURAL ECOLOGY &amp; EQUATIONS
          </p>
          <h1 className="nw-guide-title">NATURE WALK</h1>
          <p className="nw-guide-lead">
            Field manual for the nocturnal 3D dithered multi-script ASCII
            walkthrough—every biome, botanical species, animal, weather system,
            generative musical algorithm, and the exact mathematical equations
            shaping the world.
          </p>

          <nav aria-label="Sections" className="nw-guide-toc">
            <a href="#realms">[ 01 REALMS ]</a>
            <a href="#flora">[ 02 FLORA ]</a>
            <a href="#wildlife">[ 03 WILDLIFE ]</a>
            <a href="#weather">[ 04 WEATHER ]</a>
            <a href="#audio-shader">[ 05 MUSIC &amp; SHADER ]</a>
          </nav>
        </header>

        <section id="realms" className="nw-guide-section">
          <div className="nw-guide-section-head">
            <h2 className="nw-guide-section-title">01 · THE 29 REALMS</h2>
            <p className="nw-guide-section-sub">
              Each realm regenerates its place name and 3D relief map position
              on open, blending across climate ecotones.
            </p>
          </div>

          {CLIMATE_GROUPS.map((group) => {
            const realms = GUIDE_REALMS.filter((r) => r.climate === group);
            return (
              <div key={group} className="nw-guide-group">
                <h3 className="nw-guide-group-title">
                  ─── {group} [{realms.length}]
                </h3>
                <div className="nw-guide-grid">
                  {realms.map((realm) => {
                    const accent = ACCENT_BY_ID.get(realm.id) ?? '#9be8c4';
                    return (
                      <article
                        key={realm.id}
                        className="nw-guide-entry"
                        style={{ borderLeftColor: accent }}
                      >
                        <div className="nw-guide-entry-head">
                          <h4 className="nw-guide-entry-name">
                            <span
                              className="nw-guide-entry-sym"
                              style={{ color: accent }}
                            >
                              {realm.symbol}
                            </span>
                            {realm.name}
                          </h4>
                          <span className="nw-guide-entry-tag">
                            ♪ {realm.musicMode}
                          </span>
                        </div>
                        <p className="nw-guide-entry-desc">
                          {realm.description}
                        </p>
                        <p className="nw-guide-meta">
                          <span className="nw-guide-meta-key">SEEN</span>{' '}
                          {realm.inhabitants}
                        </p>
                        <p className="nw-guide-meta">
                          <span className="nw-guide-meta-key">WEATHER</span>{' '}
                          {realm.weather}
                        </p>
                        <div className="nw-guide-eq">ƒ {realm.equation}</div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        <section id="flora" className="nw-guide-section">
          <div className="nw-guide-section-head">
            <h2 className="nw-guide-section-title">
              02 · BOTANICAL FLORA &amp; TERRAIN
            </h2>
            <p className="nw-guide-section-sub">
              Procedural plants, flowers, and landforms sculpted with botanical
              geometry and geomorphology equations.
            </p>
          </div>
          <div className="nw-guide-grid">
            {GUIDE_FLORA_TERRAIN.map((item) => (
              <article key={item.name} className="nw-guide-entry">
                <div className="nw-guide-entry-head">
                  <h3 className="nw-guide-entry-name">{item.name}</h3>
                  <span className="nw-guide-entry-tag">{item.category}</span>
                </div>
                <p className="nw-guide-entry-desc">{item.summary}</p>
                <p className="nw-guide-meta">
                  <span className="nw-guide-meta-key">WHERE</span>{' '}
                  {item.locations}
                </p>
                <div className="nw-guide-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="wildlife" className="nw-guide-section">
          <div className="nw-guide-section-head">
            <h2 className="nw-guide-section-title">
              03 · WILDLIFE &amp; INTERACTIONS
            </h2>
            <p className="nw-guide-section-sub">
              Every mammal, bird, bat, reptile, amphibian, marine creature, and
              insect with its biome habitat and biomechanical movement law.
            </p>
          </div>
          <div className="nw-guide-grid">
            {GUIDE_WILDLIFE.map((item) => (
              <article key={item.name} className="nw-guide-entry">
                <div className="nw-guide-entry-head">
                  <h3 className="nw-guide-entry-name">{item.name}</h3>
                  <span className="nw-guide-entry-tag">{item.category}</span>
                </div>
                <p className="nw-guide-entry-desc">{item.summary}</p>
                <p className="nw-guide-meta">
                  <span className="nw-guide-meta-key">HABITAT</span>{' '}
                  {item.locations}
                </p>
                <div className="nw-guide-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="weather" className="nw-guide-section">
          <div className="nw-guide-section-head">
            <h2 className="nw-guide-section-title">
              04 · WEATHER &amp; ATMOSPHERIC PHYSICS
            </h2>
            <p className="nw-guide-section-sub">
              Driven by a biome-gated Continuous-Time Markov Chain (CTMC) and
              shared Ornstein-Uhlenbeck stochastic wind gusts.
            </p>
          </div>
          <div className="nw-guide-grid">
            {GUIDE_WEATHER.map((item) => (
              <article key={item.name} className="nw-guide-entry">
                <div className="nw-guide-entry-head">
                  <h3 className="nw-guide-entry-name">{item.name}</h3>
                  <span className="nw-guide-entry-tag">{item.category}</span>
                </div>
                <p className="nw-guide-entry-desc">{item.summary}</p>
                <p className="nw-guide-meta">
                  <span className="nw-guide-meta-key">BIOMES</span>{' '}
                  {item.locations}
                </p>
                <div className="nw-guide-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="audio-shader" className="nw-guide-section">
          <div className="nw-guide-section-head">
            <h2 className="nw-guide-section-title">
              05 · GENERATIVE MUSIC &amp; ASCII PIPELINE
            </h2>
            <p className="nw-guide-section-sub">
              Web Audio procedural synthesis and 3-pass Half-Float HDR WebGL
              dithered multi-script rendering.
            </p>
          </div>
          <div className="nw-guide-grid">
            {GUIDE_AUDIO_SHADER.map((item) => (
              <article key={item.name} className="nw-guide-entry">
                <div className="nw-guide-entry-head">
                  <h3 className="nw-guide-entry-name">{item.name}</h3>
                  <span className="nw-guide-entry-tag">{item.category}</span>
                </div>
                <p className="nw-guide-entry-desc">{item.summary}</p>
                <p className="nw-guide-meta">
                  <span className="nw-guide-meta-key">SCOPE</span>{' '}
                  {item.locations}
                </p>
                <div className="nw-guide-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <footer className="nw-guide-footer">
          <Link href="/art/naturewalk" className="nw-guide-hud-btn">
            [ RETURN TO NATURE WALK ]
          </Link>
        </footer>
      </div>
    </main>
  );
}
