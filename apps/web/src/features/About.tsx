import {
  APP_NAME,
  APP_VERSION,
  BRAWLHALLA_ATTRIBUTION,
  BRAWLHALLA_DOCS_URL,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isSafeExternalUrl,
} from '@sage-forge/core';
import { BOT_TIERS, CONTENT_VERSION, DRILLS, FILE_TYPES, GUIDE_DIRECTORY, GUIDES, LEGENDS, LIBRARY, WEAPONS } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, FoldCard, Pill, Stat } from '../shared/ui';

/**
 * About page: the build details that used to sit in Settings, plus the single
 * plain-language list of what this build does not do. Limits are stated here
 * and in Help only — working screens stay free of disclaimers.
 */
export function About({ go }: { go: Go }) {
  const { state, persistent } = useForge();

  return (
    <div className="bento view-enter">
      <Card hero className="span-12" eyebrow="About" title={`${APP_NAME} ${APP_VERSION}`}>
        <p className="small" style={{ color: 'var(--text-2)', maxWidth: '78ch' }}>
          A local-first Brawlhalla practice and review trainer: plan sessions, run drills, debrief events, keep a replay log and look up players,
          ladders and power rankings when you ask it to. No account, no cloud sync and no analytics.
        </p>
        <div className="row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
          <Button variant="ghost" size="sm" onClick={() => go('help')}>
            Open Help
          </Button>
          <Button variant="quiet" size="sm" onClick={() => go('help', 'help-data')}>
            Where your data lives
          </Button>
          <Button variant="quiet" size="sm" onClick={() => go('help', 'help-planned')}>
            What is planned
          </Button>
          <Button variant="quiet" size="sm" onClick={() => go('settings')}>
            Settings
          </Button>
        </div>
      </Card>

      <FoldCard
        className="span-6"
        eyebrow="About this build"
        title="Storage and content"
        summary="Where your data lives, how it is stored and what the content versions mean."
      >
        <ul className="list">
          <li className="item">
            <div className="item-main">
              <div className="item-title" style={{ fontSize: 14 }}>
                Storage
              </div>
              <div className="small muted">
                {persistent
                  ? 'Saved in this app’s local storage on this device.'
                  : 'Local storage is unavailable here, so data lasts only until this window closes. Export a backup before closing.'}{' '}
                Key: <span className="mono">{STORAGE_KEY}</span> · schema v{state.schemaVersion}
                {state.schemaVersion !== SCHEMA_VERSION ? ` (this build expects v${SCHEMA_VERSION})` : ''}
              </div>
            </div>
            <Pill tone={persistent ? 'good' : 'danger'}>{persistent ? 'Persistent' : 'In memory only'}</Pill>
          </li>
          <li className="item">
            <div className="item-main">
              <div className="item-title" style={{ fontSize: 14 }}>
                Content
              </div>
              <div className="small muted">
                Version {CONTENT_VERSION}. Guides, drills, legends and weapons are bundled with the app. Only the legend roster and tracker answers can
                be fetched from the API, when you press the matching button.
              </div>
            </div>
            <Pill>Offline</Pill>
          </li>
        </ul>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="About this build"
        title="What this build does not do"
        summary="No account, no cloud, no telemetry, no game inputs — the boundaries by design."
      >
        <ul className="list about-limits">
          <li className="item">
            <div className="item-main">No account, no cloud sync, no analytics and no background network. Forge only goes online when you start a stats sync, a legend roster refresh, or a tracker lookup (player ID lookup, tracked player stats, ladder fetch).</div>
          </li>
          <li className="item">
            <div className="item-main">It does not read or decode <span className="mono">.bhreplay</span> or <span className="mono">.replay</span> files. Replays are stored as a log you keep (file name, notes, timestamps).</div>
          </li>
          <li className="item">
            <div className="item-main">It does not include weapon-use instructions. Weapons appear only as roster tags that describe a legend’s loadout.</div>
          </li>
          <li className="item">
            <div className="item-main">It does not give legend-specific drill text or claim frame data. Every drill is generic and every recovery tip is a general habit.</div>
          </li>
          <li className="item">
            <div className="item-main">It does not connect to Brawlhalla, Steam, console or Ubisoft accounts, and nothing you enter is sent anywhere except the public stats requests you start.</div>
          </li>
        </ul>
      </FoldCard>

      <FoldCard className="span-6" eyebrow="Contents" title="What is inside this build" summary="Drills, legends, weapons and content versions in this build.">
        <div className="stat-grid">
          <Stat label="Drills" value={DRILLS.length} hint={`${CONTENT_VERSION}`} />
          <Stat label="Legends" value={LEGENDS.length} hint="roster tags only" />
          <Stat label="Weapons (as tags)" value={WEAPONS.length} />
          <Stat label="Bot tiers" value={BOT_TIERS.length} />
          <Stat label="Guides" value={GUIDES.length} />
          <Stat label="Library entries" value={LIBRARY.length} />
          <Stat label="Directory links" value={GUIDE_DIRECTORY.length} hint="links only" />
          <Stat label="Replay file types" value={FILE_TYPES.length} />
          <Stat label="Tracked players" value={state.trackedPlayers.length} hint="on this device" />
        </div>
      </FoldCard>

      <FoldCard className="span-6" eyebrow="Credits & provenance" title="Where the numbers come from" summary="Bundled authored content, the Brawlhalla API and attribution.">
        <p className="small muted" style={{ marginBottom: 10 }}>
          Guides, drills and the roster are written for SAGE FORGE and bundled offline with this build. Brawlhalla stats, player lookups, legend stats and
          leaderboards come from the public Brawlhalla v1 Developer API, and only after you press a button.
        </p>
        <p className="small muted" style={{ marginBottom: 12 }}>
          {BRAWLHALLA_ATTRIBUTION}
        </p>
        {isSafeExternalUrl(BRAWLHALLA_DOCS_URL) && (
          <a className="small" href={BRAWLHALLA_DOCS_URL} target="_blank" rel="noreferrer noopener">
            Brawlhalla Developer API docs
          </a>
        )}
      </FoldCard>

      <p className="small muted span-12">
        Version details, the storage schema and the list of limits live on this page. How the trainer works and how each screen fits together is
        explained in Help.
      </p>
    </div>
  );
}
