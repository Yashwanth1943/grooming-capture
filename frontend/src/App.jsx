import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { CapturePage } from "./pages/CapturePage";
import { LibraryPage } from "./pages/LibraryPage";
import {
  deleteSession,
  getDefaultConfig,
  getSessions,
  getStorageEstimate,
  initializeDatabase,
  saveDefaultConfig,
  saveSession,
} from "./lib/sessionStore";

function createInitialInstructors() {
  return Array.from({ length: 7 }, (_, i) => ({
    uid: `inst-${i + 1}`,
    name: `Instructor ${i + 1}`,
    instructorId: `INS00${i + 1}`,
  }));
}

export default function App() {
  const [activePage, setActivePage] = useState("capture");
  const [heading, setHeading] = useState("GROOMING SESSION");
  const [instructors, setInstructors] = useState(createInitialInstructors);
  const [defaultLayoutTemplate, setDefaultLayoutTemplate] = useState(null);

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [storageInfo, setStorageInfo] = useState({
    supported: false,
    usage: 0,
    quota: 0,
    persisted: false,
  });
  const [notice, setNotice] = useState(null);

  const notify = useCallback((type, text) => {
    setNotice({ type, text });
  }, []);

  const refreshLibrary = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const [items, estimate] = await Promise.all([getSessions(), getStorageEstimate()]);
      setSessions(items);
      setStorageInfo(estimate);
    } catch (err) {
      notify("error", `${err.message} Local storage may be restricted in this browser.`);
    } finally {
      setLoadingSessions(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await initializeDatabase();
        const savedDefaults = await getDefaultConfig();
        if (active && savedDefaults) {
          if (savedDefaults.heading) setHeading(savedDefaults.heading);
          if (Array.isArray(savedDefaults.instructors) && savedDefaults.instructors.length > 0) {
            setInstructors(savedDefaults.instructors);
          }
          if (Array.isArray(savedDefaults.layoutTemplate) && savedDefaults.layoutTemplate.length > 0) {
            setDefaultLayoutTemplate(savedDefaults.layoutTemplate);
          }
        }
        if (active) {
          await refreshLibrary();
        }
      } catch (err) {
        if (active) {
          notify("error", `${err.message} Local storage may be restricted in this browser.`);
          setLoadingSessions(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshLibrary, notify]);

  const handleUpdateInstructor = useCallback((index, field, value) => {
    setInstructors((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }, []);

  const handleAddInstructor = useCallback(() => {
    setInstructors((prev) => [
      ...prev,
      {
        uid: `inst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: "",
        instructorId: "",
      },
    ]);
  }, []);

  const handleRemoveInstructor = useCallback((index) => {
    setInstructors((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleMoveInstructor = useCallback((index, direction) => {
    setInstructors((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }, []);

  const handleSaveDefaultConfig = useCallback(
    async (config) => {
      const saved = await saveDefaultConfig(config);
      setDefaultLayoutTemplate(saved.layoutTemplate || []);
      await refreshLibrary();
      return saved;
    },
    [refreshLibrary]
  );

  const handleSaveSession = useCallback(
    async (sessionPayload) => {
      await saveSession(sessionPayload);
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const handleDeleteSession = useCallback(
    async (id) => {
      try {
        await deleteSession(id);
        await refreshLibrary();
        notify("success", "Photograph deleted from local storage.");
      } catch (err) {
        notify("error", err.message || "Could not delete photograph.");
      }
    },
    [refreshLibrary, notify]
  );

  const handleNavigate = useCallback(
    (page) => {
      setActivePage(page);
      if (page === "library") {
        refreshLibrary();
      }
    },
    [refreshLibrary]
  );

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        sessionCount={sessions.length}
        storageInfo={storageInfo}
      />

      <main className="main-container">
        {notice && (
          <div
            className={`notice-banner ${notice.type === "error" ? "error" : "success"}`}
            role="status"
          >
            {notice.type === "error" ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
            <span>{notice.text}</span>
            <button
              type="button"
              className="icon-button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {activePage === "capture" ? (
          <CapturePage
            heading={heading}
            onHeadingChange={setHeading}
            instructors={instructors}
            defaultLayoutTemplate={defaultLayoutTemplate}
            onSaveDefaultConfig={handleSaveDefaultConfig}
            onUpdateInstructor={handleUpdateInstructor}
            onAddInstructor={handleAddInstructor}
            onRemoveInstructor={handleRemoveInstructor}
            onMoveInstructor={handleMoveInstructor}
            onSaveSession={handleSaveSession}
            onNotify={notify}
          />
        ) : (
          <LibraryPage
            sessions={sessions}
            loading={loadingSessions}
            onRefresh={refreshLibrary}
            onDeleteSession={handleDeleteSession}
            onGoCapture={() => handleNavigate("capture")}
          />
        )}
      </main>
    </div>
  );
}
