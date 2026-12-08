import { useEffect, useState } from "react";
import { Calendar, Download, Eye, Trash2, Users } from "lucide-react";

export function PhotoCard({ session, onView, onDownload, onDelete }) {
  const [thumbUrl, setThumbUrl] = useState("");

  useEffect(() => {
    if (!(session.imageBlob instanceof Blob)) return;
    const url = URL.createObjectURL(session.imageBlob);
    setThumbUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [session.imageBlob]);

  const instructors = Array.isArray(session.instructors) ? session.instructors : [];
  const formattedDate = new Date(session.createdAt).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <article className="photo-card">
      <button
        type="button"
        className="photo-card-thumb"
        onClick={() => onView(session)}
        aria-label={`View ${session.heading || "Grooming session"}`}
      >
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={session.heading || "Grooming session"}
            loading="lazy"
          />
        ) : (
          <div className="photo-card-thumb-fallback" />
        )}
      </button>

      <div className="photo-card-body">
        <h3 className="photo-card-title" title={session.heading}>
          {session.heading || "GROOMING SESSION"}
        </h3>

        <div className="photo-card-meta">
          <span>
            <Calendar size={13} />
            {formattedDate}
          </span>
          <span>
            <Users size={13} />
            {instructors.length} {instructors.length === 1 ? "instructor" : "instructors"}
          </span>
        </div>

        {instructors.length > 0 && (
          <div className="photo-card-instructors">
            {instructors.slice(0, 4).map((inst, idx) => (
              <span className="instructor-chip" key={idx}>
                {inst.name || inst.instructorId}
                {inst.name && inst.instructorId ? ` (${inst.instructorId})` : ""}
              </span>
            ))}
            {instructors.length > 4 && (
              <span className="instructor-chip muted">+{instructors.length - 4} more</span>
            )}
          </div>
        )}

        <div className="photo-card-actions">
          <button
            type="button"
            className="secondary-button small-button"
            onClick={() => onView(session)}
          >
            <Eye size={14} />
            <span>View</span>
          </button>
          <button
            type="button"
            className="secondary-button small-button"
            onClick={() => onDownload(session)}
          >
            <Download size={14} />
            <span>Download</span>
          </button>
          <button
            type="button"
            className="icon-button remove-button"
            onClick={() => onDelete(session)}
            title="Delete photograph"
            aria-label={`Delete ${session.heading || "photograph"}`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
