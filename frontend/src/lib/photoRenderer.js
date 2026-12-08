const HEADER_BG = "#17243A";
const ACCENT_BLUE = "#4169E1";
const HEADER_BORDER = "#2B3E5E";
const TEXT_PRIMARY = "#FFFFFF";
const TEXT_NAME = "#F1F5F9";
const TEXT_ID = "#93C5FD";
const TEXT_MUTED = "#94A3B8";
const FONT_FAMILY = "'Inter', 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

/**
 * Filters and normalizes instructors to non-empty entries.
 */
export function normalizeInstructors(instructors = []) {
  return instructors
    .map((item) => ({
      name: String(item?.name || "").trim(),
      instructorId: String(item?.instructorId || "").trim(),
    }))
    .filter((item) => item.name || item.instructorId);
}

/**
 * Wraps text to fit within maxWidth, breaking long tokens if necessary so text is never clipped.
 */
function wrapText(ctx, text, maxWidth) {
  const cleaned = String(text || "").trim();
  if (!cleaned) return [""];

  const words = cleaned.split(/\s+/);
  const lines = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = "";
    }

    // If a single word/token is wider than maxWidth, break it character-by-character
    if (ctx.measureText(word).width > maxWidth) {
      let chunk = "";
      for (const ch of word) {
        const nextChunk = chunk + ch;
        if (chunk && ctx.measureText(nextChunk).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = nextChunk;
        }
      }
      currentLine = chunk;
    } else {
      currentLine = word;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.length ? lines : [""];
}

/**
 * Formats an instructor entry for display.
 */
function formatInstructorLine(entry) {
  if (entry.name && entry.instructorId) {
    return `${entry.name}  ·  ${entry.instructorId}`;
  }
  return entry.name || entry.instructorId;
}

/**
 * Renders a captured video frame or image element with an embedded top header
 * containing the session heading and all participating instructors, returning a JPEG Blob.
 *
 * @param {HTMLVideoElement | HTMLImageElement} source
 * @param {string} heading
 * @param {Array<{name: string, instructorId: string}>} instructors
 * @returns {Promise<{blob: Blob, width: number, height: number, mimeType: string}>}
 */
export async function renderCaptionedPhoto(source, heading, instructors) {
  const sourceWidth = source.videoWidth || source.naturalWidth;
  const sourceHeight = source.videoHeight || source.naturalHeight;

  if (!sourceWidth || !sourceHeight) {
    throw new Error("Camera frame is not ready yet.");
  }

  // Cap max width at 1920px while preserving aspect ratio
  const scale = Math.min(1, 1920 / sourceWidth);
  const photoWidth = Math.max(1, Math.round(sourceWidth * scale));
  const photoHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("HTML Canvas 2D context is unavailable.");
  }

  const entries = normalizeInstructors(instructors);
  const cleanHeading = (heading || "").trim() || "GROOMING SESSION";

  // Responsive typography & spacing scaled to photo width
  const padX = Math.max(24, Math.round(photoWidth * 0.036));
  const padTop = Math.max(22, Math.round(photoWidth * 0.028));
  const padBottom = Math.max(20, Math.round(photoWidth * 0.026));
  const accentHeight = Math.max(4, Math.round(photoWidth * 0.004));

  const headingSize = Math.max(20, Math.round(photoWidth * 0.03));
  const headingLineHeight = Math.round(headingSize * 1.25);

  const metaSize = Math.max(11, Math.round(photoWidth * 0.013));
  const detailSize = Math.max(14, Math.round(photoWidth * 0.0175));
  const detailLineHeight = Math.round(detailSize * 1.42);
  const itemSpacing = Math.round(detailSize * 0.48);

  // Measure heading
  ctx.font = `700 ${headingSize}px ${FONT_FAMILY}`;
  const headingLines = wrapText(ctx, cleanHeading, photoWidth - padX * 2);

  // Determine 1 or 2 columns based on width and instructor count
  const useTwoColumns = photoWidth >= 680 && entries.length > 2;
  const columnGap = Math.max(24, Math.round(photoWidth * 0.035));
  const columnWidth = useTwoColumns
    ? (photoWidth - padX * 2 - columnGap) / 2
    : photoWidth - padX * 2;

  // Measure wrapped lines for each instructor
  ctx.font = `500 ${detailSize}px ${FONT_FAMILY}`;
  const bulletReserve = Math.round(detailSize * 1.15);
  const textMaxWidth = Math.max(80, columnWidth - bulletReserve);

  const measuredEntries = entries.map((entry, idx) => {
    const label = formatInstructorLine(entry);
    const lines = wrapText(ctx, label, textMaxWidth);
    const blockHeight = lines.length * detailLineHeight + itemSpacing;
    return {
      index: idx + 1,
      entry,
      lines,
      blockHeight,
    };
  });

  // Split into columns (top-to-bottom per column)
  const splitIndex = useTwoColumns ? Math.ceil(measuredEntries.length / 2) : measuredEntries.length;
  const leftCol = measuredEntries.slice(0, splitIndex);
  const rightCol = useTwoColumns ? measuredEntries.slice(splitIndex) : [];

  const leftHeight = leftCol.reduce((sum, item) => sum + item.blockHeight, 0);
  const rightHeight = rightCol.reduce((sum, item) => sum + item.blockHeight, 0);
  const listHeight = measuredEntries.length > 0 ? Math.max(leftHeight, rightHeight) - itemSpacing : 0;

  const headingBlockHeight = headingLines.length * headingLineHeight;
  const subtitleGap = Math.round(headingSize * 0.35);
  const dividerGap = Math.round(detailSize * 0.9);

  const headerHeight =
    accentHeight +
    padTop +
    headingBlockHeight +
    subtitleGap +
    metaSize +
    (measuredEntries.length > 0 ? dividerGap + listHeight : 0) +
    padBottom;

  // Set final canvas dimensions
  canvas.width = photoWidth;
  canvas.height = headerHeight + photoHeight;

  // Draw top navy header background
  ctx.fillStyle = HEADER_BG;
  ctx.fillRect(0, 0, photoWidth, headerHeight);

  // Top royal blue accent bar
  ctx.fillStyle = ACCENT_BLUE;
  ctx.fillRect(0, 0, photoWidth, accentHeight);

  // Draw heading
  let cursorY = accentHeight + padTop;
  ctx.fillStyle = TEXT_PRIMARY;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `700 ${headingSize}px ${FONT_FAMILY}`;

  for (const line of headingLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += headingLineHeight;
  }

  // Draw participant count & timestamp metadata line
  cursorY += subtitleGap * 0.5;
  ctx.fillStyle = TEXT_MUTED;
  ctx.font = `500 ${metaSize}px ${FONT_FAMILY}`;
  const countLabel =
    measuredEntries.length === 1
      ? "1 Participating Instructor"
      : `${measuredEntries.length} Participating Instructors`;
  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  ctx.fillText(`${countLabel}  •  ${dateLabel}`, padX, cursorY);
  cursorY += metaSize;

  // Draw subtle divider and instructor list
  if (measuredEntries.length > 0) {
    const dividerY = cursorY + Math.round(dividerGap * 0.45);
    ctx.fillStyle = HEADER_BORDER;
    ctx.fillRect(padX, dividerY, photoWidth - padX * 2, 1);

    const listStartY = cursorY + dividerGap;

    const drawColumn = (items, startX) => {
      let y = listStartY;
      for (const item of items) {
        // Draw subtle index number
        ctx.fillStyle = TEXT_ID;
        ctx.font = `600 ${Math.max(11, Math.round(detailSize * 0.78))}px monospace`;
        const numStr = String(item.index).padStart(2, "0");
        ctx.fillText(numStr, startX, y + Math.round(detailSize * 0.14));

        // Draw wrapped instructor name + ID
        ctx.fillStyle = TEXT_NAME;
        ctx.font = `500 ${detailSize}px ${FONT_FAMILY}`;
        item.lines.forEach((line, lineIdx) => {
          ctx.fillText(line, startX + bulletReserve, y + lineIdx * detailLineHeight);
        });

        y += item.blockHeight;
      }
    };

    drawColumn(leftCol, padX);
    if (rightCol.length > 0) {
      drawColumn(rightCol, padX + columnWidth + columnGap);
    }
  }

  // Bottom border of header
  ctx.fillStyle = HEADER_BORDER;
  ctx.fillRect(0, headerHeight - 1, photoWidth, 1);

  // Draw original group photo below header
  ctx.drawImage(source, 0, headerHeight, photoWidth, photoHeight);

  // Export as high-quality JPEG Blob
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Failed to encode JPEG image."));
      },
      "image/jpeg",
      0.93
    );
  });

  return {
    blob,
    width: canvas.width,
    height: canvas.height,
    mimeType: "image/jpeg",
  };
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawArrow(ctx, startX, startY, endX, endY, color, strokeWidth, headSize, fontScale) {
  const dx = endX - startX;
  const dy = endY - startY;
  const length = Math.hypot(dx, dy);
  if (length < 4) return;

  const angle = Math.atan2(dy, dx);
  const lineW = Math.max(1.5, strokeWidth * fontScale);
  const headLen = Math.max(6, (Number(headSize) || 13) * fontScale);
  const headAngle = Math.PI / 6.5;

  // Shorten shaft slightly so it meets the base of the arrowhead cleanly
  const shaftEndX = endX - Math.cos(angle) * (headLen * 0.72);
  const shaftEndY = endY - Math.sin(angle) * (headLen * 0.72);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Subtle white contrast halo for readability over any photo background
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = lineW + Math.max(1.5, fontScale * 2);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Main colored shaft
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Arrowhead triangle with subtle white outline
  const p1x = endX - headLen * Math.cos(angle - headAngle);
  const p1y = endY - headLen * Math.sin(angle - headAngle);
  const p2x = endX - headLen * Math.cos(angle + headAngle);
  const p2y = endY - headLen * Math.sin(angle + headAngle);

  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(p1x, p1y);
  ctx.lineTo(p2x, p2y);
  ctx.closePath();

  ctx.lineWidth = Math.max(1.2, fontScale * 1.6);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.restore();
}

/**
 * Renders the photograph with horizontal instructor labels and their
 * connected draggable arrows matching the interactive PhotoLayoutEditor 1:1.
 *
 * @param {HTMLVideoElement | HTMLImageElement} source
 * @param {Array<object>} elements
 * @returns {Promise<{blob: Blob, width: number, height: number, mimeType: string}>}
 */
export async function renderLayoutPhoto(source, elements = []) {
  const sourceWidth = source.videoWidth || source.naturalWidth;
  const sourceHeight = source.videoHeight || source.naturalHeight;

  if (!sourceWidth || !sourceHeight) {
    throw new Error("Photo source is not ready.");
  }

  const scale = Math.min(1, 1920 / sourceWidth);
  const photoWidth = Math.max(1, Math.round(sourceWidth * scale));
  const photoHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = photoWidth;
  canvas.height = photoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("HTML Canvas 2D context is unavailable.");
  }

  // Draw base photograph preserving aspect ratio
  ctx.drawImage(source, 0, 0, photoWidth, photoHeight);

  const fontScale = photoWidth / 1200;

  // Draw all arrows first so labels sit cleanly on top of arrow start points
  for (const el of elements) {
    const nameText = String(el?.name || "").trim();
    const idText = String(el?.instructorId || "").trim();
    if (!el || (!nameText && !idText) || !el.arrow) continue;

    const sx = (el.arrow.startX / 100) * photoWidth;
    const sy = (el.arrow.startY / 100) * photoHeight;
    const ex = (el.arrow.endX / 100) * photoWidth;
    const ey = (el.arrow.endY / 100) * photoHeight;
    drawArrow(
      ctx,
      sx,
      sy,
      ex,
      ey,
      el.arrow.color || "#4169E1",
      el.arrow.strokeWidth || 3,
      el.arrow.headSize || 13,
      fontScale
    );
  }

  // Draw all instructor label boxes
  for (const el of elements) {
    const nameText = String(el?.name || "").trim();
    const idText = String(el?.instructorId || "").trim();
    if (!el || (!nameText && !idText)) continue;

    const boxX = (el.x / 100) * photoWidth;
    const boxY = (el.y / 100) * photoHeight;
    const boxW = (el.width / 100) * photoWidth;
    const boxH = (el.height / 100) * photoHeight;
    const radius = Math.max(0, Math.round((Number(el.borderRadius) ?? 8) * fontScale));

    ctx.save();
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);

    if (el.bgColor && el.bgColor !== "transparent") {
      ctx.fillStyle = el.bgColor;
      ctx.fill();
    }

    const borderW = Math.max(0, Number(el.borderWidth) || 0) * fontScale;
    if (borderW > 0 && el.borderColor && el.borderColor !== "transparent") {
      ctx.lineWidth = Math.max(1, borderW);
      ctx.strokeStyle = el.borderColor;
      ctx.stroke();
    }

    // Clip text inside the box
    ctx.clip();

    const nameSize = Math.max(10, Math.round((Number(el.fontSize) || 20) * fontScale));
    const idSize = Math.max(9, Math.round(nameSize * 0.85));
    const fontFamily = el.fontFamily || FONT_FAMILY;
    const lineGap = Math.max(0, Math.round((Number(el.lineGap) ?? 4) * fontScale));
    const padX = Math.max(8, Math.round(nameSize * 0.55));
    const maxTextWidth = Math.max(20, boxW - padX * 2);

    const align = el.textAlign || "center";
    ctx.fillStyle = el.textColor || "#FFFFFF";
    ctx.textAlign = align;
    ctx.textBaseline = "top";

    ctx.font = `700 ${nameSize}px ${fontFamily}`;
    const nameLines = nameText ? wrapText(ctx, nameText, maxTextWidth) : [];
    const nameLineH = nameSize * 1.2;

    ctx.font = `500 ${idSize}px ${fontFamily}`;
    const idLines = idText ? wrapText(ctx, idText, maxTextWidth) : [];
    const idLineH = idSize * 1.2;

    const totalHeight =
      nameLines.length * nameLineH +
      (nameLines.length > 0 && idLines.length > 0 ? lineGap : 0) +
      idLines.length * idLineH;

    let cursorY = boxY + Math.max(2, (boxH - totalHeight) / 2);
    let textX = boxX + boxW / 2;
    if (align === "left") textX = boxX + padX;
    else if (align === "right") textX = boxX + boxW - padX;

    if (nameLines.length > 0) {
      ctx.font = `700 ${nameSize}px ${fontFamily}`;
      for (const line of nameLines) {
        ctx.fillText(line, textX, cursorY);
        cursorY += nameLineH;
      }
      if (idLines.length > 0) cursorY += lineGap;
    }

    if (idLines.length > 0) {
      ctx.font = `500 ${idSize}px ${fontFamily}`;
      for (const line of idLines) {
        ctx.fillText(line, textX, cursorY);
        cursorY += idLineH;
      }
    }

    ctx.restore();
  }

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Failed to encode JPEG image."));
      },
      "image/jpeg",
      0.93
    );
  });

  return {
    blob,
    width: canvas.width,
    height: canvas.height,
    mimeType: "image/jpeg",
  };
}
