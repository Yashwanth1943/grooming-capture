import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, Search, Trash2, X } from "lucide-react";
import { PhotoCard } from "../components/PhotoCard";
import { EmptyState } from "../components/EmptyState";

function downloadSessionJpg(session) {
  if (!(session?.imageBlob instanceof Blob)) return;
  const slug = (session.heading || "grooming-session")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const url = URL.createObjectURL(session.imageBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "grooming-session"}.jpg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function LibraryPage({
  sessions,
  loading,
  onRefresh,
  onDeleteSession,
  onGoCapture,
}) {
  const [search, setSearch] = useState("");
  const [viewingSession, setViewingSession] = useState(null);
  const [viewingUrl, setViewingUrl] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!(viewingSession?.imageBlob instanceof Blob)) {
      setViewingUrl("");
      return;
    }
    const url = URL.createObjectURL(viewingSession.imageBlob);
    setViewingUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [viewingSession]);

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sessions;

    return sessions.filter((session) => {
      const headingMatch = (session.heading || "").toLowerCase().includes(query);
      if (headingMatch) return true;

      const dateMatch = new Date(session.createdAt)
        .toLocaleString()
        .toLowerCase()
        .includes(query);
      if (dateMatch) return true;

      const instructors = Array.isArray(session.instructors) ? session.instructors : [];
      return instructors.some(
        (inst) =>
          (inst.name || "").toLowerCase().includes(query) ||
          (inst.instructorId || "").toLowerCase().includes(query)
      );
    });
  }, [sessions, search]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await onDeleteSession(pendingDelete.id);
      if (viewingSession?.id === pendingDelete.id) {
        setViewingSession(null);
      }
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="panel library-panel" aria-label="Photo library">
      <div className="panel-header">
        <div>
          <h2>Photo Library</h2>
          <p>
            Saved photographs are stored locally on this device in IndexedDB ({sessions.length}{" "}
            {sessions.length === 1 ? "session" : "sessions"}).
          </p>
        </div>
        <button
          type="button"
          className="secondary-button small-button"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="library-toolbar">
        <div className="search-field">
          <Search size={16} />
          <input
            type="search"
            className="search-input"
            placeholder="Search by instructor name, ID, or session heading..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search saved photographs"
          />
          {search && (
            <button
              type="button"
              className="icon-button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <EmptyState
          hasSearch={Boolean(search.trim())}
          onClearSearch={() => setSearch("")}
          onGoCapture={onGoCapture}
        />
      ) : (
        <div className="library-grid">
          {filteredSessions.map((session) => (
            <PhotoCard
              key={session.id}
              session={session}
              onView={setViewingSession}
              onDownload={downloadSessionJpg}
              onDelete={setPendingDelete}
            />
          ))}
        </div>
      )}

      {viewingSession && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={viewingSession.heading || "Saved photograph"}
          onClick={() => setViewingSession(null)}
        >
          <div className="modal-card modal-viewer" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{viewingSession.heading || "GROOMING SESSION"}</h3>
                <p>
                  {new Date(viewingSession.createdAt).toLocaleString()} ·{" "}
                  {viewingSession.width} × {viewingSession.height}px
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setViewingSession(null)}
                aria-label="Close preview"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-image-wrap">
              {viewingUrl && (
                <img
                  src={viewingUrl}
                  alt={viewingSession.heading || "Grooming session"}
                />
              )}
            </div>

            <div className="modal-footer">
              <div className="modal-instructors">
                {(viewingSession.instructors || []).map((inst, idx) => (
                  <span className="instructor-chip" key={idx}>
                    {inst.name || inst.instructorId}
                    {inst.name && inst.instructorId ? ` (${inst.instructorId})` : ""}
                  </span>
                ))}
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setPendingDelete(viewingSession)}
                >
                  <Trash2 size={15} />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => downloadSessionJpg(viewingSession)}
                >
                  <Download size={15} />
                  <span>Download JPG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
          onClick={() => !deleting && setPendingDelete(null)}
        >
          <div className="modal-card modal-confirm" onClick={(e) => e.stopPropagation()}>
            <h3>Delete photograph?</h3>
            <p>
              Are you sure you want to permanently delete{" "}
              <strong>{pendingDelete.heading || "GROOMING SESSION"}</strong> from local
              browser storage? This action cannot be undone.
            </p>
            <div className="modal-confirm-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                <Trash2 size={15} />
                <span>{deleting ? "Deleting..." : "Delete Photo"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
