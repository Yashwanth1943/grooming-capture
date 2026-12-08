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

export function clampElement(el) {
  const width = clamp(Number(el.width) || 24, 8, 100);
  const height = clamp(Number(el.height) || 10, 5, 100);
  const x = clamp(Number(el.x) || 0, 0, 100 - width);
  const y = clamp(Number(el.y) || 0, 0, 100 - height);
  return {
    ...el,
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
  };
}

/**
 * Generates a clean default layout with ONE box per participating instructor
 * (name on line 1, ID on line 2, both centered). No heading box is added.
 */
export function createDefaultLayout(instructors) {
  const activeInstructors = (instructors || []).filter(
    (inst) => (inst.name || "").trim() || (inst.instructorId || "").trim()
  );

  const cols = activeInstructors.length > 3 ? 2 : 1;
  const startY = 4;
  const rowStep = 12;

  return activeInstructors.map((inst, idx) => {
    const uid = inst.uid || `idx-${idx}`;
    const col = cols === 2 ? idx % 2 : 0;
    const row = cols === 2 ? Math.floor(idx / 2) : idx;
    const y = clamp(startY + row * rowStep, 2, 86);
    const x = cols === 2 ? (col === 0 ? 4 : 52) : 4;
    const width = cols === 2 ? 44 : 46;

    return clampElement({
      id: `inst-${uid}`,
      type: "instructor",
      uid,
      label: `Instructor ${idx + 1}`,
      name: (inst.name || "").trim(),
      instructorId: (inst.instructorId || "").trim(),
      x,
      y,
      width,
      height: 10,
      fontSize: 20,
      fontWeight: 600,
      fontFamily: FONT_OPTIONS[0].value,
      textColor: "#FFFFFF",
      bgColor: "#17243A",
      borderColor: "#4169E1",
      borderWidth: 1,
      borderRadius: 8,
      lineGap: 4,
    });
  });
}

/**
 * Syncs existing instructor boxes with updated/reordered/added/removed instructors
 * while preserving each box's custom position, size, and styling.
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
    };
  });
}
