import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  BookmarkCheck,
  Camera,
  CheckCircle2,
  Download,
  Grid,
  MoveDown,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Undo2,
  Upload,
} from "lucide-react";
import { clamp, clampElement, FONT_OPTIONS } from "../lib/layoutModel";

function snapValue(val, step = 2) {
  return Math.round(val / step) * step;
}

export function PhotoLayoutEditor({
  rawPhoto,
  elements,
  onChangeElements,
  onResetElement,
  onResetLayout,
  onSaveDefault,
  savingDefault,
  defaultSaved,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onRetake,
  onNewSession,
  onReplaceUpload,
  onUseCamera,
  onDownload,
  onSave,
  saving,
  saved,
  uploading,
  exporting,
}) {
  const stageRef = useRef(null);
  const dragStateRef = useRef(null);
  const [stageSize, setStageSize] = useState({ width: 800, height: 500 });
  const [selectedId, setSelectedId] = useState(elements[0]?.id || "");
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [guides, setGuides] = useState({ x: null, y: null });

  // Measure stage dimensions for 1:1 font, spacing, and SVG arrow scaling
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          setStageSize({ width: w, height: h });
        }
      }
    });
    observer.observe(el);
    if (el.clientWidth > 0 && el.clientHeight > 0) {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    }
    return () => observer.disconnect();
  }, []);

  // Ensure selectedId stays valid when instructors are added/removed
  useEffect(() => {
    if (elements.length > 0 && !elements.some((el) => el.id === selectedId)) {
      setSelectedId(elements[0].id);
    }
  }, [elements, selectedId]);

  const selectedElement =
    elements.find((el) => el.id === selectedId) || elements[0] || null;
  const fontScale = stageSize.width / 1200;

  const updateSelected = (patch, recordHistory = true) => {
    if (!selectedElement) return;
    const next = elements.map((el) =>
      el.id === selectedElement.id ? clampElement({ ...el, ...patch }) : el
    );
    onChangeElements(next, recordHistory);
  };

  const updateSelectedArrow = (arrowPatch, recordHistory = true) => {
    if (!selectedElement) return;
    const next = elements.map((el) =>
      el.id === selectedElement.id
        ? clampElement({
            ...el,
            arrow: { ...(el.arrow || {}), ...arrowPatch },
          })
        : el
    );
    onChangeElements(next, recordHistory);
  };

  const handleResetSelectedArrow = () => {
    if (!selectedElement) return;
    const centerX = selectedElement.x + selectedElement.width / 2;
    const startY = selectedElement.y + selectedElement.height;
    updateSelectedArrow({
      startX: centerX,
      startY,
      endX: centerX,
      endY: clamp(startY + 24, 15, 88),
    });
  };

  const handleElementPointerDown = (e, el, mode = "move") => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(el.id);

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);

    dragStateRef.current = {
      id: el.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      stageWidth: rect.width,
      stageHeight: rect.height,
      origEl: { ...el, arrow: el.arrow ? { ...el.arrow } : null },
      snapshotBefore: elements,
      moved: false,
    };
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    const dxPct = ((e.clientX - drag.startX) / drag.stageWidth) * 100;
    const dyPct = ((e.clientY - drag.startY) / drag.stageHeight) * 100;

    if (Math.abs(dxPct) > 0.1 || Math.abs(dyPct) > 0.1) {
      drag.moved = true;
    }

    let nextGuideX = null;
    let nextGuideY = null;

    const next = drag.snapshotBefore.map((item) => {
      if (item.id !== drag.id) return item;

      if (drag.mode === "move") {
        let nextX = drag.origEl.x + dxPct;
        let nextY = drag.origEl.y + dyPct;

        if (snapToGrid) {
          nextX = snapValue(nextX, 2);
          nextY = snapValue(nextY, 2);
        }

        const centerX = nextX + item.width / 2;
        if (Math.abs(centerX - 50) < 1.2) {
          nextX = 50 - item.width / 2;
          nextGuideX = 50;
        }
        for (const other of drag.snapshotBefore) {
          if (other.id === item.id) continue;
          if (Math.abs(nextY - other.y) < 1.1) {
            nextY = other.y;
            nextGuideY = other.y;
            break;
          }
        }

        const clamped = clampElement({ ...item, x: nextX, y: nextY });
        const appliedDx = clamped.x - drag.origEl.x;
        const appliedDy = clamped.y - drag.origEl.y;

        return clampElement({
          ...clamped,
          arrow: drag.origEl.arrow
            ? {
                ...drag.origEl.arrow,
                startX: drag.origEl.arrow.startX + appliedDx,
                startY: drag.origEl.arrow.startY + appliedDy,
              }
            : undefined,
        });
      }

      if (drag.mode.startsWith("resize")) {
        let nextX = drag.origEl.x;
        let nextY = drag.origEl.y;
        let nextW = drag.origEl.width;
        let nextH = drag.origEl.height;

        if (drag.mode === "resize-e" || drag.mode === "resize-se") {
          nextW = clamp(drag.origEl.width + dxPct, 6, 100 - drag.origEl.x);
        }
        if (drag.mode === "resize-s" || drag.mode === "resize-se") {
          nextH = clamp(drag.origEl.height + dyPct, 5, 100 - drag.origEl.y);
        }
        if (drag.mode === "resize-w") {
          const maxLeft = drag.origEl.x + drag.origEl.width - 6;
          nextX = clamp(drag.origEl.x + dxPct, 0, maxLeft);
          nextW = drag.origEl.width + (drag.origEl.x - nextX);
        }
        if (drag.mode === "resize-n") {
          const maxTop = drag.origEl.y + drag.origEl.height - 5;
          nextY = clamp(drag.origEl.y + dyPct, 0, maxTop);
          nextH = drag.origEl.height + (drag.origEl.y - nextY);
        }

        if (snapToGrid) {
          nextW = clamp(snapValue(nextW, 2), 6, 100 - nextX);
          nextH = clamp(snapValue(nextH, 2), 5, 100 - nextY);
        }

        return clampElement({ ...item, x: nextX, y: nextY, width: nextW, height: nextH });
      }

      if (drag.mode === "arrow-start" && drag.origEl.arrow) {
        let sx = drag.origEl.arrow.startX + dxPct;
        let sy = drag.origEl.arrow.startY + dyPct;
        if (snapToGrid) {
          sx = snapValue(sx, 2);
          sy = snapValue(sy, 2);
        }
        return clampElement({
          ...item,
          arrow: { ...drag.origEl.arrow, startX: sx, startY: sy },
        });
      }

      if (drag.mode === "arrow-tip" && drag.origEl.arrow) {
        let ex = drag.origEl.arrow.endX + dxPct;
        let ey = drag.origEl.arrow.endY + dyPct;
        if (snapToGrid) {
          ex = snapValue(ex, 2);
          ey = snapValue(ey, 2);
        }
        return clampElement({
          ...item,
          arrow: { ...drag.origEl.arrow, endX: ex, endY: ey },
        });
      }

      return item;
    });

    setGuides({ x: nextGuideX, y: nextGuideY });
    onChangeElements(next, false);
  };

  const handlePointerUp = () => {
    const drag = dragStateRef.current;
    if (!drag) return;
    dragStateRef.current = null;
    setGuides({ x: null, y: null });

    if (drag.moved) {
      onChangeElements(elements, true, drag.snapshotBefore);
    }
  };

  const isUpload = rawPhoto?.source === "upload";

  return (
    <div className="layout-editor-wrap">
      {/* Toolbar */}
      <div className="layout-toolbar">
        <div className="layout-toolbar-left">
          <label htmlFor="element-selector" className="sr-only">
            Select instructor
          </label>
          <select
            id="element-selector"
            className="select-input layout-select"
            value={selectedElement?.id || ""}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={elements.length === 0}
          >
            {elements.length === 0 ? (
              <option value="">No active instructors</option>
            ) : (
              elements.map((el) => (
                <option key={el.id} value={el.id}>
                  {el.label}: {[el.name, el.instructorId].filter(Boolean).join(" · ")}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="layout-toolbar-actions">
          <button
            type="button"
            className={`secondary-button small-button ${snapToGrid ? "active-toggle" : ""}`}
            onClick={() => setSnapToGrid((v) => !v)}
            title="Toggle snap to 2% grid"
            aria-pressed={snapToGrid}
          >
            <Grid size={14} />
            <span>Snap</span>
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo"
            aria-label="Undo layout change"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo"
            aria-label="Redo layout change"
          >
            <Redo2 size={15} />
          </button>
          {selectedElement && (
            <button
              type="button"
              className="secondary-button small-button"
              onClick={() => onResetElement(selectedElement.id)}
              title="Reset selected instructor label and arrow"
            >
              <span>Reset Item</span>
            </button>
          )}
          <button
            type="button"
            className="secondary-button small-button"
            onClick={onResetLayout}
            title="Reset all labels and arrows"
          >
            <RotateCcw size={14} />
            <span>Reset All</span>
          </button>
          <button
            type="button"
            className={`secondary-button small-button ${defaultSaved ? "active-toggle" : ""}`}
            onClick={onSaveDefault}
            disabled={savingDefault}
            title="Save instructor names, label sizes, styles, and arrow preferences as default for future sessions"
          >
            <BookmarkCheck size={14} />
            <span>
              {savingDefault ? "Saving..." : defaultSaved ? "Default Saved" : "Save Default"}
            </span>
          </button>
        </div>
      </div>

      {/* Interactive Photo Canvas */}
      <div
        ref={stageRef}
        className={`layout-stage ${snapToGrid ? "show-grid" : ""}`}
        style={{ aspectRatio: `${rawPhoto.width} / ${rawPhoto.height}` }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <img
          src={rawPhoto.previewUrl}
          alt="Captured group photograph"
          className="layout-base-photo"
          draggable={false}
        />

        {guides.x !== null && (
          <div className="guide-line guide-v" style={{ left: `${guides.x}%` }} />
        )}
        {guides.y !== null && (
          <div className="guide-line guide-h" style={{ top: `${guides.y}%` }} />
        )}

        {/* SVG Arrow Layer */}
        <svg
          className="layout-arrows-svg"
          viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
          preserveAspectRatio="none"
        >
          {elements.map((el) => {
            const nameText = String(el.name || "").trim();
            const idText = String(el.instructorId || "").trim();
            if ((!nameText && !idText) || !el.arrow) return null;

            const isSelected = el.id === selectedElement?.id;
            const sx = (el.arrow.startX / 100) * stageSize.width;
            const sy = (el.arrow.startY / 100) * stageSize.height;
            const ex = (el.arrow.endX / 100) * stageSize.width;
            const ey = (el.arrow.endY / 100) * stageSize.height;

            const dx = ex - sx;
            const dy = ey - sy;
            const len = Math.hypot(dx, dy);
            const angle = Math.atan2(dy, dx);
            const lineW = Math.max(1.5, (el.arrow.strokeWidth || 3) * fontScale);
            const headLen = Math.max(6, (Number(el.arrow.headSize) || 13) * fontScale);
            const headAngle = Math.PI / 6.5;

            const shaftEndX = len > 4 ? ex - Math.cos(angle) * (headLen * 0.72) : ex;
            const shaftEndY = len > 4 ? ey - Math.sin(angle) * (headLen * 0.72) : ey;
            const p1x = ex - headLen * Math.cos(angle - headAngle);
            const p1y = ey - headLen * Math.sin(angle - headAngle);
            const p2x = ex - headLen * Math.cos(angle + headAngle);
            const p2y = ey - headLen * Math.sin(angle + headAngle);

            const color = el.arrow.color || "#4169E1";
            const handleR = isSelected ? 7 : 5.5;

            return (
              <g
                key={`arrow-${el.id}`}
                data-arrow-id={el.id}
                className={`layout-arrow-group ${isSelected ? "selected" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(el.id);
                }}
              >
                {len >= 4 && (
                  <>
                    <line
                      x1={sx}
                      y1={sy}
                      x2={shaftEndX}
                      y2={shaftEndY}
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth={lineW + Math.max(1.5, fontScale * 2)}
                      strokeLinecap="round"
                    />
                    <line
                      x1={sx}
                      y1={sy}
                      x2={shaftEndX}
                      y2={shaftEndY}
                      stroke={color}
                      strokeWidth={lineW}
                      strokeLinecap="round"
                    />
                    <polygon
                      points={`${ex},${ey} ${p1x},${p1y} ${p2x},${p2y}`}
                      fill={color}
                      stroke="rgba(255,255,255,0.85)"
                      strokeWidth={Math.max(1.2, fontScale * 1.6)}
                      strokeLinejoin="round"
                    />
                  </>
                )}

                <circle
                  cx={sx}
                  cy={sy}
                  r={handleR - 1}
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth={2}
                  className="arrow-handle arrow-start-handle"
                  data-arrow-handle={`start-${el.id}`}
                  aria-label={`Move ${el.label} arrow start`}
                  onPointerDown={(e) => handleElementPointerDown(e, el, "arrow-start")}
                />

                <circle
                  cx={ex}
                  cy={ey}
                  r={handleR + 2}
                  fill={isSelected ? color : "rgba(255,255,255,0.9)"}
                  stroke={isSelected ? "#ffffff" : color}
                  strokeWidth={2}
                  className="arrow-handle arrow-tip-handle"
                  data-arrow-handle={`tip-${el.id}`}
                  aria-label={`Move ${el.label} arrow tip`}
                  onPointerDown={(e) => handleElementPointerDown(e, el, "arrow-tip")}
                />
              </g>
            );
          })}
        </svg>

        {/* Instructor Label Boxes */}
        {elements.map((el) => {
          const nameText = String(el.name || "").trim();
          const idText = String(el.instructorId || "").trim();
          if (!nameText && !idText) return null;

          const isSelected = el.id === selectedElement?.id;
          const namePx = Math.max(7, Math.round((el.fontSize || 13) * fontScale));
          const idPx = Math.max(6, Math.round(namePx * 0.85));
          const gapPx = Math.max(0, Math.round((el.lineGap ?? 3) * fontScale));
          const radiusPx = Math.max(0, Math.round((el.borderRadius ?? 7) * fontScale));
          const borderPx =
            (Number(el.borderWidth) || 0) > 0
              ? Math.max(1, Math.round(el.borderWidth * fontScale))
              : 0;
          const align = el.textAlign || "center";

          return (
            <div
              key={el.id}
              data-element-id={el.id}
              role="button"
              tabIndex={0}
              aria-label={`${el.label}: ${nameText} ${idText}`}
              className={`layout-box instructor-photo-box ${isSelected ? "selected" : ""}`}
              style={{
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.width}%`,
                height: `${el.height}%`,
                backgroundColor:
                  el.bgColor === "transparent" ? "transparent" : el.bgColor,
                color: el.textColor || "#FFFFFF",
                fontFamily: el.fontFamily,
                borderRadius: `${radiusPx}px`,
                borderWidth: isSelected ? undefined : `${borderPx}px`,
                borderStyle: borderPx > 0 ? "solid" : "none",
                borderColor: isSelected ? undefined : el.borderColor || "#4169E1",
                gap: `${gapPx}px`,
                textAlign: align,
                alignItems:
                  align === "left"
                    ? "flex-start"
                    : align === "right"
                    ? "flex-end"
                    : "center",
              }}
              onPointerDown={(e) => handleElementPointerDown(e, el, "move")}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedId(el.id);
              }}
            >
              {nameText && (
                <span
                  className="layout-box-name"
                  style={{ fontSize: `${namePx}px`, textAlign: align }}
                >
                  {nameText}
                </span>
              )}
              {idText && (
                <span
                  className="layout-box-id"
                  style={{ fontSize: `${idPx}px`, textAlign: align }}
                >
                  {idText}
                </span>
              )}
              {isSelected && (
                <>
                  <div
                    className="resize-edge resize-n"
                    aria-label={`Resize ${el.label} top`}
                    onPointerDown={(e) => handleElementPointerDown(e, el, "resize-n")}
                  />
                  <div
                    className="resize-edge resize-s"
                    aria-label={`Resize ${el.label} bottom`}
                    onPointerDown={(e) => handleElementPointerDown(e, el, "resize-s")}
                  />
                  <div
                    className="resize-edge resize-w"
                    aria-label={`Resize ${el.label} left`}
                    onPointerDown={(e) => handleElementPointerDown(e, el, "resize-w")}
                  />
                  <div
                    className="resize-edge resize-e"
                    aria-label={`Resize ${el.label} right`}
                    onPointerDown={(e) => handleElementPointerDown(e, el, "resize-e")}
                  />
                  <div
                    className="layout-resize-handle"
                    aria-label={`Resize ${el.label}`}
                    onPointerDown={(e) => handleElementPointerDown(e, el, "resize-se")}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Instructor Label & Arrow Inspector */}
      {selectedElement && (
        <div className="element-inspector" aria-label="Selected label and arrow controls">
          <div className="inspector-row">
            <div className="inspector-control">
              <label className="field-label" htmlFor="insp-font-family">
                Font Family
              </label>
              <select
                id="insp-font-family"
                className="select-input"
                value={selectedElement.fontFamily}
                onChange={(e) => updateSelected({ fontFamily: e.target.value })}
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-font-size">
                Font Size
              </label>
              <input
                id="insp-font-size"
                type="number"
                min={8}
                max={48}
                className="text-input"
                value={selectedElement.fontSize}
                onChange={(e) =>
                  updateSelected({ fontSize: clamp(Number(e.target.value) || 13, 8, 48) })
                }
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-line-gap">
                Line Gap
              </label>
              <input
                id="insp-line-gap"
                type="number"
                min={0}
                max={20}
                className="text-input"
                value={selectedElement.lineGap ?? 3}
                onChange={(e) =>
                  updateSelected({ lineGap: clamp(Number(e.target.value) || 0, 0, 20) })
                }
              />
            </div>

            <div className="inspector-control">
              <span className="field-label">Alignment</span>
              <div className="align-group" role="group" aria-label="Text alignment">
                {[
                  { value: "left", Icon: AlignLeft, label: "Align left" },
                  { value: "center", Icon: AlignCenter, label: "Align center" },
                  { value: "right", Icon: AlignRight, label: "Align right" },
                ].map(({ value, Icon, label }) => (
                  <button
                    key={value}
                    type="button"
                    className={`icon-button ${
                      (selectedElement.textAlign || "center") === value ? "active-align" : ""
                    }`}
                    onClick={() => updateSelected({ textAlign: value })}
                    aria-label={label}
                    aria-pressed={(selectedElement.textAlign || "center") === value}
                  >
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-radius">
                Radius
              </label>
              <input
                id="insp-radius"
                type="number"
                min={0}
                max={32}
                className="text-input"
                value={selectedElement.borderRadius ?? 7}
                onChange={(e) =>
                  updateSelected({
                    borderRadius: clamp(Number(e.target.value) || 0, 0, 32),
                  })
                }
              />
            </div>
          </div>

          <div className="inspector-row">
            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-text-color">
                Text Color
              </label>
              <input
                id="insp-text-color"
                type="color"
                className="color-input"
                value={selectedElement.textColor || "#FFFFFF"}
                onChange={(e) => updateSelected({ textColor: e.target.value })}
              />
            </div>

            <div className="inspector-control">
              <label className="field-label" htmlFor="insp-bg-color">
                Label Background
              </label>
              <div className="bg-color-row">
                <input
                  id="insp-bg-color"
                  type="color"
                  className="color-input"
                  disabled={selectedElement.bgColor === "transparent"}
                  value={
                    selectedElement.bgColor === "transparent"
                      ? "#17243A"
                      : selectedElement.bgColor
                  }
                  onChange={(e) => updateSelected({ bgColor: e.target.value })}
                />
                <button
                  type="button"
                  className={`secondary-button small-button ${
                    selectedElement.bgColor === "transparent" ? "active-toggle" : ""
                  }`}
                  onClick={() =>
                    updateSelected({
                      bgColor:
                        selectedElement.bgColor === "transparent"
                          ? "#17243A"
                          : "transparent",
                    })
                  }
                >
                  Transparent
                </button>
              </div>
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-width">
                Width (%)
              </label>
              <input
                id="insp-width"
                type="number"
                min={6}
                max={100}
                step={1}
                className="text-input"
                value={Math.round(selectedElement.width)}
                onChange={(e) =>
                  updateSelected({ width: clamp(Number(e.target.value) || 14, 6, 100) })
                }
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-height">
                Height (%)
              </label>
              <input
                id="insp-height"
                type="number"
                min={5}
                max={100}
                step={1}
                className="text-input"
                value={Math.round(selectedElement.height)}
                onChange={(e) =>
                  updateSelected({ height: clamp(Number(e.target.value) || 10, 5, 100) })
                }
              />
            </div>
          </div>

          {/* Arrow Customization Row */}
          <div className="inspector-row inspector-arrow-row">
            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-arrow-color">
                Arrow Color
              </label>
              <input
                id="insp-arrow-color"
                type="color"
                className="color-input"
                value={selectedElement.arrow?.color || "#4169E1"}
                onChange={(e) => updateSelectedArrow({ color: e.target.value })}
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-arrow-width">
                Thickness
              </label>
              <input
                id="insp-arrow-width"
                type="number"
                min={1}
                max={10}
                className="text-input"
                value={selectedElement.arrow?.strokeWidth ?? 3}
                onChange={(e) =>
                  updateSelectedArrow({
                    strokeWidth: clamp(Number(e.target.value) || 3, 1, 10),
                  })
                }
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-arrow-head">
                Head Size
              </label>
              <input
                id="insp-arrow-head"
                type="number"
                min={6}
                max={28}
                className="text-input"
                value={selectedElement.arrow?.headSize ?? 13}
                onChange={(e) =>
                  updateSelectedArrow({
                    headSize: clamp(Number(e.target.value) || 13, 6, 28),
                  })
                }
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-arrow-tip-x">
                Tip X (%)
              </label>
              <input
                id="insp-arrow-tip-x"
                type="number"
                min={0}
                max={100}
                className="text-input"
                value={Math.round(selectedElement.arrow?.endX ?? 50)}
                onChange={(e) =>
                  updateSelectedArrow({
                    endX: clamp(Number(e.target.value) || 0, 0, 100),
                  })
                }
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-arrow-tip-y">
                Tip Y (%)
              </label>
              <input
                id="insp-arrow-tip-y"
                type="number"
                min={0}
                max={100}
                className="text-input"
                value={Math.round(selectedElement.arrow?.endY ?? 40)}
                onChange={(e) =>
                  updateSelectedArrow({
                    endY: clamp(Number(e.target.value) || 0, 0, 100),
                  })
                }
              />
            </div>

            <div className="inspector-control">
              <span className="field-label">Arrow Position</span>
              <button
                type="button"
                className="secondary-button small-button"
                onClick={handleResetSelectedArrow}
                title="Snap arrow back to label"
              >
                <MoveDown size={13} />
                <span>Reset Arrow</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Meta & Action Buttons */}
      <div className="captured-meta-bar">
        <span>
          Source: {rawPhoto.width} × {rawPhoto.height}px · Drag edges/corners to resize,
          drag arrow tips to point
        </span>
        {saved && (
          <span className="saved-indicator">
            <CheckCircle2 size={14} />
            Saved to local library
          </span>
        )}
      </div>

      <div className="camera-controls-bar">
        <div className="camera-buttons">
          {isUpload ? (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={onReplaceUpload}
                disabled={uploading || exporting}
              >
                <Upload size={16} />
                <span>{uploading ? "Processing..." : "Replace Photo"}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={onUseCamera}
                disabled={exporting}
              >
                <Camera size={16} />
                <span>Use Camera</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="secondary-button"
              onClick={onRetake}
              disabled={exporting}
            >
              <RefreshCw size={16} />
              <span>Retake</span>
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            onClick={onNewSession}
            disabled={exporting}
          >
            <span>New Session</span>
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={onDownload}
            disabled={exporting}
          >
            <Download size={16} />
            <span>{exporting ? "Rendering..." : "Download JPG"}</span>
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={onSave}
            disabled={saving || saved || exporting}
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : saved ? "Saved Locally" : "Save Locally"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
