# Pindot 📍

**Your photos. Your places. Your proof.**

Pindot is a free, open-source GPS camera app. It is Android-first and in early development.

## About Pindot

Sometimes a photo is more than a memory. It is a record of where you were and what you saw.

Pindot aims to be a simple camera that keeps a moment together with its location, without ads, tracking, or a required account. Today you can take photos stamped with your coordinates, GPS accuracy, and the capture time, then save them to your gallery.

## Current Features

- Live camera preview (rear camera)
- Camera permission and error handling
- Zoom buttons and pinch-to-zoom
- Photo capture with a preview, then retake or save to your gallery
- Live GPS coordinates
- GPS accuracy display
- Location permission and status handling
- Visible stamp on each captured photo, showing:
  - Latitude and longitude
  - GPS accuracy
  - Capture date, time, and timezone offset
- Photo library access requested only when you save

If there is no recent position when you take a photo, the stamp says **Location unavailable** instead of showing coordinates. If the phone reports no accuracy, the stamp says so.

## Planned Features

These are **not available yet**:

- Address and map information on the stamp
- GPS metadata (EXIF) in saved photos
- Additional camera controls

## Privacy Philosophy

Pindot uses your GPS location to draw a visible stamp on your photos:

- The coordinates become part of the image itself.
- Anyone you share a stamped photo with can see them. Check the photo before sharing it, especially if it was taken somewhere private.
- Saved photos may also be copied elsewhere by other apps or services on your phone, such as gallery backup.

The stamp is a convenience record, **not proof**. It is not cryptographically signed or tamper-proof, and Pindot does not detect mock locations.

The app is built around these principles:

- No ads or trackers
- No mandatory account
- No backend for core functionality
- Location is requested for use while the app is open, not in the background

## Tech Stack

- [Expo](https://expo.dev/) and [React Native](https://reactnative.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Expo Camera](https://docs.expo.dev/versions/latest/sdk/camera/)
- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/)
- [Expo MediaLibrary](https://docs.expo.dev/versions/latest/sdk/media-library/)
- [React Native Skia](https://shopify.github.io/react-native-skia/) for drawing the stamp

## Getting Started

You need:

- Node.js 22.18+ or 24.3+
- [Android Studio and the Android SDK](https://docs.expo.dev/get-started/set-up-your-environment/)
- An Android phone with USB debugging enabled, or an emulator

Then, from the project folder:

```bash
npm install
npx expo run:android
```

This builds and installs a development build. After the first build, start the development server with:

```bash
npx expo start
```

Run the build command again after changing native dependencies or `app.json`.

## Development

Before submitting a change, run lint, the type check and the logic checks:

```bash
npx expo lint
npx tsc --noEmit
node src/gps.check.mjs
node src/zoom.check.mjs
```

Test camera, zoom, location, stamping, and saving behaviour on a real phone where possible.

## License

Pindot is intended to be released under **GPL-3.0-only**. The [`LICENSE`](LICENSE) file has not been updated to match yet.
