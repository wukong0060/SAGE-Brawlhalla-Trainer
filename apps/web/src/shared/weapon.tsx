import { useState } from 'react';
import { WEAPON_ICON_IDS, getWeapon } from '@sage-forge/content';

/**
 * URL of a bundled weapon icon. Only weapon ids in WEAPON_ICON_IDS have an
 * icon file; anything else (authored roster tags the API does not confirm)
 * falls back to the name's initial in a tile.
 */
export function weaponIconSrc(id: string): string {
  return `${import.meta.env.BASE_URL}weapons/${id}.png`;
}

/** Official in-game weapon glyph on its dark tile, with a letter fallback. */
export function WeaponIcon({ id, name, size = 20 }: { id: string; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const hasIcon = (WEAPON_ICON_IDS as readonly string[]).includes(id);
  if (failed || !hasIcon) {
    return (
      <span
        className="weapon-icon weapon-icon-fallback"
        style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.55)) }}
        aria-hidden="true"
      >
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      className="weapon-icon"
      src={weaponIconSrc(id)}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

/**
 * A legend's weapon pair as icon + name tags, e.g. [icon] Sword  [icon] Hammer.
 * Weapons are roster tags only; no usage instructions are attached.
 */
export function WeaponList({ ids, size = 20 }: { ids: readonly string[]; size?: number }) {
  return (
    <span className="weapon-list">
      {ids.map((id) => {
        const name = getWeapon(id)?.name ?? id;
        return (
          <span key={id} className="weapon-tag">
            <WeaponIcon id={id} name={name} size={size} />
            <span>{name}</span>
          </span>
        );
      })}
    </span>
  );
}

/** Provenance note shown in the Library roster card. */
export const WEAPON_ICON_NOTE =
  'Weapon icons are the official in-game glyphs from the Brawlhalla Wiki (Fandom), bundled with the app. Brawlhalla art © Blue Mammoth Games.';
