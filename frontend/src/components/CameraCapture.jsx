import { AlertCircle, Camera, Upload, Video, VideoOff } from "lucide-react";

export function CameraCapture({
  videoRef,
  streaming,
  starting,
  error,
  devices,
  selectedDeviceId,
  onSelectDevice,
  onStartCamera,
  onStopCamera,
  onCapturePhoto,
  capturing,
  onUploadClick,
  uploading,
}) {
  return (
    <div className="camera-workspace-body">
      <div className="camera-stage" aria-label="Camera preview stage">
        {streaming ? (
          <video
            ref={videoRef}
            className="camera-video"
            autoPlay
            playsInline
            muted
          />
        ) : (
          <div className="camera-placeholder">
            <div className="camera-placeholder-icon">
              <Camera size={28} />
            </div>
            <strong>Camera Preview</strong>
            <span>
              Click Start Camera to activate your device camera and frame the group.
            </span>
          </div>
        )}

        {streaming && (
          <div className="camera-live-badge">
            <span className="live-pulse" />
            LIVE
          </div>
        )}
      </div>

      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="camera-controls-bar">
        {devices.length > 1 && (
          <div className="camera-device-select">
            <label htmlFor="camera-select" className="sr-only">
              Select camera
            </label>
            <select
              id="camera-select"
              className="select-input"
              value={selectedDeviceId}
              onChange={(e) => onSelectDevice(e.target.value)}
            >
              {devices.map((device, index) => (
                <option key={device.deviceId || index} value={device.deviceId}>
                  {device.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="camera-buttons">
          {!streaming ? (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={() => onStartCamera()}
                disabled={starting || uploading}
              >
                <Video size={17} />
                <span>{starting ? "Starting Camera..." : "Start Camera"}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={onUploadClick}
                disabled={starting || uploading}
              >
                <Upload size={17} />
                <span>{uploading ? "Processing..." : "Upload Photo"}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={onStopCamera}
              >
                <VideoOff size={17} />
                <span>Stop Camera</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={onUploadClick}
                disabled={capturing || uploading}
              >
                <Upload size={17} />
                <span>{uploading ? "Processing..." : "Upload Photo"}</span>
              </button>
              <button
                type="button"
                className="primary-button capture-button"
                onClick={onCapturePhoto}
                disabled={capturing || uploading}
              >
                <Camera size={17} />
                <span>{capturing ? "Processing..." : "Capture Photo"}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
