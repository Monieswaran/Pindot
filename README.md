# Pindot 📍

**Your photos. Your places. Your proof.**

Pindot is a free, open-source GPS camera app. It is Android-first and in early development.

## About Pindot

Sometimes a photo is more than a memory. It is a record of where you were and what you saw.

Pindot aims to be a simple camera that keeps a moment together with its location, without ads, tracking, or a required account. Today you can take photos stamped with your address, coordinates, GPS accuracy, and the capture time, then save them to your gallery. With a map key set up, the stamp also includes a map.

## Current Features

- Live camera preview (rear camera)
- Camera permission and error handling
- Zoom buttons and pinch-to-zoom
- Photo capture with a preview, then retake or save to your gallery
- Live GPS coordinates
- GPS accuracy display
- Location permission and status handling
- Readable address for your current position, when the lookup succeeds
- Visible stamp on each captured photo, showing:
  - Place or street, area, city, state, and country, as far as the lookup provides them
  - Latitude and longitude
  - GPS accuracy
  - Capture date, time, and GMT offset
- Map thumbnail with a location marker in the stamp (needs a [map key](#map-thumbnail))
- Photo library access requested only when you save
- A button on the photo preview that opens the position in Apple Maps (iOS) or Google Maps (Android)

If there is no recent position when you take a photo, the stamp says **Location unavailable** instead of showing coordinates. If the phone reports no accuracy, the stamp says so.

## How address lookup works

Pindot uses the geocoder built into your phone, through Expo Location. It needs no API key or Pindot account.

- **iOS:** coordinates are sent to Apple.
- **Android:** coordinates are sent to the phone's geocoding service, usually Google's. Some phones have none, and then no address is shown.
- A lookup runs only while the app is open, with accuracy of 100 m or better. It repeats after you move about 30 m, or after a failure, and at most once a minute, following Apple's guidance. While you are walking, photos will often have no address.
- An address is used only within 50 m of where it was looked up. The last result is kept in memory only.
- Taking a photo never waits for the lookup. If there is no matching address yet, including when offline, the stamp says **Address unavailable** and still shows coordinates, accuracy, and time.

Addresses are a best guess by the provider and can be wrong or imprecise.

The **Open in Maps** button is a separate link. Apple or Google Maps receives the position only when you tap it.

## Map thumbnail

When you take a photo, Pindot requests a small road map of the stamped position from the [Geoapify Static Maps API](https://apidocs.geoapify.com/docs/maps/static/), draws a marker at its centre, and makes it part of the image. The map shows where the phone reported it was, only as precisely as the stamped accuracy.

### Set up a key

Without a key there is no map, and nothing is sent to Geoapify.

1. Create a free account and key at [myprojects.geoapify.com](https://myprojects.geoapify.com/).
2. Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_GEOAPIFY_API_KEY`.
3. Restart with `npx expo start --clear`.

**The key is not secret.** It is built into the app and anyone with a copy can extract it. Geoapify's key restrictions are described for browser and server keys, and none is documented that protects a key inside a mobile app. Someone who extracts it could use up the shared daily quota or get the key suspended. Never commit it, use a key only for this app, watch its usage, and replace it if it is misused. Builds made in the cloud need the variable set there too.

### Limits and credits

- The free plan allows 3,000 credits a day with no payment card, and up to 5 requests a second ([pricing](https://www.geoapify.com/pricing/)). A thumbnail is estimated to cost about 2 to 5 credits (not yet confirmed); the Geoapify dashboard shows actual usage. All users of one build share that key's quota.
- The free plan requires crediting Geoapify, and the data requires crediting OpenStreetMap contributors and OpenMapTiles. The stamp prints all three. Do not remove them.
- Check [Geoapify's terms](https://www.geoapify.com/terms-and-conditions/) before releasing.

### Without a map

If you are offline, the request takes more than 12 seconds, the key is refused or the limit is reached, the photo is still stamped without a map. The preview says why, and the button reads **Save without map**. Retake to try again. No placeholder map is ever drawn.

## Planned Features

These are **not available yet**:

- GPS metadata (EXIF) in saved photos
- Additional camera controls

## Privacy Philosophy

Pindot uses your GPS location to draw a visible stamp on your photos:

- To find the address, your coordinates are sent to Apple or Google (see [How address lookup works](#how-address-lookup-works)). Their privacy terms apply.
- With a map key set up, each photo's coordinates are also sent to Geoapify, with your IP address as with any web request. Geoapify says it keeps request data, generally for no longer than 24 hours for successful requests ([privacy policy](https://www.geoapify.com/privacy-policy/)).
- The map, address, and coordinates become part of the image itself.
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
node src/geocoding.check.mjs
node src/stampLayout.check.mjs
node src/map.check.mjs
node src/capture.check.mjs
node src/zoom.check.mjs
```

Test camera, zoom, location, stamping, and saving behaviour on a real phone where possible.

## License

Pindot is intended to be released under **GPL-3.0-only**. The [`LICENSE`](LICENSE) file has not been updated to match yet.
