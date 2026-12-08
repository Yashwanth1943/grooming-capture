import { Camera, HardDrive, Images } from "lucide-react";

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

export function Navbar({ activePage, onNavigate, sessionCount, storageInfo }) {
  const storageLabel = storageInfo?.supported
    ? `${storageInfo.persisted ? "Local DB · Persistent" : "Local IndexedDB"} · ${formatBytes(
        storageInfo.usage
      )}`
    : "Local Browser Storage";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <Camera size={20} strokeWidth={2.2} />
          </div>
          <div className="brand-text">
            <strong>Grooming Capture</strong>
            <span>Office Photo Workspace</span>
          </div>
        </div>

        <nav className="main-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-tab ${activePage === "capture" ? "active" : ""}`}
            onClick={() => onNavigate("capture")}
          >
            <Camera size={16} />
            <span>Capture</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activePage === "library" ? "active" : ""}`}
            onClick={() => onNavigate("library")}
          >
            <Images size={16} />
            <span>Photo Library</span>
            <span className="nav-count">{sessionCount}</span>
          </button>
        </nav>

        <div
          className="storage-pill"
          title="All photographs and session metadata are stored locally on this device using IndexedDB."
        >
          <span className={`storage-dot ${storageInfo?.persisted ? "persisted" : ""}`} />
          <HardDrive size={14} />
          <span>{storageLabel}</span>
        </div>
      </div>
    </header>
  );
}
