/**
 * Merging the progress of two devices, so neither overwrites the other's work.
 *
 * - Each card: keep the state with the newer last review.
 * - Review log: only grows; entries from both sides are combined by review ID.
 * - Settings: keep the version that was changed most recently.
 * - Lessons seen: combined.
 */
import type { ProgressState, ReviewEntry, StoredCard } from '../srs/state';

function newer(a: StoredCard | undefined, b: StoredCard | undefined): StoredCard | undefined {
  if (!a) return b;
  if (!b) return a;
  const ta = a.last_review ?? '';
  const tb = b.last_review ?? '';
  return tb > ta ? b : a;
}

export function mergeStates(local: ProgressState, remote: ProgressState): ProgressState {
  const cards: Record<string, StoredCard> = {};
  for (const id of new Set([...Object.keys(local.cards), ...Object.keys(remote.cards)])) {
    cards[id] = newer(local.cards[id], remote.cards[id])!;
  }

  const byId = new Map<string, ReviewEntry>();
  for (const r of remote.reviews) byId.set(r.id, r);
  for (const r of local.reviews) byId.set(r.id, r); // same ID: this device's copy wins
  const reviews = [...byId.values()].sort((a, b) => (a.at === b.at ? a.id.localeCompare(b.id) : a.at.localeCompare(b.at)));

  const settings = remote.settings.updatedAt > local.settings.updatedAt ? remote.settings : local.settings;

  return {
    schemaVersion: Math.max(local.schemaVersion, remote.schemaVersion),
    deviceId: local.deviceId,
    cards,
    reviews,
    settings,
    lessonsSeen: [...new Set([...local.lessonsSeen, ...remote.lessonsSeen])],
  };
}

/** The part of the state that is shared between devices (the device ID stays on each device). */
export function sharedPart(s: ProgressState): Omit<ProgressState, 'deviceId'> {
  const { deviceId: _deviceId, ...rest } = s;
  return rest;
}
