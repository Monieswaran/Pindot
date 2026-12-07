# Security remediation report

**Date:** 2026-12-07
**Base:** `master` at `85302c4`
**Plan:** `SECURITY-REMEDIATION-PLAN.md`
**Source audit:** `security-audit` run 1 (quick profile), `C:\Users\mailf\security-audit-skill\pindot\run-1\`

## 1. Original audit observations

- **Confirmed vulnerabilities:** none.
- **Needs-validation records:** none (`findings.json` is `[]`).
- **Coverage:** 7 units covered, 1 deferred: geocoder place names drawn into the stamp, under Injection / visual spoofing.
- **Hardening notes:** 9:
  - no map size cap
  - fixes accepted up to 10 s in the future
  - map requested before capture
  - temp files left after a crash
  - map precision vs. fix accuracy
  - mock locations and device clock
  - dev-client URL scheme
  - Android geocoder disclosure wording
  - npm CVEs not checked

Each one was re-checked against `master` before any work; see the plan, sections A–C.

## 2. Fixes implemented

| Branch | Commits | Kind | Change |
|---|---|---|---|
| `security/fix-geocoder-text-sanitize` | `63368c8` | Security risk (deferred audit unit) | `clean()` in `src/geocoding.ts` removes Unicode format characters (bidi overrides and isolates, zero-width, BOM, soft hyphen) but keeps ZWNJ/ZWJ, and turns control and line/paragraph separators into single spaces. |
| `security/fix-map-download-size-cap` | `fc2e22f` | Hardening | `loadMap` rejects bodies over 4 MB (by Content-Length before reading, and by actual length) and PNGs whose header declares a side over 2048 px. Both report the existing `invalid` failure, so the photo is still saved without a map. |
| `security/fix-temp-photo-cleanup` | `e58c78c`, `4b81a00` | Hardening | On screen mount, deletes leftover files in `cache/Camera/` and stamped copies matching `^pindot-\d+\.jpg$` in the cache. The second commit moves its check to `src/capture.check.mjs` (and lists it in the README) to avoid merge conflicts. |
| `security/fix-map-after-capture` | `c7a1b0f` | Hardening, **optional** | The Geoapify request starts only after `takePictureAsync` succeeds. **Trade-off:** each capture is slower by about the camera's capture time. |

**No code change, with reasons (plan section C):**
- **GPS future timestamps:** already bounded at the 10 s tolerance. Tightening it risks false "Location unavailable" on phones with clock skew.
- **Dev-client scheme:** `exp+pindot` is present in release manifests but can only open the app.
- **npm audit:** 3 moderate issues, build-time only; npm's only fix is downgrading the SDK.
- **Disclosure wording, mock locations, map precision:** product decisions for the owner.

## 3. Remote push status

All four branches were pushed to `origin` (`https://github.com/Monieswaran/Pindot.git`). `git ls-remote` confirms each remote head matches the local commit:

| Branch | Remote head | Status |
|---|---|---|
| `security/fix-geocoder-text-sanitize` | `63368c8` | pushed, verified |
| `security/fix-map-download-size-cap` | `fc2e22f` | pushed, verified |
| `security/fix-temp-photo-cleanup` | `4b81a00` | pushed, verified |
| `security/fix-map-after-capture` | `c7a1b0f` | pushed, verified |

These two documents are committed on `security/remediation-docs`; see that branch's push result in the final summary. Nothing was merged into `master`. There were no force-pushes and no history rewrites.

## 4. Tests executed (all actually run on Windows, Node v26.13.0)

Baseline on `master`, before any change: the 5 logic checks passed, `tsc --noEmit` passed, and `expo lint` passed.

| Branch | Logic checks | Regression check fails without the fix? | `tsc --noEmit` | `expo lint` |
|---|---|---|---|---|
| geocoder-text-sanitize | 5/5 pass | **Yes**: the new `formatAddress` assertions fail on the old `clean()` | pass | pass |
| map-download-size-cap | 5/5 pass | **Yes**: with the guards disabled, the oversized-body and oversized-PNG assertions fail | pass | pass |
| temp-photo-cleanup | 6/6 pass (adds `capture.check.mjs`) | **Yes**: with a loose name pattern (`/pindot/`), the check rejects `pindot-.jpg` and others | pass | pass |
| map-after-capture | 5/5 pass | **Yes**: on the old order, the new "failed capture sends no position" assertion fails | pass | pass |
| All four merged in order (throwaway local worktree, not pushed) | 6/6 pass, no conflicts | — | pass | pass |

**Other checks run:**
- `npx expo-doctor`: 20/20 checks passed (dependencies are the same on every branch).
- `npm audit`: 3 moderate, 0 high, 0 critical. All are `minimatch@10.2.6` via `expo@58.1.1 → @expo/fingerprint@0.22.0`.
- **Diff review:** each branch touches only its own files. No `.env*` file was staged, and no key-shaped strings appear in any diff. `.env.local` exists locally, is gitignored and was never staged.

**Not executed (needs tools or devices not available here):**
- Builds or runs on a phone or emulator.
- Native behaviour of Hermes regex `\p{…}`, Skia `drawText`, and the `expo-file-system` `Directory.list()` / `delete()` calls.

## 5. Remaining risks

1. **Look-alike text:** a real place or business name made of ordinary characters (for example "Lat 0.000000 Long 0.000000") can still appear in the address lines. Filtering it would break genuine names. Coordinates and time always come from the device and are printed on their own lines.
2. **Content-Length:** a chunked map response with no Content-Length is read fully before the 4 MB check (marked with a `shortcut:` comment). JPEG dimensions are not pre-checked, because the map is requested as PNG.
3. **Dependency audit:** the `minimatch` advisory stays open until Expo ships a patched `@expo/fingerprint`.
4. **Dev-client scheme:** `exp+pindot` remains in release builds. It is inert, but it can be removed with `addGeneratedScheme: false` if dev-client QR launch is not needed.

## 6. Items requiring manual validation

1. **On a phone (iOS and Android):** stamp a photo while using a mocked geocoder result that contains U+202E and U+200B. Confirm the text renders cleanly, and that Hermes accepts the `\p{Cf}` regex. A crash at startup would show the regex is unsupported.
2. **On a phone:** force-kill the app during "Stamping photo…", relaunch, and confirm `cache/Camera/` and `cache/pindot-*.jpg` are empty. Also confirm `Paths.cache` is the same directory expo-camera uses on both platforms.
3. **On a phone:** for `security/fix-map-after-capture`, judge whether the extra capture latency is acceptable.
4. **Release build:** inspect the APK manifest and the IPA `Info.plist` `CFBundleURLTypes` for `exp+pindot`.
5. Re-run `npm audit` after the next Expo SDK patch.
6. Run a standard-profile security audit to re-hunt the stamp-text unit with an independent reviewer.

## 7. Recommended merge order

1. `security/fix-geocoder-text-sanitize`
2. `security/fix-map-download-size-cap`
3. `security/fix-temp-photo-cleanup`
4. `security/fix-map-after-capture` (optional)
5. `security/remediation-docs` (this report and the plan)

This order was tested as a merge in a throwaway local worktree: no conflicts, and all checks, tsc and lint passed.
