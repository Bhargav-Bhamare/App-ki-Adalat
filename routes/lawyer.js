const express = require("express");
const router = express.Router();
const Lawyer = require("../model/lawyer.js");
const wrapAsync = require("../utils/wrapAsync.js");
const passport = require("passport");
const { saveRedirectUrl } = require("../middlewares.js");
const LawyerController = require("../controllers/lawyer.js");
const dashboardController = require("../controllers/dashboardController.js");
const isAuth = require("../middlewares/isAuth");
const checkRole = require("../middlewares/checkRole");

function staffRoleLogin(role, loginPath, dashboardPath) {
    return (req, res, next) => {
        if (req.user && req.user.role === role && req.user.isActive !== false) {
            return res.redirect(dashboardPath);
        }

        req.logout((err) => {
            if (err) return next(err);
            req.flash("error", `This account is not authorized for the ${role.toLowerCase()} portal.`);
            res.redirect(loginPath);
        });
    };
}

// Authentication routes - SIGNUP & LOGIN
router
    .route("/signup")
    .get( LawyerController.renderSignUp )
    .post( wrapAsync(LawyerController.registerLawyer));

router
    .route("/login")
    .get( LawyerController.renderLogin )
    .post( saveRedirectUrl, passport.authenticate('local', {
        failureRedirect: '/login', failureFlash: true }), 
        LawyerController.login );

router.post("/logout", LawyerController.logout);

router.post("/judgeLogin",
    passport.authenticate("local", {
        failureRedirect: "/judgeLogin",
        failureFlash: "Invalid email or password"
    }),
    staffRoleLogin("JUDGE", "/judgeLogin", "/judge/dashboard")
);
router.post("/cMasterLogin",
    passport.authenticate("local", {
        failureRedirect: "/cMasterLogin",
        failureFlash: "Invalid email or password"
    }),
    staffRoleLogin("COURTMASTER", "/cMasterLogin", "/courtmaster/dashboard")
);

// API endpoints for dashboard data
const lawyerAccess = [isAuth, checkRole("LAWYER")];
const courtAccess = [isAuth, checkRole("JUDGE", "COURTMASTER")];
const courtMasterAccess = [isAuth, checkRole("COURTMASTER")];
router.get("/api/dashboard-data", ...lawyerAccess, wrapAsync(dashboardController.getLawyerDashboardData));
router.get("/api/cases", ...lawyerAccess, wrapAsync(dashboardController.getLawyerCases));
router.post("/api/cases/:caseId/readiness", ...lawyerAccess, wrapAsync(dashboardController.updateCaseReadiness));
router.get("/api/notifications", ...lawyerAccess, wrapAsync(dashboardController.getNotifications));
router.get("/api/defects", ...lawyerAccess, wrapAsync(dashboardController.getDefects));
router.get("/api/daily-cause-list", ...courtAccess, wrapAsync(dashboardController.getDailyCauseList));
router.get("/api/case-priority/:caseId", ...courtAccess, wrapAsync(dashboardController.getCasePriorityDetails));
router.get("/api/scrutiny-queue", ...courtMasterAccess, wrapAsync(dashboardController.getScrutinyQueue));
router.post("/api/cases/:caseId/review", ...courtMasterAccess, wrapAsync(dashboardController.reviewCase));
router.post("/api/file-case", ...lawyerAccess, wrapAsync(dashboardController.fileNewCase));
router.post("/api/update-profile", ...lawyerAccess, wrapAsync(dashboardController.updateLawyerProfile));

router.post("/api/case-action/:caseId", ...courtMasterAccess,
    wrapAsync(dashboardController.updateCaseAction)
);

module.exports = router;