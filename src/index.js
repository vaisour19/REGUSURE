const express = require("express");
const path = require("path");
const session = require("express-session");
const body_parser = require("body-parser");
const userRoutes = require("./routers/userRoutes.js");
const documentRoutes = require("./routers/documentRoutes.js");
const ngrok = require("ngrok");

const app = express();

//this i am doing to set a view engien for express js
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

//this i am doing to read form data
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// app.get("/", (req, res) => {
//   res.render("../views/homepage.ejs");
// });
app.use(
  session({
    secret: "docmgr-secret",
    resave: false,
    saveUninitialized: true,
  })
);

app.use("/", userRoutes);
app.use("/", documentRoutes);
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`server is running on PORT ${PORT}`);

  //   (async function () {
  //     try {
  //       const url = await ngrok.connect(PORT);
  //       console.log(`public ngrok tunnel is live at : ${url}`);
  //     } catch (error) {
  //       console.error("error while connecting ngrok : ", error);
  //     }
  //   })();
});
