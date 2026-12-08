export const FONT_OPTIONS = [
  { label: "Inter", value: "Inter, -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: "Manrope", value: "Manrope, -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: "Georgia (Serif)", value: "Georgia, 'Times New Roman', serif" },
  { label: "Courier (Mono)", value: "'Courier New', Courier, monospace" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
];

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function clampArrow(arrow) {
  if (!arrow) return null;
  return {
    startX: Number(clamp(Number(arrow.startX) ?? 50, 0, 100).toFixed(2)),
    startY: Number(clamp(Number(arrow.startY) ?? 15, 0, 100).toFixed(2)),
    endX: Number(clamp(Number(arrow.endX) ?? 50, 0, 100).toFixed(2)),
    endY: Number(clamp(Number(arrow.endY) ?? 45, 0, 100).toFixed(2)),
    color: arrow.color || "#4169E1",
    strokeWidth: clamp(Number(arrow.strokeWidth) || 3, 1, 10),
    headSize: clamp(Number(arrow.headSize) || 13, 6, 28),
  };
}

export function clampElement(el) {
  const width = clamp(Number(el.width) || 14, 6, 100);
  const height = clamp(Number(el.height) || 10, 5, 100);
  const x = clamp(Number(el.x) || 0, 0, 100 - width);
  const y = clamp(Number(el.y) || 0, 0, 100 - height);
  return {
    ...el,
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
    arrow: el.arrow ? clampArrow(el.arrow) : undefined,
  };
}

function getAutoFontSize(count) {
  if (count <= 3) return 18;
  if (count <= 5) return 15;
  if (count <= 7) return 13;
  return 11;
}

/**
 * Generates a single horizontal row of evenly spaced, compact instructor labels
 * across the top of the photo, each with a connected draggable arrow pointing down.
 */
export function createDefaultLayout(instructors, rowGap = null) {
  const activeInstructors = (instructors || []).filter(
    (inst) => (inst.name || "").trim() || (inst.instructorId || "").trim()
  );

  const count = activeInstructors.length;
  if (count === 0) return [];

  const marginX = 2;
  const usableWidth = 100 - marginX * 2;
  const gapX = rowGap !== null ? clamp(Number(rowGap), 0, 6) : count > 5 ? 1.0 : 1.5;
  const labelWidth = Math.max(6, (usableWidth - gapX * (count - 1)) / count);
  const labelHeight = count > 6 ? 9.5 : 10.5;
  const labelY = 3;
  const fontSize = getAutoFontSize(count);

  return activeInstructors.map((inst, idx) => {
    const uid = inst.uid || `idx-${idx}`;
    const x = marginX + idx * (labelWidth + gapX);
    const centerX = x + labelWidth / 2;
    const startY = labelY + labelHeight;
    // Slight stagger in default tip depth for visual clarity when 6-7 instructors are present
    const endY = clamp(startY + (idx % 2 === 0 ? 24 : 30), 22, 85);

    return clampElement({
      id: `inst-${uid}`,
      type: "instructor",
      uid,
      label: `Instructor ${idx + 1}`,
      name: (inst.name || "").trim(),
      instructorId: (inst.instructorId || "").trim(),
      x,
      y: labelY,
      width: labelWidth,
      height: labelHeight,
      fontSize,
      fontWeight: 600,
      fontFamily: FONT_OPTIONS[0].value,
      textColor: "#FFFFFF",
      bgColor: "#17243A",
      borderColor: "#4169E1",
      borderWidth: 1,
      borderRadius: 7,
      lineGap: 3,
      textAlign: "center",
      arrow: {
        startX: centerX,
        startY,
        endX: centerX,
        endY,
        color: "#4169E1",
        strokeWidth: 3,
        headSize: 13,
      },
    });
  });
}

/**
 * Syncs existing instructor labels and arrows with updated/reordered/added/removed
 * instructors while preserving customized positions, arrows, and styles.
 */
export function syncLayoutWithSession(prevElements, instructors) {
  if (!Array.isArray(prevElements) || prevElements.length === 0) {
    return createDefaultLayout(instructors);
  }

  const prevMap = new Map(prevElements.map((el) => [el.id, el]));
  const defaults = createDefaultLayout(instructors);

  return defaults.map((defEl) => {
    const existing = prevMap.get(defEl.id);
    if (!existing) return defEl;
    return {
      ...existing,
      label: defEl.label,
      name: defEl.name,
      instructorId: defEl.instructorId,
      arrow: existing.arrow || defEl.arrow,
    };
  });
}
