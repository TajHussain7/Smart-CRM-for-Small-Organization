import type { ReportRow } from '@/api/reports';

// expo-print only opens the browser's print dialog on the web, and prints the
// app screen instead of the report. This builds a real PDF file there.
// Pages are drawn on a canvas so the browser's fonts can show Urdu names.

const SCALE = 2;
const MARGIN = 36;
const PAD = 5;
const LINE = 12;
const FONT = '9px sans-serif';
const BOLD = 'bold 9px sans-serif';

type Page = { jpeg: Uint8Array; pixelWidth: number; pixelHeight: number };

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    // A single word can be wider than its column, such as an invoice number.
    for (const letter of word) {
      if (line && ctx.measureText(line + letter).width > width) {
        lines.push(line);
        line = '';
      }
      line += letter;
    }
  }
  lines.push(line);
  return lines;
}

/** Every column fits its longest word; the rest is shared by how much text it holds. */
function columnWidths(ctx: CanvasRenderingContext2D, table: string[][], total: number) {
  ctx.font = BOLD;
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const columns = table[0].map((_, i) => {
    let word = 0;
    let full = 0;
    for (const row of table) {
      const cell = row[i] ?? '';
      full = Math.max(full, ctx.measureText(cell).width);
      for (const part of cell.split(/\s+/)) word = Math.max(word, ctx.measureText(part).width);
    }
    const min = Math.min(word, 130) + PAD * 2 + 2;
    return { min, wanted: Math.max(min, Math.min(full, 220) + PAD * 2 + 2) };
  });
  const min = sum(columns.map((c) => c.min));
  const wanted = sum(columns.map((c) => c.wanted));
  if (wanted <= total) return columns.map((c) => (c.wanted / wanted) * total);
  if (min >= total) return columns.map((c) => (c.min / min) * total);
  const share = (total - min) / (wanted - min);
  return columns.map((c) => c.min + (c.wanted - c.min) * share);
}

function buildPdf(pages: Page[], width: number, height: number) {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let size = 0;
  const add = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : new Uint8Array(data);
    parts.push(bytes);
    size += bytes.length;
  };
  const object = (body: string, stream?: Uint8Array) => {
    offsets.push(size);
    add(offsets.length + ' 0 obj\n' + body + '\n');
    if (stream) {
      add('stream\n');
      add(stream);
      add('\nendstream\n');
    }
    add('endobj\n');
  };

  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ');
  object(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach((page, i) => {
    const id = 3 + i * 3;
    const content = encoder.encode(`q ${width} 0 0 ${height} 0 0 cm /Page Do Q`);
    object(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] ` +
        `/Contents ${id + 1} 0 R /Resources << /XObject << /Page ${id + 2} 0 R >> >> >>`,
    );
    object(`<< /Length ${content.length} >>`, content);
    object(
      `<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>`,
      page.jpeg,
    );
  });
  const start = size;
  add(
    `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n` +
      offsets.map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
      `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`,
  );
  return new Blob(parts, { type: 'application/pdf' });
}

/** Web only. */
export async function reportPdf(title: string, head: string[], rows: ReportRow[]) {
  const landscape = head.length > 6;
  const [width, height] = landscape ? [842, 595] : [595, 842];
  const canvas = document.createElement('canvas');
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot create the PDF.');
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'top';

  const widths = columnWidths(
    ctx,
    [head, ...rows.map((row) => row.cells.map(String))],
    width - MARGIN * 2,
  );
  const pages: Page[] = [];
  let y = 0;

  const drawRow = (cells: string[][], rowHeight: number) => {
    let x = MARGIN;
    cells.forEach((lines, i) => {
      lines.forEach((line, n) => ctx.fillText(line, x + PAD, y + PAD + n * LINE));
      x += widths[i];
    });
    y += rowHeight;
    ctx.fillStyle = '#dfe7f3';
    ctx.fillRect(MARGIN, y - 0.5, width - MARGIN * 2, 0.5);
    ctx.fillStyle = '#132c50';
  };
  const layout = (cells: string[]) => {
    const lines = cells.map((cell, i) => wrap(ctx, cell, widths[i] - PAD * 2));
    return { lines, rowHeight: Math.max(...lines.map((l) => l.length)) * LINE + PAD * 2 };
  };
  const startPage = () => {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#132c50';
    y = MARGIN;
    if (!pages.length) {
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(title, MARGIN, y);
      y += 30;
    }
    ctx.font = BOLD;
    const { lines, rowHeight } = layout(head);
    drawRow(lines, rowHeight);
    ctx.font = FONT;
  };
  const finishPage = async () => {
    ctx.fillStyle = '#5c6f88';
    ctx.fillText('Page ' + (pages.length + 1), MARGIN + PAD, height - MARGIN + 10);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
    if (!blob) throw new Error('This browser cannot create the PDF.');
    pages.push({
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
    });
  };

  startPage();
  for (const row of rows) {
    const { lines, rowHeight } = layout(row.cells.map(String));
    if (y + rowHeight > height - MARGIN) {
      await finishPage();
      startPage();
    }
    drawRow(lines, rowHeight);
  }
  await finishPage();
  return buildPdf(pages, width, height);
}
