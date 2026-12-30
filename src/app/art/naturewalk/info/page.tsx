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
    <main id="main-content" tabIndex={-1} className="nw-ledger">
      <nav aria-label="Field guide navigation" className="nw-ledger-bar">
        <div className="nw-ledger-bar-left">
          <span>● NATURE WALK · FIELD LEDGER</span>
          <span className="nw-ledger-bar-meta">
            · 29 REALMS · 21+ SPECIES · 16 WEATHER
          </span>
        </div>
        <div className="nw-ledger-bar-right">
          <Link href="/art/naturewalk" className="nw-ledger-cmd">
            [ WALK ]
          </Link>
          <Link href="/art" className="nw-ledger-cmd">
            [ ART ]
          </Link>
        </div>
      </nav>

      <div className="nw-ledger-body">
        <header className="nw-ledger-head">
          <pre className="nw-ledger-motif" aria-hidden="true">
            {'· : ~ ░ ▒ 山 川 木 雨 雪 火 ✦ ◌ ≋ ▲ ƒ'}
          </pre>
          <h1 className="nw-ledger-title">NATURE WALK — FIELD LEDGER</h1>
          <p className="nw-ledger-lead">
            Catalog of the nocturnal 3D dithered multi-script ASCII world: every
            biome, tree, flower, animal, weather process, musical rule, and
            governing equation.
          </p>
          <nav aria-label="Sections" className="nw-ledger-toc">
            <a href="#realms">[ 01 REALMS ]</a>
            <a href="#flora">[ 02 FLORA ]</a>
            <a href="#wildlife">[ 03 WILDLIFE ]</a>
            <a href="#weather">[ 04 WEATHER ]</a>
            <a href="#audio-shader">[ 05 MUSIC &amp; SHADER ]</a>
          </nav>
        </header>

        <section id="realms" className="nw-ledger-sec">
          <h2 className="nw-ledger-sec-title">┌─── 01 · THE 29 REALMS</h2>
          <p className="nw-ledger-sec-sub">
            Place names and 3D relief positions regenerate on each map open,
            blending across climate ecotones.
          </p>

          {CLIMATE_GROUPS.map((group) => {
            const realms = GUIDE_REALMS.filter((r) => r.climate === group);
            return (
              <div key={group} className="nw-ledger-group">
                <h3 className="nw-ledger-group-title">
                  ├── {group} ({realms.length})
                </h3>
                <div className="nw-ledger-list">
                  {realms.map((realm) => {
                    const accent = ACCENT_BY_ID.get(realm.id) ?? '#a6cbb8';
                    return (
                      <article key={realm.id} className="nw-ledger-row">
                        <div className="nw-ledger-row-head">
                          <h4 className="nw-ledger-row-name">
                            <span style={{ color: accent }}>
                              {realm.symbol}
                            </span>{' '}
                            {realm.name}
                          </h4>
                          <span className="nw-ledger-row-tag">
                            ♪ {realm.musicMode}
                          </span>
                        </div>
                        <p className="nw-ledger-row-desc">
                          {realm.description}
                        </p>
                        <p className="nw-ledger-row-meta">
                          <span>SEEN:</span> {realm.inhabitants}
                        </p>
                        <p className="nw-ledger-row-meta">
                          <span>WEATHER:</span> {realm.weather}
                        </p>
                        <div className="nw-ledger-eq">ƒ {realm.equation}</div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        <section id="flora" className="nw-ledger-sec">
          <h2 className="nw-ledger-sec-title">
            ┌─── 02 · BOTANICAL FLORA &amp; TERRAIN
          </h2>
          <p className="nw-ledger-sec-sub">
            Procedural trees, flowers, and landforms built with botanical
            geometry and geomorphology equations.
          </p>
          <div className="nw-ledger-list">
            {GUIDE_FLORA_TERRAIN.map((item) => (
              <article key={item.name} className="nw-ledger-row">
                <div className="nw-ledger-row-head">
                  <h3 className="nw-ledger-row-name">{item.name}</h3>
                  <span className="nw-ledger-row-tag">{item.category}</span>
                </div>
                <p className="nw-ledger-row-desc">{item.summary}</p>
                <p className="nw-ledger-row-meta">
                  <span>WHERE:</span> {item.locations}
                </p>
                <div className="nw-ledger-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="wildlife" className="nw-ledger-sec">
          <h2 className="nw-ledger-sec-title">
            ┌─── 03 · WILDLIFE &amp; INTERACTIONS
          </h2>
          <p className="nw-ledger-sec-sub">
            Mammals, birds, bats, reptiles, amphibians, marine life, and insects
            with biome habitats and biomechanical movement laws.
          </p>
          <div className="nw-ledger-list">
            {GUIDE_WILDLIFE.map((item) => (
              <article key={item.name} className="nw-ledger-row">
                <div className="nw-ledger-row-head">
                  <h3 className="nw-ledger-row-name">{item.name}</h3>
                  <span className="nw-ledger-row-tag">{item.category}</span>
                </div>
                <p className="nw-ledger-row-desc">{item.summary}</p>
                <p className="nw-ledger-row-meta">
                  <span>HABITAT:</span> {item.locations}
                </p>
                <div className="nw-ledger-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="weather" className="nw-ledger-sec">
          <h2 className="nw-ledger-sec-title">
            ┌─── 04 · WEATHER &amp; ATMOSPHERIC PHYSICS
          </h2>
          <p className="nw-ledger-sec-sub">
            Biome-gated Continuous-Time Markov Chain (CTMC) and shared
            Ornstein-Uhlenbeck wind gusts.
          </p>
          <div className="nw-ledger-list">
            {GUIDE_WEATHER.map((item) => (
              <article key={item.name} className="nw-ledger-row">
                <div className="nw-ledger-row-head">
                  <h3 className="nw-ledger-row-name">{item.name}</h3>
                  <span className="nw-ledger-row-tag">{item.category}</span>
                </div>
                <p className="nw-ledger-row-desc">{item.summary}</p>
                <p className="nw-ledger-row-meta">
                  <span>BIOMES:</span> {item.locations}
                </p>
                <div className="nw-ledger-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <section id="audio-shader" className="nw-ledger-sec">
          <h2 className="nw-ledger-sec-title">
            ┌─── 05 · GENERATIVE MUSIC &amp; ASCII PIPELINE
          </h2>
          <p className="nw-ledger-sec-sub">
            Web Audio procedural synthesis and 3-pass Half-Float HDR WebGL
            dithered multi-script rendering.
          </p>
          <div className="nw-ledger-list">
            {GUIDE_AUDIO_SHADER.map((item) => (
              <article key={item.name} className="nw-ledger-row">
                <div className="nw-ledger-row-head">
                  <h3 className="nw-ledger-row-name">{item.name}</h3>
                  <span className="nw-ledger-row-tag">{item.category}</span>
                </div>
                <p className="nw-ledger-row-desc">{item.summary}</p>
                <p className="nw-ledger-row-meta">
                  <span>SCOPE:</span> {item.locations}
                </p>
                <div className="nw-ledger-eq">ƒ {item.equation}</div>
              </article>
            ))}
          </div>
        </section>

        <footer className="nw-ledger-foot">
          <Link href="/art/naturewalk" className="nw-ledger-cmd">
            [ RETURN TO NATURE WALK ]
          </Link>
        </footer>
      </div>
    </main>
  );
}
