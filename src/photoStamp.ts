import { ImageFormat, matchFont, Skia } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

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

  // Sized from the short side, so portrait and landscape stamps look the same.
  const unit = Math.min(width, height) / 1080;
  const rows = lines.map((text, index) => {
    const size = (index === 0 ? 32 : 28) * unit;
    const font = matchFont({ fontFamily, fontSize: size, fontWeight: index === 0 ? 'bold' : 'normal' });
    return { text, font, height: size * 1.45, width: font.measureText(text).width };
  });

  const margin = 28 * unit;
  const padding = 22 * unit;
  const bar = 8 * unit;
  const panelWidth = bar + padding * 2 + Math.max(...rows.map((row) => row.width));
  const panelHeight = padding * 2 + rows.reduce((sum, row) => sum + row.height, 0);
  const top = height - margin - panelHeight;

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color('rgba(0,0,0,0.65)'));
  canvas.drawRect(Skia.XYWHRect(margin, top, panelWidth, panelHeight), paint);
  paint.setColor(Skia.Color(colors.accent));
  canvas.drawRect(Skia.XYWHRect(margin, top, bar, panelHeight), paint);

  paint.setColor(Skia.Color(colors.text));
  let y = top + padding;
  for (const row of rows) {
    y += row.height;
    // y is the bottom of the row; lift the baseline to leave room for descenders.
    canvas.drawText(row.text, margin + bar + padding, y - row.height * 0.28, paint, row.font);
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
