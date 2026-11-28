/**
 * Two-way sync: read the remote file, merge it with this device's progress,
 * write the result back. If another device wrote in between, start over.
 */
import type { ProgressState } from '../srs/state';
import { ConflictError, type RemoteStore } from './github';
import { mergeStates, sharedPart } from './merge';
import { migrate } from './storage';

const MAX_ATTEMPTS = 4;

export interface SyncResult {
  state: ProgressState;
  /** True if the remote file was written. */
  uploaded: boolean;
}

export async function syncWith(remote: RemoteStore, local: ProgressState): Promise<SyncResult> {
  for (let attempt = 1; ; attempt++) {
    const file = await remote.read();
    const remoteState = file ? migrate({ ...JSON.parse(file.json), deviceId: local.deviceId }) : null;
    const merged = remoteState ? mergeStates(local, remoteState) : local;
    const json = JSON.stringify(sharedPart(merged));
    if (file && remoteState && json === JSON.stringify(sharedPart(remoteState))) {
      return { state: merged, uploaded: false }; // remote already has everything
    }
    try {
      await remote.write(json, file ? file.version : null);
      return { state: merged, uploaded: true };
    } catch (e) {
      if (e instanceof ConflictError && attempt < MAX_ATTEMPTS) continue;
      throw e;
    }
  }
}
