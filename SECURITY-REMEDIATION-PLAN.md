# Security remediation plan

Source audit: `security-audit` run 1, quick profile, at commit `85302c4`. Artifacts are in `C:\Users\mailf\security-audit-skill\pindot\run-1\`.

The audit found **no confirmed vulnerabilities and no needs-validation records** (`findings.json` is empty). It left one coverage gap unresolved: geocoder text in the stamp. Its other items are hardening notes. Nothing below is a confirmed vulnerability. Each item was re-checked against `master` at `85302c4` before this plan was written.

## A. Security risk (the unresolved coverage gap)

| # | Item | Verified against source | Action | Branch |
|---|---|---|---|---|
| A1 | Third-party geocoder place names are printed in the stamp with no filtering of invisible or bidi characters | **Yes.** `clean()` (`src/geocoding.ts:34`) only trims. Bidi overrides (U+202A–202E, U+2066–2069), zero-width and other format characters, and control and line-separator characters pass through into `formatAddress` and then `drawText` (`src/photoStamp.ts:73-76`). A place name is data a third party controls, and it ends up in a photo other people trust. | Remove format (Cf) characters except ZWNJ/ZWJ, turn control and line/paragraph separators into spaces, and collapse whitespace. Add regression checks. **Residual risk:** plain look-alike text (for example a business called "Lat 0.000000") cannot be filtered out without breaking real names. | `security/fix-geocoder-text-sanitize` |

## B. Defence-in-depth (hardening, not vulnerabilities)

| # | Item | Verified | Action | Branch |
|---|---|---|---|---|
| B1 | Map download has no size limit | **Yes.** `src/map.ts:67` reads the whole body, and Skia decodes it at any pixel size. Only Geoapify or a TLS-breaking attacker can send it, and the effect is an on-device crash. | Reject bodies over a byte cap (Content-Length and actual length) and PNGs whose header declares oversized dimensions. These are reported as the existing `invalid` failure, so the photo is still saved without a map. | `security/fix-map-download-size-cap` |
| B2 | Temporary photos survive an interrupted capture | **Yes.** The original (`<cache>/Camera/<uuid>.jpg`, written by expo-camera) and the stamped copy (`<cache>/pindot-<ms>.jpg`) are deleted only in `finally` or on close. A process kill leaves them behind. They are app-private; there is no map file, because map bytes stay in memory. | Sweep leftovers once at screen mount, before any capture can start. | `security/fix-temp-photo-cleanup` |
| B3 | Coordinates go to Geoapify even when the capture then fails | **Yes.** `loadMap` starts before `takePictureAsync` (`src/capture.ts:23`), deliberately in parallel. The disclosure already covers sending coordinates. | Optional: request the map only after the picture succeeds. **Trade-off:** each capture gets slower by about the camera's capture time. Merge only if that is acceptable. | `security/fix-map-after-capture` |

## C. Verified, no code change

| # | Item | Finding | Decision |
|---|---|---|---|
| C1 | GPS fixes "in the future" | `isCurrent` (`src/gps.ts:39-41`) already rejects fixes more than `MAX_FIX_AGE_MS` (10 s) away **in either direction**, so the permitted tolerance is already enforced. Only the device owner controls the clock, so this is not a boundary. Tightening the future side to about 1 s would show "Location unavailable" on phones whose system clock differs from GNSS time. | No change. Reconsider only if a lower tolerance is wanted for product reasons. |
| C2 | Expo dev-client URL scheme | `expo-dev-client`'s plugin adds `exp+pindot` to the **main** manifest and Info.plist (`node_modules/expo-dev-client/plugin/build/withGeneratedAndroidScheme.js:47-53`), so release builds have it too. The launcher is stubbed in release builds, and app JS reads no URL (no `Linking.getInitialURL` or listener), so the scheme can only open the app. | No change. To remove it, use `["expo-dev-client", { "addGeneratedScheme": false }]`, which also removes QR launch of dev builds. Manual check below. |
| C3 | npm audit | `npm audit` (run 2026-12-07) reports **3 moderate, 0 high/critical**: `minimatch@10.2.6` (DoS via glob patterns; `escape()` mismatch), reached through `expo@58.1.1 → @expo/fingerprint@0.22.0`. This is build-time tooling: it is not in the app bundle, and its patterns come from the developer's own config. npm's only fix is downgrading `expo` to 52 (semver-major), which is not acceptable. An `overrides` to minimatch 11 would break `@expo/fingerprint`'s `^10.2.6` range. | No change. Re-run `npm audit` after the next Expo SDK patch. |
| C4 | Android geocoder disclosure | The permission text (`app.json:43`) says "Apple or Google", but Android uses the device vendor's geocoder, which is not always Google. | Wording decision for the owner; no security fix. |
| C5 | Mock locations and device clock | The owner can forge their own stamp (self-impact). | Product decision (for example a "mock location" marker); out of scope. |
| C6 | Map precision vs. fix accuracy | The map marker is drawn for any accuracy; the accuracy line is printed next to it. | Product decision; out of scope. |

## D. Manual / operational checks (cannot be done here)

1. **On device:** a place name with bidi or zero-width characters renders cleanly in the stamp. Check Hermes support for `\p{…}` regexes on both platforms; the Node checks cover the logic only.
2. **On device:** kill the app during stamping, relaunch, and confirm `cache/Camera` and `cache/pindot-*.jpg` are emptied.
3. **Release build:** dump the APK manifest (`aapt dump xmltree`) and the IPA `Info.plist` `CFBundleURLTypes` to confirm whether `exp+pindot` is present and that it only opens the app.
4. Re-run `npm audit` after Expo SDK updates.
5. A **standard-profile** audit re-run, to hunt the deferred unit with a hunter rather than only this fix.

## Merge order

1. `security/fix-geocoder-text-sanitize` (the only real-risk item)
2. `security/fix-map-download-size-cap`
3. `security/fix-temp-photo-cleanup`
4. `security/fix-map-after-capture` (optional, see B3)

All four branches were merged together in this order in a throwaway local worktree. That merge had no conflicts, and all checks, tsc and lint passed on the result (see SECURITY-REMEDIATION-REPORT.md).
