const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const bcrypt = require("bcrypt");
const mimeType = require("mime-types");
const exceljs = require("exceljs");
const mammoth = require("mammoth");

const router = express.Router();
const docsFile = path.join(__dirname, "../../docs.json");
const uploadDir = path.join(__dirname, "../../public/docs");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const safeName = req.body.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
    const uniqueSuffix = Date.now();
    const extension = path.extname(file.originalname);
    cb(null, `${safeName}-${uniqueSuffix}${extension}`);
  },
});

const upload = multer({ storage: storage });

function loadDocs() {
  if (!fs.existsSync(docsFile)) return [];
  try {
    const data = fs.readFileSync(docsFile, "utf-8");
    if (data.trim() === "") return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Failed to parse docs.json:", err.message);
    return [];
  }
}

function saveDocs(docs) {
  fs.writeFileSync(docsFile, JSON.stringify(docs, null, 2));
}

router.post("/docs/add", upload.single("file"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send("Please select a file.");
    }

    console.log("File saved on disk as:", req.file.filename);

    const docs = loadDocs();

    const newDoc = {
      id: Date.now().toString(),
      name: req.body.name,
      date: req.body.date,
      category: req.body.category,
      filePath: req.file.filename,
    };

    docs.push(newDoc);
    saveDocs(docs);

    res.redirect("/dashboard");
  } catch (error) {
    console.error("Error in /docs/add route:", error);
    res.status(500).send("Server error while adding document.");
  }
});

router.get("/search", (req, res) => {
  if (!req.session.user) return res.redirect("/login?role=user");

  const query = req.query.q?.toLowerCase() || "";

  const allDocuments = loadDocs();

  const filtered = allDocuments.filter((doc) =>
    doc.name.toLowerCase().includes(query)
  );

  const grouped = {
    Standards: [],

    "Implementation Guidelines": [],

    "Policies / Procedures": [],

    Templates: [],
  };

  filtered.forEach((doc) => {
    if (grouped[doc.category]) {
      grouped[doc.category].push(doc);
    }
  });

  res.render("../../views/dashboard", {
    user: req.session.user,

    groupedDocuments: grouped,

    searchTerm: query,
  });
});

router.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Session destroy error:", err);
      return res.send("Error logging out");
    }
    res.redirect("/");
  });
});

router.delete("/docs/delete/:filePath", (req, res) => {
  try {
    const { filePath } = req.params;
    const safePath = path.basename(filePath);
    const fullPath = path.join(uploadDir, safePath);

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }

    let docs = loadDocs();
    // ADD THIS LINE
    console.log(`Before filtering, docs.json has ${docs.length} records.`);

    docs = docs.filter((doc) => doc.filePath !== safePath);
    // ADD THIS LINE
    console.log(`After filtering, there are ${docs.length} records.`);

    saveDocs(docs); // This will now use your updated function

    console.log(`✅ Deleted file: ${safePath}`);
    res.json({ success: true, message: "File deleted successfully." });
  } catch (error) {
    console.error("Error deleting the file:", error);
    res
      .status(500)
      .json({ success: false, message: "Error deleting the file." });
  }
});

// router.get("/docs/view/:filePath", (req, res) => {
//   // Use the exact same logic as your working delete route
//   const { filePath } = req.params;
//   const safeFileName = path.basename(filePath); // <-- THE FIX

//   const absolutePath = path.join(uploadDir, safeFileName);

//   if (!fs.existsSync(absolutePath)) {
//     console.error("File not found at path:", absolutePath);
//     return res.status(404).send("File not found.");
//   }

//   const detectedMimeType = mimeType.lookup(absolutePath);
//   if (!detectedMimeType) {
//     return res.status(500).send("Could not determine file type.");
//   }

//   res.setHeader("Content-Disposition", "inline");
//   res.setHeader("Content-Type", detectedMimeType);
//   res.sendFile(absolutePath);
// });

router.get("/docs/view/:filePath", async (req, res) => {
  const { filePath } = req.params;
  const safeFileName = path.basename(filePath);
  const absolutePath = path.join(uploadDir, safeFileName);
  const fileExtension = path.extname(safeFileName).toLowerCase();
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).send("File not found.");
  }
  // Use a switch statement to handle each file type
  switch (fileExtension) {
    case ".docx":
      try {
        const result = await mammoth.convertToHtml({ path: absolutePath });
        res.send(result.value);
      } catch (error) {
        res.status(500).send("Error displaying Word document.");
      }
      break;
    case ".pdf":
    case ".png":
    case ".jpg":
    case ".jpeg":
    case ".gif":
    case ".txt":
      res.sendFile(absolutePath);
      break;

    // Fallback for unsupported types
    default:
      res.download(absolutePath);
      break;
  }
});
module.exports = router;
