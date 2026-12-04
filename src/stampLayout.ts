// Where everything goes on the stamp. No Skia here, so it can be checked with Node.
export type Measure = (text: string, size: number, bold: boolean) => number;

export type StampText = { text: string; x: number; y: number; size: number; bold: boolean };

// Splits text to fit maxWidth. Text beyond maxLines ends with an ellipsis.
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
  maxLines = 2,
): string[] {
  const lines: string[] = [];
  let rest = text.trim();
  while (rest && lines.length < maxLines) {
    if (measure(rest) <= maxWidth) return [...lines, rest];
    // Longest prefix that fits, counted in characters so no emoji is cut in half.
    const characters = Array.from(rest);
    let count = characters.length - 1;
    const last = lines.length === maxLines - 1;
    const ending = last ? '…' : '';
    while (count > 1 && measure(characters.slice(0, count).join('') + ending) > maxWidth) count--;
    let head = characters.slice(0, count).join('');
    // Break at a space when there is one, unless this line is being cut off anyway.
    const space = head.lastIndexOf(' ');
    if (!last && space > 0 && characters[count] !== ' ') head = head.slice(0, space);
    lines.push(head.trimEnd() + ending);
    rest = last ? '' : rest.slice(head.length).trim();
  }
  return lines;
}

// A panel at the bottom left. The first entry is the headline. With a credit, a square
// map sits left of the text and the credit runs underneath both.
export function layoutStamp(
  entries: string[],
  width: number,
  height: number,
  measure: Measure,
  mapCredit: string | null = null,
) {
  // Sized from the short side, so portrait and landscape stamps look the same.
  const unit = Math.min(width, height) / 1080;
  const margin = 28 * unit;
  const padding = 22 * unit;
  const bar = 8 * unit;
  const mapSize = mapCredit ? 320 * unit : 0;
  const mapSpace = mapCredit ? mapSize + padding : 0;
  const maxTextWidth = width - margin * 2 - bar - padding * 2 - mapSpace;

  const rows = entries.flatMap((entry, index) => {
    const bold = index === 0;
    const size = (bold ? 32 : 28) * unit;
    return wrapText(entry, maxTextWidth, (text) => measure(text, size, bold)).map((text) => ({
      text,
      size,
      bold,
    }));
  });

  const textWidth = Math.max(0, ...rows.map((row) => measure(row.text, row.size, row.bold)));
  const textHeight = rows.reduce((sum, row) => sum + row.size * 1.45, 0);
  const creditSize = 18 * unit;
  const credits = mapCredit
    ? wrapText(mapCredit, width - margin * 2 - bar - padding * 2, (text) => measure(text, creditSize, false), 3)
    : [];
  const creditWidth = Math.max(0, ...credits.map((text) => measure(text, creditSize, false)));
  const bodyHeight = Math.max(textHeight, mapSize);

  const panelWidth = bar + padding * 2 + Math.max(mapSpace + textWidth, creditWidth);
  const panelHeight = padding * 2 + bodyHeight + credits.length * creditSize * 1.45;
  const top = height - margin - panelHeight;
  const left = margin + bar + padding;

  let bottom = top + padding;
  const texts: StampText[] = rows.map((row) => {
    bottom += row.size * 1.45;
    // Lift the baseline to leave room for descenders.
    return { ...row, x: left + mapSpace, y: bottom - row.size * 1.45 * 0.28 };
  });
  credits.forEach((text, index) => {
    const y = top + padding + bodyHeight + (index + 1) * creditSize * 1.45 - creditSize * 0.4;
    texts.push({ text, size: creditSize, bold: false, x: left, y });
  });

  return {
    panel: { x: margin, y: top, width: panelWidth, height: panelHeight },
    bar: { x: margin, y: top, width: bar, height: panelHeight },
    map: mapCredit ? { x: left, y: top + padding, width: mapSize, height: mapSize } : null,
    texts,
  };
}
