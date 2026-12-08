import { Eye } from "lucide-react";
import { normalizeInstructors } from "../lib/photoRenderer";

export function HeaderPreview({ heading, instructors }) {
  const cleanHeading = (heading || "").trim() || "GROOMING SESSION";
  const entries = normalizeInstructors(instructors);
  const useTwoColumns = entries.length > 2;
  const splitIndex = useTwoColumns ? Math.ceil(entries.length / 2) : entries.length;
  const leftCol = entries.slice(0, splitIndex);
  const rightCol = useTwoColumns ? entries.slice(splitIndex) : [];

  const todayLabel = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <section className="panel header-preview-panel" aria-label="Live photo header preview">
      <div className="panel-header compact">
        <div>
          <h2>Live Header Preview</h2>
          <p>Exact top header layout embedded into the captured JPG.</p>
        </div>
        <span className="badge-accent">
          <Eye size={13} />
          Live
        </span>
      </div>

      <div className="header-mockup">
        <div className="header-mockup-accent" />
        <div className="header-mockup-body">
          <div className="header-mockup-title">{cleanHeading}</div>
          <div className="header-mockup-meta">
            {entries.length === 1
              ? "1 Participating Instructor"
              : `${entries.length} Participating Instructors`}{" "}
            • {todayLabel}
          </div>

          {entries.length > 0 ? (
            <>
              <div className="header-mockup-divider" />
              <div className={`header-mockup-grid ${useTwoColumns ? "two-col" : "one-col"}`}>
                <div className="header-mockup-col">
                  {leftCol.map((item, idx) => (
                    <div className="header-mockup-item" key={`l-${idx}`}>
                      <span className="header-mockup-num">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="header-mockup-text">
                        {item.name && item.instructorId
                          ? `${item.name}  ·  ${item.instructorId}`
                          : item.name || item.instructorId}
                      </span>
                    </div>
                  ))}
                </div>
                {rightCol.length > 0 && (
                  <div className="header-mockup-col">
                    {rightCol.map((item, idx) => (
                      <div className="header-mockup-item" key={`r-${idx}`}>
                        <span className="header-mockup-num">
                          {String(splitIndex + idx + 1).padStart(2, "0")}
                        </span>
                        <span className="header-mockup-text">
                          {item.name && item.instructorId
                            ? `${item.name}  ·  ${item.instructorId}`
                            : item.name || item.instructorId}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="header-mockup-empty">
              Add at least one instructor name or ID to include in the header.
            </div>
          )}
        </div>
        <div className="header-mockup-photo-stub">Group photograph area</div>
      </div>
    </section>
  );
}
