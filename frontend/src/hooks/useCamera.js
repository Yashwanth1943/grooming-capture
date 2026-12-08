import { useCallback, useEffect, useRef, useState } from "react";

function formatCameraError(err) {
  if (!err) return "Unable to access camera.";
  switch (err.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera permission was denied. Allow camera access in your browser settings and try again.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No camera device was detected. Connect a camera and try again.";
    case "NotReadableError":
    case "TrackStartError":
      return "Camera is currently in use by another application or tab.";
    case "OverconstrainedError":
      return "Selected camera does not support the requested resolution.";
    case "SecurityError":
      return "Camera access requires a secure context (HTTPS or localhost).";
    default:
      return err.message || "Unable to open camera. Verify permissions and device availability.";
  }
}

export function useCamera() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [streaming, setStreaming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreaming(false);
    setStarting(false);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = allDevices.filter((d) => d.kind === "videoinput");
      setDevices(videoInputs);
      return videoInputs;
    } catch {
      return [];
    }
  }, []);

  // Attach stream to video element once streaming becomes true and video element mounts
  useEffect(() => {
    const videoEl = videoRef.current;
    if (streaming && videoEl && streamRef.current && videoEl.srcObject !== streamRef.current) {
      videoEl.srcObject = streamRef.current;
      videoEl.play().catch(() => {});
    }
  }, [streaming]);

  const startCamera = useCallback(
    async (deviceIdOverride) => {
      setError("");
      setStarting(true);

      if (!navigator.mediaDevices?.getUserMedia) {
        setStarting(false);
        setError("Camera API is unavailable in this browser or context (requires HTTPS or localhost).");
        return false;
      }

      // Stop any existing stream first
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      const targetDeviceId =
        typeof deviceIdOverride === "string" ? deviceIdOverride : selectedDeviceId;

      const videoConstraints = targetDeviceId
        ? {
            deviceId: { exact: targetDeviceId },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          }
        : {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          };

      try {
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
        } catch (constraintErr) {
          if (constraintErr.name === "OverconstrainedError") {
            stream = await navigator.mediaDevices.getUserMedia({
              video: targetDeviceId ? { deviceId: { exact: targetDeviceId } } : true,
              audio: false,
            });
          } else {
            throw constraintErr;
          }
        }

        streamRef.current = stream;

        // Track active device ID if available
        const activeTrack = stream.getVideoTracks()[0];
        const settings = activeTrack?.getSettings?.();
        if (settings?.deviceId) {
          setSelectedDeviceId(settings.deviceId);
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setStreaming(true);
        setStarting(false);
        await refreshDevices();
        return true;
      } catch (err) {
        stopCamera();
        setError(formatCameraError(err));
        return false;
      }
    },
    [selectedDeviceId, refreshDevices, stopCamera]
  );

  const selectDevice = useCallback(
    async (deviceId) => {
      setSelectedDeviceId(deviceId);
      if (streaming) {
        await startCamera(deviceId);
      }
    },
    [streaming, startCamera]
  );

  useEffect(() => {
    refreshDevices();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [refreshDevices]);

  return {
    videoRef,
    streaming,
    starting,
    error,
    setError,
    devices,
    selectedDeviceId,
    startCamera,
    stopCamera,
    selectDevice,
  };
}
