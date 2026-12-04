import { ImageFormat, matchFont, Skia, type SkFont } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { layoutStamp } from './stampLayout';
import { colors } from './theme';

const fontFamily = Platform.OS === 'ios' ? 'Helvetica' : 'sans-serif';

// Draws the lines in a panel at the bottom left and returns the URI of a new JPEG.
// The first line is the headline. Throws rather than returning an unstamped photo.
export async function stampPhoto(uri: string, lines: string[]): Promise<string> {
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
  const { panel, bar, texts } = layoutStamp(lines, width, height, (text, size, bold) =>
    font(size, bold).measureText(text).width,
  );

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color('rgba(0,0,0,0.65)'));
  canvas.drawRect(Skia.XYWHRect(panel.x, panel.y, panel.width, panel.height), paint);
  paint.setColor(Skia.Color(colors.accent));
  canvas.drawRect(Skia.XYWHRect(bar.x, bar.y, bar.width, bar.height), paint);

  paint.setColor(Skia.Color(colors.text));
  for (const row of texts) {
    canvas.drawText(row.text, row.x, row.y, paint, font(row.size, row.bold));
  }

  surface.flush();
  const stamped = surface.makeImageSnapshot();
  const bytes = stamped.encodeToBytes(ImageFormat.JPEG, 92);
  // Free the full-size pixel buffers now instead of waiting for garbage collection.
  stamped.dispose();
  surface.dispose();
  photo.dispose();
  data.dispose();

  const file = new File(Paths.cache, `pindot-${Date.now()}.jpg`);
  await file.write(bytes);
  return file.uri;
}

// Temporary files only: failing to delete one must not interrupt the user.
export function deleteTempPhoto(uri: string) {
  try {
    new File(uri).delete();
  } catch (cause) {
    console.warn('Could not delete a temporary photo', cause);
  }
}
