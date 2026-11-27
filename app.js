if (process.env.NODE_ENV !== "production") {
  require('dotenv').config();
}

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const Lawyer = require("./model/lawyer.js");

//Router Requirement
const dashboardRoutes = require("./routes/dashboardRoutes");
const lawyerRouter = require("./routes/lawyer.js");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const isProduction = process.env.NODE_ENV === "production";

// Middleware that does not depend on the database.
app.engine("ejs",ejsMate);
app.set("view engine","ejs");
app.set("views", path.join(__dirname,"views"));
app.use(express.urlencoded({extended : true}));
app.use(express.json());
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname,"/public")));

app.get("/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "unavailable",
    database: connected ? "connected" : "disconnected"
  });
});

function configureRoutes(sessionSecret) {
  if (isProduction) app.set("trust proxy", 1);

  const store = MongoStore.create({
    client: mongoose.connection.getClient(),
    touchAfter: 24 * 3600
  });
  store.on("error", (err) => {
    console.error("MongoDB session store error:", err);
  });

  app.use(session({
    store,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 1000 * 60 * 60
    }
  }));
  app.use(flash());
  app.use(passport.initialize());
  app.use(passport.session());
  passport.use(new LocalStrategy({ usernameField: "email" }, Lawyer.authenticate()));
  passport.serializeUser(Lawyer.serializeUser());
  passport.deserializeUser(Lawyer.deserializeUser());

  app.use((req, res, next) => {
    res.locals.success = req.flash("success");
    res.locals.error = req.flash("error");
    res.locals.currUser = req.user;
    next();
  });

  app.use("/", lawyerRouter);
  app.use(dashboardRoutes);
  app.get("/", (_req, res) => res.render("landing.ejs"));
  app.get("/lawyerDashboard", (_req, res) => res.redirect("/lawyer/dashboard"));
  app.get("/judgeDashboard", (_req, res) => res.redirect("/judge/dashboard"));
  app.get("/cMasterDashboard", (_req, res) => res.redirect("/courtmaster/dashboard"));
  app.get("/judgeLogin", (_req, res) => res.render("auth/judgeLogin.ejs"));
  app.get("/cMasterLogin", (_req, res) => res.render("auth/cMasterLogin.ejs"));

  app.use((req, res) => res.status(404).send("Page not found"));
  app.use((err, req, res, _next) => {
    console.error("Request failed:", err);
    if (res.headersSent) return;
    if (req.path.startsWith("/api/")) {
      return res.status(err.status || 500).json({ error: "Request failed" });
    }
    res.status(err.status || 500).send("Something went wrong. Please try again.");
  });
}

async function startServer() {
  const configuredDbUrl = process.env.ATLASDB_URL || process.env.MONGO_URI;
  const configuredSecret = process.env.SESSION_SECRET || process.env.SECRET;

  if (isProduction && !configuredDbUrl) {
    throw new Error("ATLASDB_URL or MONGO_URI must be configured in production");
  }
  if (isProduction && !configuredSecret) {
    throw new Error("SESSION_SECRET or SECRET must be configured in production");
  }

  const mongoUrl = configuredDbUrl || "mongodb://localhost:27017/NyaayDrishti";
  const sessionSecret = configuredSecret || "development-only-session-secret";
  const port = Number(process.env.PORT) || 8080;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port");
  }

  await mongoose.connect(mongoUrl);
  configureRoutes(sessionSecret);
  console.log("Database connection successful");
  return app.listen(port, () => console.log(`Listening on port ${port}`));
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Application startup failed:", err);
    process.exitCode = 1;
  });
}

module.exports = { app, startServer };