import { ImageFormat, matchFont, Skia, type SkFont } from '@shopify/react-native-skia';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { isStampedTempName } from './capture';
import { MAP_ATTRIBUTION } from './map';
import { layoutStamp } from './stampLayout';
import { colors } from './theme';

const fontFamily = Platform.OS === 'ios' ? 'Helvetica' : 'sans-serif';

// Draws the lines in a panel at the bottom left and returns the URI of a new JPEG.
// The first line is the headline. Throws rather than returning an unstamped photo.
// hasMap is false if there were no map bytes or they could not be decoded.
export async function stampPhoto(
  uri: string,
  lines: string[],
  mapBytes: Uint8Array | null,
): Promise<{ uri: string; hasMap: boolean }> {
  const data = await Skia.Data.fromURI(uri);
  const photo = Skia.Image.MakeImageFromEncoded(data);
  if (!photo) throw new Error('The photo could not be decoded');

  const width = photo.width();
  const height = photo.height();
  // A memory surface, because a full-size photo can exceed the GPU texture limit.
  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('No memory to draw the stamp');
  const canvas = surface.getCanvas();
  canvas.drawImage(photo, 0, 0);

  // Cached, because wrapping measures the same few fonts many times.
  const fonts = new Map<string, SkFont>();
  const font = (size: number, bold: boolean) => {
    const key = `${size}:${bold}`;
    const cached = fonts.get(key);
    if (cached) return cached;
    const made = matchFont({ fontFamily, fontSize: size, fontWeight: bold ? 'bold' : 'normal' });
    fonts.set(key, made);
    return made;
  };
  const mapData = mapBytes && Skia.Data.fromBytes(mapBytes);
  const mapImage = mapData && Skia.Image.MakeImageFromEncoded(mapData);
  const { panel, bar, map, texts } = layoutStamp(
    lines,
    width,
    height,
    (text, size, bold) => font(size, bold).measureText(text).width,
    mapImage ? MAP_ATTRIBUTION : null,
  );

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color('rgba(0,0,0,0.65)'));
  canvas.drawRect(Skia.XYWHRect(panel.x, panel.y, panel.width, panel.height), paint);
  paint.setColor(Skia.Color(colors.accent));
  canvas.drawRect(Skia.XYWHRect(bar.x, bar.y, bar.width, bar.height), paint);

  if (map && mapImage) {
    const source = Skia.XYWHRect(0, 0, mapImage.width(), mapImage.height());
    const target = Skia.XYWHRect(map.x, map.y, map.width, map.height);
    // Cubic sampling keeps street labels crisp when the map is resized (Mitchell filter).
    canvas.drawImageRectCubic(mapImage, source, target, 1 / 3, 1 / 3, paint);
    // The map is centred on the position, so the marker goes in the middle.
    const x = map.x + map.width / 2;
    const y = map.y + map.height / 2;
    // Dark and white rings keep the orange marker visible on the map's orange roads.
    for (const [color, radius] of [[colors.background, 0.068], [colors.text, 0.058], [colors.accent, 0.04]] as const) {
      paint.setColor(Skia.Color(color));
      canvas.drawCircle(x, y, map.width * radius, paint);
    }
  }

  paint.setColor(Skia.Color(colors.text));
  for (const row of texts) {
    canvas.drawText(row.text, row.x, row.y, paint, font(row.size, row.bold));
  }

  surface.flush();
  const stamped = surface.makeImageSnapshot();
  const bytes = stamped.encodeToBytes(ImageFormat.JPEG, 92);
  mapImage?.dispose();
  mapData?.dispose();
  // Free the full-size pixel buffers now instead of waiting for garbage collection.
  stamped.dispose();
  surface.dispose();
  photo.dispose();
  data.dispose();

  const file = new File(Paths.cache, `pindot-${Date.now()}.jpg`);
  await file.write(bytes);
  return { uri: file.uri, hasMap: mapImage !== null };
}

// Temporary files only: failing to delete one must not interrupt the user.
export function deleteTempPhoto(uri: string) {
  try {
    new File(uri).delete();
  } catch (cause) {
    console.warn('Could not delete a temporary photo', cause);
  }
}

// Removes photos left in the cache when the app was closed mid-capture: unstamped originals
// (expo-camera writes them to cache/Camera) and stamped copies. Call before any capture starts.
export function deleteLeftoverPhotos() {
  try {
    const camera = new Directory(Paths.cache, 'Camera');
    const originals = camera.exists ? camera.list() : [];
    const stamped = new Directory(Paths.cache).list().filter((item) => isStampedTempName(item.name));
    for (const item of [...originals, ...stamped]) {
      if (item instanceof File) item.delete();
    }
  } catch (cause) {
    console.warn('Could not delete leftover temporary photos', cause);
  }
}
