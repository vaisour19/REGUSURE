const fs = require("fs");
const path = require("path");
const express = require("express");
const bcrypt = require("bcrypt");
const multer = require("multer");

const router = express.Router();
const userFile = path.join(__dirname, "../../users.json");

// Directory to store uploaded documents
const docsDir = path.join(__dirname, "../../docs");
if (!fs.existsSync(docsDir)) {
  fs.mkdirSync(docsDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, docsDir);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${unique}-${safe}`);
  },
});
const upload = multer({ storage });

function loadUsers() {
  if (!fs.existsSync(userFile)) return {};
  const data = fs.readFileSync(userFile, "utf-8");
  if (data.trim() === "") {
    return {};
  }
  return JSON.parse(data);
}

function saveUsers(users) {
  fs.writeFileSync(userFile, JSON.stringify(users, null, 2));
}

router.get("/", (req, res) => {
  res.render("../../views/homepage.ejs");
});

router.get("/login", (req, res) => {
  const { role } = req.query;
  res.render("../../views/login.ejs", { role });
});

router.get("/register", (req, res) => {
  res.render("../../views/register.ejs");
});

router.post("/login", async (req, res) => {
  const { username, password, role } = req.body;
  const users = loadUsers();

  const user = users[username];
  if (!user) return res.redirect("/register?role=user");

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) {
    return res.render("../../views/login.ejs", {
      role,
      error: "invalid useraname or password",
    });
  }
  req.session.user = { username, role };
  console.log(`user ${username}  logged in as ${role}`);
  res.redirect("/dashboard");
});

router.post("/register", async (req, res) => {
  const { username, password } = req.body;
  const users = loadUsers();
  if (users[username]) {
    return res.render("../../views/register.ejs", {
      error: "username already exists",
    });
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  users[username] = { username, password: hashedPassword };
  saveUsers(users);
  res.redirect("/login?role=user");
});

const docsPath = path.join(__dirname, "../docs.json");
const readDocs = async () => {
  try {
    if (!fs.existsSync(docsPath)) {
      await fs.promises.writeFile(docsPath, "[]", "utf8");
      return [];
    }
    const data = await fs.promises.readFile(docsPath, "utf8");
    if (data.trim() === "") {
      return [];
    }
    return JSON.parse(data);
  } catch (error) {
    console.error("Critical error reading or parsing docs.json:", error);
    return [];
  }
};
router.get("/dashboard", async (req, res) => {
  try {
    const searchTerm = req.query.q || "";
    const allDocs = await readDocs();
    let docsToDisplay = allDocs;
    if (searchTerm) {
      docsToDisplay = allDocs.filter(
        (doc) =>
          doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          doc.category.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    const groupedDocuments = {};
    docsToDisplay.forEach((doc) => {
      const category = doc.category || "Uncategorized";
      if (!groupedDocuments[category]) {
        groupedDocuments[category] = [];
      }
      groupedDocuments[category].push(doc);
    });
    res.render("../../views/dashboard", {
      groupedDocuments: groupedDocuments,
      searchTerm: searchTerm,
    });
  } catch (error) {
    console.error("Error in dashboard route:", error);
    // Send a user-friendly error page or message
    res
      .status(500)
      .send(
        "We encountered an error loading the dashboard. Please try again later."
      );
  }
});
module.exports = router;
