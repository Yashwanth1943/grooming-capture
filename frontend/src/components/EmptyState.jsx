import { Camera, Images, Search } from "lucide-react";

export function EmptyState({ hasSearch, onClearSearch, onGoCapture }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        {hasSearch ? <Search size={26} /> : <Images size={26} />}
      </div>
      <h3>{hasSearch ? "No matching photographs" : "No saved photographs yet"}</h3>
      <p>
        {hasSearch
          ? "No sessions matched that instructor name, ID, or heading."
          : "Captured group photographs saved locally on this device will appear here."}
      </p>
      {hasSearch ? (
        <button type="button" className="secondary-button" onClick={onClearSearch}>
          Clear Search
        </button>
      ) : (
        <button type="button" className="primary-button" onClick={onGoCapture}>
          <Camera size={16} />
          <span>Capture First Photo</span>
        </button>
      )}
    </div>
  );
}
