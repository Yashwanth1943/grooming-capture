# Grooming Capture

**Grooming Capture** is a local-first React + Vite web application for documenting office grooming sessions. Capture group photographs from a device camera or upload an existing JPG/PNG photo, automatically embed a formatted navy header with the session heading and participating instructors' names and IDs at the top, download the result as a JPG, and store sessions locally in IndexedDB.

## Features

- **Webcam Capture & Single Photo Upload**: Capture live frames via `navigator.mediaDevices.getUserMedia()` (with camera switching and rear-camera preference on mobile) or upload a JPG/JPEG/PNG photo from your computer.
- **Editable Session Details**: Customize the session heading (default `GROOMING SESSION`) and manage participating instructors (add, remove, edit names/IDs, and reorder).
- **Live Header Preview**: Real-time preview of the navy header (`#17243A`) with automatic 1- or 2-column layout.
- **Canvas JPG Rendering**: Embeds the heading, participant count, date, and wrapped instructor list directly above the photograph while preserving the original aspect ratio.
- **Local IndexedDB Photo Library**: Stores image `Blob` objects and session metadata locally in the browser (`grooming-capture` IndexedDB database) with search by instructor name, ID, or heading, full-size modal preview, JPG download, and delete confirmation.

## Tech Stack

- **Frontend**: React 18, Vite 6, JavaScript, HTML5 Canvas, CSS, Lucide React
- **Storage**: Browser IndexedDB (no backend server or cloud storage required)

## Project Structure

```text
frontend/
  index.html
  package.json
  vite.config.js
  src/
    components/
      CameraCapture.jsx
      EmptyState.jsx
      HeaderPreview.jsx
      InstructorEditor.jsx
      Navbar.jsx
      PhotoCard.jsx
      PhotoPreview.jsx
    hooks/
      useCamera.js
    lib/
      photoRenderer.js
      sessionStore.js
    pages/
      CapturePage.jsx
      LibraryPage.jsx
    styles/
      components.css
      global.css
    App.jsx
    main.jsx
```

> Note: The legacy `backend/` directory is not used by the frontend application.

## Run Locally

```bash
cd frontend
npm install
npm run dev
```

Open the local Vite URL (e.g., `http://localhost:5173`) in your browser.

## Build & Static Deployment

Grooming Capture builds to a purely static bundle in `frontend/dist/` with no backend or environment variables required:

```bash
cd frontend
npm run build
```

To preview the production build locally:

```bash
cd frontend
npm run preview
```

### Deploying to a Static Host (Vercel, Netlify, Cloudflare Pages, GitHub Pages)

- **Root / Working Directory**: `frontend`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **HTTPS Requirement**: Camera access via `navigator.mediaDevices.getUserMedia()` requires HTTPS in production (most static hosts provide HTTPS automatically; `localhost` is allowed for local development).

## Privacy & Local Storage

All photographs and instructor metadata stay on the user's device inside the browser's IndexedDB (`grooming-capture`). No images or session records are uploaded to any external server. Clearing browser site data will remove saved photographs.
