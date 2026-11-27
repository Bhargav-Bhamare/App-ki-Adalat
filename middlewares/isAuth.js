module.exports = (req, res, next) => {
  if (!req.isAuthenticated()) {
    if (req.path.startsWith("/api/")) {
      return res.status(401).json({ error: "Authentication required" });
    }
    req.flash("error", "Please log in first");
    return res.redirect("/login");
  }
  next();
};