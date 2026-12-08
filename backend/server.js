import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import crypto from "crypto";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5000;
const uploadsDir = path.join(__dirname, "uploads");
const dataDir = path.join(__dirname, "data");
const jsonFile = path.join(dataDir, "sessions.json");
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(jsonFile)) fs.writeFileSync(jsonFile, "[]");

app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") || true }));
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(uploadsDir));

const sessionSchema = new mongoose.Schema({
  heading: { type: String, default: "GROOMING SESSION" },
  instructors: [{ name: String, instructorId: String }],
  imageUrl: String,
  fileName: String,
  capturedAt: { type: Date, default: Date.now }
}, { timestamps: true });
const Session = mongoose.model("Session", sessionSchema);

let mongoReady = false;
if (process.env.MONGODB_URI) {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    mongoReady = true;
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    console.log("Using local JSON fallback for this run.");
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Only image files are allowed."));
    cb(null, true);
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, database: mongoReady ? "mongodb" : "local-json" });
});

app.get("/api/sessions", async (_req, res, next) => {
  try {
    const sessions = mongoReady
      ? await Session.find().sort({ capturedAt: -1 }).lean()
      : JSON.parse(fs.readFileSync(jsonFile, "utf8")).sort((a, b) => new Date(b.capturedAt) - new Date(a.capturedAt));
    res.json(sessions);
  } catch (error) { next(error); }
});

app.post("/api/sessions", upload.single("photo"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Please attach a photo." });
    const heading = String(req.body.heading || "GROOMING SESSION").slice(0, 100);
    let instructors = [];
    try { instructors = JSON.parse(req.body.instructors || "[]"); } catch { }
    instructors = instructors.slice(0, 20).map((item) => ({
      name: String(item.name || "").slice(0, 80),
      instructorId: String(item.instructorId || "").slice(0, 40)
    }));
    const record = {
      heading,
      instructors,
      imageUrl: `/uploads/${req.file.filename}`,
      fileName: req.file.filename,
      capturedAt: new Date().toISOString()
    };
    let saved;
    if (mongoReady) {
      saved = await Session.create(record);
    } else {
      const all = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
      saved = { _id: crypto.randomUUID(), ...record };
      all.unshift(saved);
      fs.writeFileSync(jsonFile, JSON.stringify(all, null, 2));
    }
    res.status(201).json(saved);
  } catch (error) { next(error); }
});

app.delete("/api/sessions/:id", async (req, res, next) => {
  try {
    let record;
    if (mongoReady) {
      record = await Session.findByIdAndDelete(req.params.id);
    } else {
      const all = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
      const index = all.findIndex((item) => item._id === req.params.id);
      if (index >= 0) {
        record = all[index];
        all.splice(index, 1);
        fs.writeFileSync(jsonFile, JSON.stringify(all, null, 2));
      }
    }
    if (!record) return res.status(404).json({ message: "Session not found." });
    const imagePath = path.join(uploadsDir, path.basename(record.fileName || ""));
    if (record.fileName && fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(400).json({ message: error.message || "Something went wrong." });
});

app.listen(PORT, () => console.log(`Grooming Capture API running on http://localhost:${PORT}`));
