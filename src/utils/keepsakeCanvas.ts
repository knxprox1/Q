export interface KeepsakeCardSpec {
  kindLabel: string;
  title: string;
  subtitle?: string;
  coupleLabel: string;
  dateLabel: string;
  accentHex?: string;
  items: Array<{ label: string; value: string }>;
  footerNote?: string;
}

export interface RenderedKeepsakeResult {
  blob: Blob;
  dataUrl: string;
}

function wrapRtlLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }

    if (lines.length < maxLines && current) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  if (lines.length === maxLines && text.length > lines.join(' ').length + 4) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -2)}…` : `${last}…`;
  }

  return lines;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function renderKeepsakeCardToPng(
  spec: KeepsakeCardSpec
): Promise<RenderedKeepsakeResult> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas غير متاح خارج المتصفح');
  }
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with system fallback fonts
    }
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذّر تهيئة لوحة الرسم');
  }

  const accent = spec.accentHex && /^#[0-9a-fA-F]{6}$/.test(spec.accentHex)
    ? spec.accentHex
    : '#D6286C';

  // Background silk gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FFFDFB');
  bgGrad.addColorStop(0.5, '#FFF2F7');
  bgGrad.addColorStop(1, '#FFE3EE');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle corner radial glow
  const topGlow = ctx.createRadialGradient(width * 0.5, 180, 20, width * 0.5, 220, 560);
  topGlow.addColorStop(0, 'rgba(214, 40, 108, 0.12)');
  topGlow.addColorStop(1, 'rgba(214, 40, 108, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, 700);

  // Outer ornamental frame
  ctx.strokeStyle = 'rgba(214, 40, 108, 0.25)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, 42, 42, width - 84, height - 84, 34);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(214, 160, 122, 0.45)';
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, 60, 60, width - 120, height - 120, 26);
  ctx.stroke();

  // Brand emblem bar at top
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 26px "Tajawal", system-ui, sans-serif';
  ctx.fillText('ليالي الورد · ميثاق وذكرى خاصة', width / 2, 124);

  // Decorative divider
  ctx.strokeStyle = 'rgba(214, 40, 108, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 190, 148);
  ctx.lineTo(width / 2 + 190, 148);
  ctx.stroke();

  // Kind label
  ctx.fillStyle = '#8D5972';
  ctx.font = '700 24px "Tajawal", system-ui, sans-serif';
  ctx.fillText(spec.kindLabel, width / 2, 196);

  // Title
  ctx.fillStyle = '#360D21';
  ctx.font = '800 44px "Baloo Bhaijaan 2", "Tajawal", system-ui, sans-serif';
  const titleLines = wrapRtlLines(ctx, spec.title, width - 180, 2);
  let cursorY = 258;
  for (const line of titleLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 56;
  }

  // Subtitle / Couple meta
  if (spec.subtitle) {
    ctx.fillStyle = '#5E364A';
    ctx.font = '600 25px "Tajawal", system-ui, sans-serif';
    const subLines = wrapRtlLines(ctx, spec.subtitle, width - 200, 2);
    for (const line of subLines) {
      ctx.fillText(line, width / 2, cursorY + 4);
      cursorY += 36;
    }
  }

  ctx.fillStyle = '#7E3659';
  ctx.font = '700 23px "Tajawal", system-ui, sans-serif';
  ctx.fillText(`${spec.coupleLabel}  •  ${spec.dateLabel}`, width / 2, cursorY + 18);
  cursorY += 56;

  // Content blocks (up to 4 cards that fit cleanly above footer)
  const visibleItems = spec.items.slice(0, 4);
  const maxContentBottom = height - 150;
  const cardX = 96;
  const cardW = width - 192;

  for (const item of visibleItems) {
    if (cursorY > maxContentBottom - 130) break;
    ctx.font = '700 24px "Tajawal", system-ui, sans-serif';
    const labelLines = wrapRtlLines(ctx, item.label, cardW - 64, 2);
    ctx.font = '600 26px "Tajawal", system-ui, sans-serif';
    const valueLines = wrapRtlLines(ctx, item.value, cardW - 64, 4);

    const cardH = Math.max(122, 48 + labelLines.length * 32 + valueLines.length * 38 + 20);
    if (cursorY + cardH > maxContentBottom) break;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    drawRoundedRectPath(ctx, cardX, cursorY, cardW, cardH, 22);
    ctx.fill();

    ctx.strokeStyle = 'rgba(232, 169, 193, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Right accent strip
    ctx.fillStyle = accent;
    drawRoundedRectPath(ctx, cardX + cardW - 14, cursorY + 20, 6, cardH - 40, 3);
    ctx.fill();

    // Text inside card (RTL right-aligned)
    ctx.textAlign = 'right';
    const textRightX = cardX + cardW - 36;
    let innerY = cursorY + 46;

    ctx.fillStyle = accent;
    ctx.font = '700 23px "Tajawal", system-ui, sans-serif';
    for (const line of labelLines) {
      ctx.fillText(line, textRightX, innerY);
      innerY += 32;
    }

    innerY += 6;
    ctx.fillStyle = '#360D21';
    ctx.font = '600 26px "Tajawal", system-ui, sans-serif';
    for (const line of valueLines) {
      ctx.fillText(line, textRightX, innerY);
      innerY += 38;
    }

    cursorY += cardH + 22;
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5E364A';
  ctx.font = '600 22px "Tajawal", system-ui, sans-serif';
  ctx.fillText(
    spec.footerNote ?? 'ميثاق تفاهم محفوظ بخصوصية تامة داخل جهازكما',
    width / 2,
    height - 92
  );

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('تعذّر تصدير البطاقة كصورة PNG'));
      },
      'image/png',
      0.95
    );
  });

  return { blob, dataUrl };
}

export async function downloadOrShareKeepsakePng(
  blob: Blob,
  filename: string,
  title: string,
  shareText?: string
): Promise<'shared' | 'downloaded'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles =
        typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      if (canShareFiles) {
        await navigator.share({
          title,
          text: shareText ?? title,
          files: [file],
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall through cleanly to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
