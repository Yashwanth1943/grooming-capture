import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { CapturePage } from "./pages/CapturePage";
import { LibraryPage } from "./pages/LibraryPage";
import {
  createStarterInstructors,
  deleteSession,
  getDefaultInstructors,
  getSessions,
  getStorageEstimate,
  initializeDatabase,
  initializeDefaultInstructors,
  saveDefaultConfig,
  saveSession,
  updateDefaultInstructors,
} from "./lib/sessionStore";

export default function App() {
  const [activePage, setActivePage] = useState("capture");
  const [heading, setHeading] = useState("GROOMING SESSION");
  const [instructors, setInstructors] = useState([]);
  const [defaultLayoutTemplate, setDefaultLayoutTemplate] = useState(null);
  const [defaultsLoaded, setDefaultsLoaded] = useState(false);
  const userEditedRef = useRef(false);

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
        const savedDefaults = await initializeDefaultInstructors();
        if (active && savedDefaults) {
          if (savedDefaults.heading) setHeading(savedDefaults.heading);
          if (Array.isArray(savedDefaults.instructors)) {
            setInstructors(savedDefaults.instructors);
          }
          if (
            Array.isArray(savedDefaults.layoutTemplate) &&
            savedDefaults.layoutTemplate.length > 0
          ) {
            setDefaultLayoutTemplate(savedDefaults.layoutTemplate);
          }
          setDefaultsLoaded(true);
        }
        if (active) {
          await refreshLibrary();
        }
      } catch (err) {
        if (active) {
          setInstructors(createStarterInstructors());
          setDefaultsLoaded(true);
          notify("error", `${err.message} Local storage may be restricted in this browser.`);
          setLoadingSessions(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshLibrary, notify]);

  // Automatically persist instructor and heading edits to IndexedDB after initial load
  useEffect(() => {
    if (!defaultsLoaded || !userEditedRef.current) return;
    let active = true;
    const timer = setTimeout(() => {
      updateDefaultInstructors(instructors, heading).catch(() => {
        if (active) {
          notify("error", "Could not persist instructor changes to local storage.");
        }
      });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [instructors, heading, defaultsLoaded, notify]);

  const handleHeadingChange = useCallback((nextHeading) => {
    userEditedRef.current = true;
    setHeading(nextHeading);
  }, []);

  const handleUpdateInstructor = useCallback((index, field, value) => {
    userEditedRef.current = true;
    setInstructors((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }, []);

  const handleAddInstructor = useCallback(() => {
    userEditedRef.current = true;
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
    userEditedRef.current = true;
    setInstructors((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleMoveInstructor = useCallback((index, direction) => {
    userEditedRef.current = true;
    setInstructors((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }, []);

  const handleStartNewSession = useCallback(async () => {
    const savedDefaults = await getDefaultInstructors();
    if (savedDefaults) {
      userEditedRef.current = false;
      if (savedDefaults.heading) setHeading(savedDefaults.heading);
      if (Array.isArray(savedDefaults.instructors)) {
        setInstructors(savedDefaults.instructors);
      }
      setDefaultLayoutTemplate(
        Array.isArray(savedDefaults.layoutTemplate) && savedDefaults.layoutTemplate.length > 0
          ? savedDefaults.layoutTemplate
          : null
      );
    }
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
            onHeadingChange={handleHeadingChange}
            instructors={instructors}
            defaultLayoutTemplate={defaultLayoutTemplate}
            onSaveDefaultConfig={handleSaveDefaultConfig}
            onNewSession={handleStartNewSession}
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
