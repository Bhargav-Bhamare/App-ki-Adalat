module.exports = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role || req.user.isActive === false) {
      if (req.path.startsWith("/api/")) {
        return res.status(403).json({ error: "This account is not authorized" });
      }
      return res.status(403).render("common/unauthorized");
    }

    const userRole = req.user.role.toUpperCase();
    
    if (!allowedRoles.map(r => r.toUpperCase()).includes(userRole)) {
      if (req.path.startsWith("/api/")) {
        return res.status(403).json({ error: "This account is not authorized" });
      }
      return res.status(403).render("common/unauthorized");
    }

    next();
  };
};