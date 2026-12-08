# Progression and save repair

## User operation

- The mode menu shows **Continue Day** for a saved Resort session, or **Continue Run** for Free Roam/Slalom. It also shows the resort and in-game clock. Starting a new run replaces the resumable run; already-earned permanent progress remains.
- Automatic checkpoints run every **5 seconds** while a run is active. The periodic capture uses `requestIdleCallback` when available, with a **2-second timeout**; otherwise it uses a queued callback.
- Passport changes, mission acceptance/step changes/objective pickups, abandonment, travel and new-run creation request a save after the current JavaScript event completes. This keeps the wallet, inventory and mission state in one consistent snapshot. Successful gear/snack purchases require a durable write before reporting success.
- Returning to the mode menu commits unfinished-run career telemetry and captures that run. `pagehide`, `beforeunload`, the shared suspend handler and the native host also request a synchronous checkpoint.
- A force quit resumes the **last completed checkpoint**. It cannot guarantee the final uncheckpointed fraction of play; the normal periodic interval is 5 seconds and an idle delay may add up to 2 seconds before capture. Native suspend/quit hooks reduce that gap when the operating system delivers them.
- Normal resumable activities include skiing, jumping/crashes, races/countdown, lift queue/ride/unload, snowcat driving, battles, walking to a venue, dancing/sunbathing, tunnel traversal and lookouts. The complete generated world, dynamic actors and identity links are restored, rather than generating a replacement map.
- Open food/shop/terrace menus recover to the player's skis outside that venue. Applied purchases, stats and meal limits are retained. An unconfirmed boarding/travel prompt returns beside its boarding point without charging for a trip. A radio dialogue resumes the accepted mission/checkpoint on the slopes. The status line explains these recoveries. No dialogue callback is replayed.
- Cosmetic track history, particles and floating popups are not checkpointed. Music restarts through the existing audio system after relaunch; the audio/sprite/music content has not been replaced.
- If browser persistence fails, an orange status strip reads **“Save unavailable — current progress is kept in this session. Saving will retry.”** followed by the specific short cause. A failed gear/snack purchase reports **“Could not save purchase. No coins were spent.”** and restores the previous equipment/inventory/balance.
- **Settings → Reset Saved Passport & Scores** requires a second click after **“Click again to confirm reset”**. Successful reset clears the saved passport, equipment, backpack, scores and resumable/current run, returns to the mode menu, and invalidates the native backup. It keeps ordinary control/audio preferences. If the authoritative reset cannot be saved, it leaves the current session unchanged and reports the failure.

## Storage contract

The authoritative key is `skiretro_save_v2`. Its previous valid copy is `skiretro_save_v2_backup`. If the newest bundle has invalid JSON or an invalid graph, a valid prior complete passport/checkpoint pair is restored with a persistent visible recovery notice; the damaged raw bytes are retained in `skiretro_save_v2_recovery`. The next revision advances past the damaged bundle. If that recovery copy cannot be written, replacing the damaged source is blocked.

```text
{
  version: 2,
  revision: monotonically increasing integer,
  savedAt: UTC epoch milliseconds,
  passport: validated permanent progress,
  checkpoint: null | {
    schema: 1,
    capturedAt, gameMode, resortId, clock, mode, recovery,
    graph: { root, nodes, assets }
  },
  records: { bestDist, bestResortPts, bestSlalomTime }
}
```

The passport and run snapshot are written together in a single `localStorage.setItem`, so they cannot independently advance to contradictory states. A failed replacement leaves the old authoritative bundle intact. Automatic in-session progress remains cached and dirty for retry. Confirmed purchases roll back their staged passport and live state if persistence fails.

Legacy `skiretro_passport_v1` is migrated into the validated in-memory passport when there is no valid v2 bundle. Legacy high-score keys are `skiretro_best`, `skiretro_resort_best` and `skiretro_slalom_best`. Existing audio/control preferences continue using their original guarded keys. The legacy data is not deleted by migration; a successful explicit reset removes it. Missing or malformed numeric/collection fields receive bounded defaults. NaN/Infinity do not enter a normalised passport.

Passport mutation callers receive copies of one validated cache. The HUD uses a primitive `getAlpineBalance()` accessor, so gameplay/HUD frames neither read/parse browser storage nor deep-clone the passport. Avoid putting DOM nodes, functions, Maps or Sets into `state`: the checkpoint graph deliberately supports plain game objects, arrays, primitives and registered sprite assets. All object identities inside the graph are preserved. Sprite recipes have stable named references and a fallback recipe; terrain, NPCs, lifts, venues, mission objects and geometry retain their actual generated values.

An unsupported/newer bundle blocks replacement by autosave, export or an older native import until an explicit reset; its exact bytes remain unchanged. Future changes to save or checkpoint schemas must add explicit migration/compatibility checks rather than deleting old data or rebuilding an approximate world. Mission definitions are rebound by ID only after validating the saved step. This repair preserves all original content definitions, and tests verify the unchanged campaigns and references.

## Native bridge

`window.SkiRetroPersistence` exposes:

- `flush(reason)` → `{ ok, revision, savedAt, hasCheckpoint, checkpoint, durable, pending, error }`.
- `exportSave({ flush: false })` → the newest prepared coherent JSON candidate without another capture/write. `exportSave()` also requests a fresh flush. If browser storage failed, this can contain newer in-memory progress than the last browser-durable save; `status().durable` remains false.
- `importSave(text, { onlyIfNewer: true })` → `{ ok, ... }`. It validates the envelope, graph, references, positions, known resort and mission step. Revision takes precedence, then timestamp. Equal/older saves and imports during an active run are rejected without replacing current data.
- `status()` → the same status fields (without `ok`), plus a persistent `recovery` notice when a previous bundle was restored.
- `assessNativeBackup(text, { backupInvalid: false })` → `{ classification: "supported" | "corrupt" | "unsupported", primaryValid, primaryLoaded, canRecoverFromPrimary, primaryRevision, primarySavedAt, reason }`. It fresh-reads and fully validates the authoritative browser key. Only a corrupt native backup with a valid primary can be recovered; the exact verified primary is first loaded into memory while safely at the title screen with no pending changes. The assessment performs no storage write or flush. The host must preserve the corrupt native bytes in quarantine before enabling its normal writes. `backupInvalid: true` is solely for native-detected invalid encoding/size, not an IO failure. Unsupported schemas/content and missing/invalid primary saves remain protected.

The page optionally posts to `window.webkit.messageHandlers.skiretroNative`:

```text
{ type: 'saveBackup', payload: JSON-string }
{ type: 'clearBackup' }
```

An authoritative reset increments the revision, writes an empty checkpoint/passport, clears native copies and publishes that reset bundle, so an old backup cannot reintroduce erased progress. The native host must import its valid backup before its initial `native-ready` flush. It should not flush a default page before that recovery attempt. Native backup writes must be monotonic by revision/timestamp, because asynchronous messages can arrive around lifecycle exports. Failed durable purchase candidates are never published to native storage.

## Verification and limits

`node tests/progression.test.cjs` runs 22 regression groups against the complete HTML source in a Node VM with DOM, audio, timers and drawing test doubles. It includes all 13 resort world round trips, Free Roam/Slalom world preservation, actor-reference identity, activity recovery, reward deduplication, reset, transaction rollback and native backup order checks.

`node tests/mission-content.test.cjs` checks all **40 missions / 76 steps** against all 13 generated resort maps, including area/venue/bar/lift/trail identifiers, explicit outer-bound coordinates and travel references. It does not prove every timed path is achievable in live play.

A measured Val Thorens checkpoint was **769,173 UTF-8 bytes**. Eight Node VM encode/write-stub samples ranged **11.3–25.9 ms**, with a middle sample of about **15.3 ms**. These are development measurements, not browser frame rates or measurements of native disk I/O. Idle scheduling reduces interference but live Mac play should verify frame pacing, audio and lifecycle behaviour. No real-browser rendering or native execution is claimed by these tests.
