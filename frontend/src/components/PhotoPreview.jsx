import { Camera, CheckCircle2, Download, RefreshCw, Save, Upload } from "lucide-react";

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PhotoPreview({
  captured,
  onRetake,
  onReplaceUpload,
  onUseCamera,
  onDownload,
  onSave,
  saving,
  saved,
  uploading,
}) {
  if (!captured) return null;

  const isUpload = captured.source === "upload";

  return (
    <div className="camera-workspace-body">
      <div className="camera-stage captured-stage">
        <img
          className="captured-image"
          src={captured.previewUrl}
          alt={`Captured ${captured.heading || "Grooming Session"} with instructor header`}
        />
      </div>

      <div className="captured-meta-bar">
        <span>
          JPEG · {captured.width} × {captured.height}px
          {captured.blob?.size ? ` · ${formatFileSize(captured.blob.size)}` : ""}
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
                disabled={uploading}
              >
                <Upload size={16} />
                <span>{uploading ? "Processing..." : "Replace Photo"}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={onUseCamera}
              >
                <Camera size={16} />
                <span>Use Camera</span>
              </button>
            </>
          ) : (
            <button type="button" className="secondary-button" onClick={onRetake}>
              <RefreshCw size={16} />
              <span>Retake</span>
            </button>
          )}
          <button type="button" className="secondary-button" onClick={onDownload}>
            <Download size={16} />
            <span>Download JPG</span>
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={onSave}
            disabled={saving || saved}
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : saved ? "Saved Locally" : "Save Locally"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
