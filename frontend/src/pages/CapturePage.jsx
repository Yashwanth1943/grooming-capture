import { useCallback, useEffect, useRef, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { InstructorEditor } from "../components/InstructorEditor";
import { HeaderPreview } from "../components/HeaderPreview";
import { CameraCapture } from "../components/CameraCapture";
import { PhotoLayoutEditor } from "../components/PhotoLayoutEditor";
import { useCamera } from "../hooks/useCamera";
import { normalizeInstructors, renderLayoutPhoto } from "../lib/photoRenderer";
import { createDefaultLayout, syncLayoutWithSession } from "../lib/layoutModel";

function triggerJpgDownload(blob, heading) {
  const slug = (heading || "grooming-session")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const datePart = new Date().toISOString().slice(0, 10);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "grooming-session"}-${datePart}.jpg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isSupportedImageFile(file) {
  if (!file) return false;
  if (file.type === "image/jpeg" || file.type === "image/png") return true;
  return /\.(jpe?g|png)$/i.test(file.name || "");
}

function loadImageElement(objectUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode the selected image file."));
    img.src = objectUrl;
  });
}

async function captureVideoFrameBlob(videoEl) {
  const canvas = document.createElement("canvas");
  canvas.width = videoEl.videoWidth;
  canvas.height = videoEl.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (res) => (res ? resolve(res) : reject(new Error("Failed to capture frame."))),
      "image/jpeg",
      0.95
    );
  });
  return { blob, width: canvas.width, height: canvas.height };
}

export function CapturePage({
  heading,
  onHeadingChange,
  instructors,
  defaultLayoutTemplate,
  onSaveDefaultConfig,
  onNewSession,
  onUpdateInstructor,
  onAddInstructor,
  onRemoveInstructor,
  onMoveInstructor,
  onSaveSession,
  onNotify,
}) {
  const camera = useCamera();
  const fileInputRef = useRef(null);
  const [capturing, setCapturing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rawPhoto, setRawPhoto] = useState(null);
  const [layoutElements, setLayoutElements] = useState([]);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savingDefault, setSavingDefault] = useState(false);
  const [defaultSaved, setDefaultSaved] = useState(false);

  const buildInitialLayout = useCallback(() => {
    if (Array.isArray(defaultLayoutTemplate) && defaultLayoutTemplate.length > 0) {
      return syncLayoutWithSession(defaultLayoutTemplate, instructors);
    }
    return createDefaultLayout(instructors);
  }, [defaultLayoutTemplate, instructors]);

  // Revoke raw photo object URL on replace or unmount
  useEffect(() => {
    const url = rawPhoto?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [rawPhoto]);

  // Keep layout element text synced with Session Details without losing custom positions
  useEffect(() => {
    if (!rawPhoto) return;
    setLayoutElements((prev) => syncLayoutWithSession(prev, instructors));
  }, [instructors, rawPhoto]);

  const handleChangeElements = useCallback(
    (nextElements, recordHistory = true, explicitSnapshot = null) => {
      if (recordHistory) {
        setPast((p) => [...p.slice(-29), explicitSnapshot || layoutElements]);
        setFuture([]);
      }
      setLayoutElements(nextElements);
      setSaved(false);
      setDefaultSaved(false);
    },
    [layoutElements]
  );

  const handleResetElement = useCallback(
    (elementId) => {
      const defaults = createDefaultLayout(instructors);
      const defEl = defaults.find((d) => d.id === elementId);
      if (!defEl) return;
      setPast((p) => [...p.slice(-29), layoutElements]);
      setFuture([]);
      setLayoutElements((prev) => prev.map((el) => (el.id === elementId ? defEl : el)));
      setSaved(false);
      setDefaultSaved(false);
    },
    [instructors, layoutElements]
  );

  const handleSaveDefault = useCallback(async () => {
    if (!onSaveDefaultConfig || savingDefault) return;
    setSavingDefault(true);
    try {
      await onSaveDefaultConfig({
        heading,
        instructors,
        layoutTemplate: layoutElements,
      });
      setDefaultSaved(true);
      onNotify(
        "success",
        "Default instructor names, label sizes, styles, and arrow settings saved."
      );
    } catch (err) {
      onNotify("error", err.message || "Failed to save default configuration.");
    } finally {
      setSavingDefault(false);
    }
  }, [onSaveDefaultConfig, savingDefault, heading, instructors, layoutElements, onNotify]);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [layoutElements, ...f]);
      setLayoutElements(previous);
      setSaved(false);
      return p.slice(0, -1);
    });
  }, [layoutElements]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p, layoutElements]);
      setLayoutElements(next);
      setSaved(false);
      return f.slice(1);
    });
  }, [layoutElements]);

  const handleResetLayout = useCallback(() => {
    setPast((p) => [...p.slice(-29), layoutElements]);
    setFuture([]);
    setLayoutElements(createDefaultLayout(instructors));
    setSaved(false);
  }, [instructors, layoutElements]);

  const handleCapturePhoto = async () => {
    const videoEl = camera.videoRef.current;
    if (!videoEl || !videoEl.videoWidth) {
      camera.setError("Wait for the camera preview to initialize, then capture.");
      return;
    }

    setCapturing(true);
    try {
      const frame = await captureVideoFrameBlob(videoEl);
      const previewUrl = URL.createObjectURL(frame.blob);

      setRawPhoto({
        blob: frame.blob,
        previewUrl,
        width: frame.width,
        height: frame.height,
        source: "camera",
        createdAt: new Date().toISOString(),
      });
      setLayoutElements(buildInitialLayout());
      setPast([]);
      setFuture([]);
      setSaved(false);
      setDefaultSaved(false);
      camera.stopCamera();
      onNotify(
        "success",
        "Photo captured. Drag or style elements on the photo, then download or save."
      );
    } catch (err) {
      camera.setError(err.message || "Failed to capture photograph.");
    } finally {
      setCapturing(false);
    }
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!isSupportedImageFile(file)) {
      onNotify("error", "Please select a JPG, JPEG, or PNG image file.");
      return;
    }

    setUploading(true);
    const previewUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(previewUrl);
      camera.stopCamera();
      setRawPhoto({
        blob: file,
        previewUrl,
        width: img.naturalWidth,
        height: img.naturalHeight,
        source: "upload",
        createdAt: new Date().toISOString(),
      });
      setLayoutElements(buildInitialLayout());
      setPast([]);
      setFuture([]);
      setSaved(false);
      setDefaultSaved(false);
      onNotify(
        "success",
        "Photo loaded into layout editor. Drag or style elements, then download or save."
      );
    } catch (err) {
      URL.revokeObjectURL(previewUrl);
      onNotify("error", err.message || "Failed to load uploaded image.");
    } finally {
      setUploading(false);
    }
  };

  const renderFinalJpg = async () => {
    if (!rawPhoto?.previewUrl) return null;
    const img = await loadImageElement(rawPhoto.previewUrl);
    return renderLayoutPhoto(img, layoutElements);
  };

  const handleUseCamera = () => {
    setRawPhoto(null);
    setLayoutElements([]);
    setPast([]);
    setFuture([]);
    setSaved(false);
  };

  const handleRetake = async () => {
    setRawPhoto(null);
    setLayoutElements([]);
    setPast([]);
    setFuture([]);
    setSaved(false);
    await camera.startCamera();
  };

  const handleNewSession = async () => {
    camera.stopCamera();
    setRawPhoto(null);
    setLayoutElements([]);
    setPast([]);
    setFuture([]);
    setSaved(false);
    setDefaultSaved(false);
    if (onNewSession) {
      await onNewSession();
    }
    onNotify("success", "Started a new session with your saved instructor defaults.");
  };

  const handleDownload = async () => {
    if (!rawPhoto || exporting) return;
    setExporting(true);
    try {
      const rendered = await renderFinalJpg();
      if (rendered?.blob) {
        triggerJpgDownload(rendered.blob, heading);
      }
    } catch (err) {
      onNotify("error", err.message || "Failed to export JPG.");
    } finally {
      setExporting(false);
    }
  };

  const handleSave = async () => {
    if (!rawPhoto || saving || saved || exporting) return;
    setSaving(true);
    try {
      const rendered = await renderFinalJpg();
      if (!rendered?.blob) throw new Error("Failed to render photograph.");

      const cleanHeading = (heading || "").trim() || "GROOMING SESSION";
      const cleanInstructors = normalizeInstructors(instructors);

      await onSaveSession({
        id: crypto.randomUUID(),
        heading: cleanHeading,
        instructors: cleanInstructors,
        imageBlob: rendered.blob,
        createdAt: rawPhoto.createdAt || new Date().toISOString(),
        mimeType: rendered.mimeType,
        width: rendered.width,
        height: rendered.height,
      });
      setSaved(true);
      onNotify("success", "Photograph saved locally to this browser.");
    } catch (err) {
      onNotify("error", err.message || "Failed to save photograph locally.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="capture-grid">
      <div className="capture-left-col">
        <InstructorEditor
          heading={heading}
          onHeadingChange={onHeadingChange}
          instructors={instructors}
          onUpdateInstructor={onUpdateInstructor}
          onAddInstructor={onAddInstructor}
          onRemoveInstructor={onRemoveInstructor}
          onMoveInstructor={onMoveInstructor}
        />

        <HeaderPreview heading={heading} instructors={instructors} />
      </div>

      <div className="capture-right-col">
        <section className="panel camera-panel" aria-label="Camera workspace">
          <div className="panel-header">
            <div>
              <h2>{rawPhoto ? "Photo Layout Editor" : "Camera Workspace"}</h2>
              <p>
                {rawPhoto
                  ? "Drag, resize, and style elements directly on the photograph."
                  : "Frame the group with the camera or upload a photo from your device."}
              </p>
            </div>
            <span className={`badge-neutral ${camera.streaming ? "badge-live" : ""}`}>
              {rawPhoto ? "Layout Editor" : camera.streaming ? "Camera Active" : "Standby"}
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            className="sr-only"
            onChange={handleFileChange}
            aria-label="Upload JPG or PNG photo"
          />

          {rawPhoto ? (
            <PhotoLayoutEditor
              rawPhoto={rawPhoto}
              elements={layoutElements}
              onChangeElements={handleChangeElements}
              onResetElement={handleResetElement}
              onResetLayout={handleResetLayout}
              onSaveDefault={handleSaveDefault}
              savingDefault={savingDefault}
              defaultSaved={defaultSaved}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              onRetake={handleRetake}
              onNewSession={handleNewSession}
              onReplaceUpload={handleTriggerUpload}
              onUseCamera={handleUseCamera}
              onDownload={handleDownload}
              onSave={handleSave}
              saving={saving}
              saved={saved}
              uploading={uploading}
              exporting={exporting}
            />
          ) : (
            <CameraCapture
              videoRef={camera.videoRef}
              streaming={camera.streaming}
              starting={camera.starting}
              error={camera.error}
              devices={camera.devices}
              selectedDeviceId={camera.selectedDeviceId}
              onSelectDevice={camera.selectDevice}
              onStartCamera={camera.startCamera}
              onStopCamera={camera.stopCamera}
              onCapturePhoto={handleCapturePhoto}
              capturing={capturing}
              onUploadClick={handleTriggerUpload}
              uploading={uploading}
            />
          )}

          <div className="camera-footnote">
            <ImageIcon size={14} />
            <span>
              The exact positions, sizes, fonts, and colors shown in the editor are rendered
              into the final JPG.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
