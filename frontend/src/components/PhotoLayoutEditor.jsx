import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Download,
  Grid,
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
  onResetLayout,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onRetake,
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
  const [stageWidth, setStageWidth] = useState(800);
  const [selectedId, setSelectedId] = useState(elements[0]?.id || "");
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [guides, setGuides] = useState({ x: null, y: null });

  // Measure stage width for 1:1 font and spacing scaling with Canvas
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setStageWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(el);
    setStageWidth(el.clientWidth || 800);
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
  const fontScale = stageWidth / 1200;

  const updateSelected = (patch, recordHistory = true) => {
    if (!selectedElement) return;
    const next = elements.map((el) =>
      el.id === selectedElement.id ? clampElement({ ...el, ...patch }) : el
    );
    onChangeElements(next, recordHistory);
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
      origEl: { ...el },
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
        const centerY = nextY + item.height / 2;
        if (Math.abs(centerX - 50) < 1.3) {
          nextX = 50 - item.width / 2;
          nextGuideX = 50;
        }
        if (Math.abs(centerY - 50) < 1.3) {
          nextY = 50 - item.height / 2;
          nextGuideY = 50;
        }

        if (nextGuideX === null) {
          for (const other of drag.snapshotBefore) {
            if (other.id === item.id) continue;
            if (Math.abs(nextX - other.x) < 1.1) {
              nextX = other.x;
              nextGuideX = other.x;
              break;
            }
          }
        }

        return clampElement({ ...item, x: nextX, y: nextY });
      }

      let nextW = clamp(drag.origEl.width + dxPct, 8, 100 - drag.origEl.x);
      let nextH = clamp(drag.origEl.height + dyPct, 5, 100 - drag.origEl.y);
      if (snapToGrid) {
        nextW = clamp(snapValue(nextW, 2), 8, 100 - drag.origEl.x);
        nextH = clamp(snapValue(nextH, 2), 5, 100 - drag.origEl.y);
      }
      return clampElement({ ...item, width: nextW, height: nextH });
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
            Select instructor box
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
          <button
            type="button"
            className="secondary-button small-button"
            onClick={onResetLayout}
            title="Reset positions and styles"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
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

        {elements.map((el) => {
          const nameText = String(el.name || "").trim();
          const idText = String(el.instructorId || "").trim();
          if (!nameText && !idText) return null;

          const isSelected = el.id === selectedElement?.id;
          const namePx = Math.max(8, Math.round((el.fontSize || 20) * fontScale));
          const idPx = Math.max(7, Math.round(namePx * 0.85));
          const gapPx = Math.max(0, Math.round((el.lineGap ?? 4) * fontScale));
          const radiusPx = Math.max(0, Math.round((el.borderRadius ?? 8) * fontScale));
          const borderPx =
            (Number(el.borderWidth) || 0) > 0
              ? Math.max(1, Math.round(el.borderWidth * fontScale))
              : 0;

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
              }}
              onPointerDown={(e) => handleElementPointerDown(e, el, "move")}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedId(el.id);
              }}
            >
              {nameText && (
                <span className="layout-box-name" style={{ fontSize: `${namePx}px` }}>
                  {nameText}
                </span>
              )}
              {idText && (
                <span className="layout-box-id" style={{ fontSize: `${idPx}px` }}>
                  {idText}
                </span>
              )}
              {isSelected && (
                <div
                  className="layout-resize-handle"
                  aria-label={`Resize ${el.label}`}
                  onPointerDown={(e) => handleElementPointerDown(e, el, "resize")}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Instructor Box Style & Dimension Inspector */}
      {selectedElement && (
        <div className="element-inspector" aria-label="Selected box controls">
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
                min={10}
                max={64}
                className="text-input"
                value={selectedElement.fontSize}
                onChange={(e) =>
                  updateSelected({ fontSize: clamp(Number(e.target.value) || 20, 10, 64) })
                }
              />
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-line-gap">
                Line Spacing
              </label>
              <input
                id="insp-line-gap"
                type="number"
                min={0}
                max={24}
                className="text-input"
                value={selectedElement.lineGap ?? 4}
                onChange={(e) =>
                  updateSelected({ lineGap: clamp(Number(e.target.value) || 0, 0, 24) })
                }
              />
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
                value={selectedElement.borderRadius ?? 8}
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
                Background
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

            <div className="inspector-control">
              <label className="field-label" htmlFor="insp-border-color">
                Border (px / Color)
              </label>
              <div className="bg-color-row">
                <input
                  id="insp-border-width"
                  type="number"
                  min={0}
                  max={8}
                  aria-label="Border width"
                  className="text-input border-width-input"
                  value={selectedElement.borderWidth ?? 1}
                  onChange={(e) =>
                    updateSelected({
                      borderWidth: clamp(Number(e.target.value) || 0, 0, 8),
                    })
                  }
                />
                <input
                  id="insp-border-color"
                  type="color"
                  className="color-input"
                  disabled={(selectedElement.borderWidth ?? 1) === 0}
                  value={selectedElement.borderColor || "#4169E1"}
                  onChange={(e) => updateSelected({ borderColor: e.target.value })}
                />
              </div>
            </div>

            <div className="inspector-control small">
              <label className="field-label" htmlFor="insp-width">
                Width (%)
              </label>
              <input
                id="insp-width"
                type="number"
                min={8}
                max={100}
                step={1}
                className="text-input"
                value={Math.round(selectedElement.width)}
                onChange={(e) =>
                  updateSelected({ width: clamp(Number(e.target.value) || 24, 8, 100) })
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
        </div>
      )}

      {/* Meta & Action Buttons */}
      <div className="captured-meta-bar">
        <span>
          Source: {rawPhoto.width} × {rawPhoto.height}px · Drag boxes or resize from
          corner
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
