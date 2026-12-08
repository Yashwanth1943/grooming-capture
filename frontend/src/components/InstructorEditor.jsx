import { ArrowDown, ArrowUp, Plus, Trash2, Users } from "lucide-react";

export function InstructorEditor({
  heading,
  onHeadingChange,
  instructors,
  onUpdateInstructor,
  onAddInstructor,
  onRemoveInstructor,
  onMoveInstructor,
}) {
  const activeCount = instructors.filter(
    (item) => item.name.trim() || item.instructorId.trim()
  ).length;

  return (
    <section className="panel editor-panel" aria-label="Session details">
      <div className="panel-header">
        <div>
          <h2>Session Details</h2>
          <p>Configure the heading and participating instructors embedded on the photo.</p>
        </div>
        <span className="badge-neutral">
          <Users size={14} />
          {activeCount} active
        </span>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="session-heading-input">
          Session Heading
        </label>
        <input
          id="session-heading-input"
          type="text"
          className="text-input heading-input"
          value={heading}
          onChange={(e) => onHeadingChange(e.target.value)}
          placeholder="GROOMING SESSION"
          maxLength={100}
        />
      </div>

      <div className="section-divider" />

      <div className="instructor-list-header">
        <div>
          <h3>Participating Instructors</h3>
          <p>Edit names, IDs, or adjust order. Blank rows are omitted from the photo.</p>
        </div>
      </div>

      <div className="instructor-list">
        {instructors.map((item, index) => {
          const nameInputId = `instructor-${item.uid || index}-name`;
          const idInputId = `instructor-${item.uid || index}-id`;

          return (
            <div className="instructor-card" key={item.uid || index}>
              <div className="instructor-card-header">
                <span className="instructor-card-title">Instructor {index + 1}</span>
                <div className="row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => onMoveInstructor(index, -1)}
                    disabled={index === 0}
                    title="Move up"
                    aria-label={`Move instructor ${index + 1} up`}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => onMoveInstructor(index, 1)}
                    disabled={index === instructors.length - 1}
                    title="Move down"
                    aria-label={`Move instructor ${index + 1} down`}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-button remove-button"
                    onClick={() => onRemoveInstructor(index)}
                    title="Remove instructor"
                    aria-label={`Remove instructor ${index + 1}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="instructor-card-fields">
                <div className="instructor-field">
                  <label className="field-label" htmlFor={nameInputId}>
                    Instructor Name
                  </label>
                  <input
                    id={nameInputId}
                    type="text"
                    aria-label={`Instructor ${index + 1} name`}
                    className="text-input"
                    placeholder="Enter instructor name"
                    value={item.name}
                    onChange={(e) => onUpdateInstructor(index, "name", e.target.value)}
                    maxLength={80}
                  />
                </div>

                <div className="instructor-field">
                  <label className="field-label" htmlFor={idInputId}>
                    Instructor ID
                  </label>
                  <input
                    id={idInputId}
                    type="text"
                    aria-label={`Instructor ${index + 1} ID`}
                    className="text-input id-input"
                    placeholder="e.g. INS001"
                    value={item.instructorId}
                    onChange={(e) => onUpdateInstructor(index, "instructorId", e.target.value)}
                    maxLength={40}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" className="add-button" onClick={onAddInstructor}>
        <Plus size={16} />
        <span>Add Instructor</span>
      </button>
    </section>
  );
}
