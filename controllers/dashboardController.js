const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Lawyer = require("../model/lawyer.js");
const Case = require("../model/case.js");
const {
  calculatePriority,
  estimateCaseTime,
  generateDailyCauseList
} = require("../utils/priorityEngine.js");

const terminalStatuses = ["judgment", "judgement", "disposed", "withdrawn"];

function isTerminalStatus(status) {
  return terminalStatuses.includes(String(status || "").toLowerCase());
}

function toApiCase(caseObj) {
  const priorityScore = calculatePriority(caseObj).score;
  const nextHearingDate = caseObj.nextHearingDate
    ? new Date(caseObj.nextHearingDate)
    : null;

  return {
    _id: String(caseObj._id),
    caseNumber: caseObj.caseNumber,
    diaryNumber: caseObj.diaryNumber || "",
    petitioner: caseObj.petitioner,
    respondent: caseObj.respondent,
    caseType: caseObj.caseType,
    stage: caseObj.stage,
    nextHearingDate: nextHearingDate ? nextHearingDate.toISOString() : null,
    nextHearing: nextHearingDate ? nextHearingDate.toLocaleDateString() : "Not scheduled",
    timeSlot: caseObj.timeSlot,
    status: caseObj.status,
    courtType: caseObj.courtType,
    court: caseObj.courtType,
    courtFee: caseObj.courtFee || 0,
    readinessStatus: caseObj.readinessStatus || "Not Set",
    estimatedTime: estimateCaseTime(caseObj),
    priority: priorityScore >= 0.7 ? "high" : priorityScore >= 0.5 ? "medium" : "low"
  };
}

exports.getLawyerDashboardData = async (req, res) => {
  const lawyer = await Lawyer.findById(req.user._id).lean();
  if (!lawyer) return res.status(404).json({ error: "Lawyer not found" });

  const cases = await Case.find({ lawyerId: lawyer._id })
    .sort({ nextHearingDate: 1 })
    .lean();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrow = new Date(todayStart);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const weekEnd = new Date(todayStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const activeCases = cases.filter((item) => !isTerminalStatus(item.status));
  const todaysHearings = activeCases.filter((item) => {
    const date = new Date(item.nextHearingDate);
    return date >= todayStart && date < tomorrow;
  }).length;
  const upcomingThisWeek = activeCases.filter((item) => {
    const date = new Date(item.nextHearingDate);
    return date >= tomorrow && date < weekEnd;
  }).length;

  res.json({
    lawyer: {
      id: String(lawyer._id),
      name: lawyer.username,
      email: lawyer.email,
      mobile: lawyer.mobile,
      barCouncilNumber: lawyer.BarCouncilRegistrationNumber,
      specializations: lawyer.specializations || [],
      courts: lawyer.courts || [],
      vakalatnamaValidity: lawyer.vakalatnamaValidity
    },
    statistics: {
      todaysHearings,
      upcomingThisWeek,
      awaitingOrders: activeCases.filter((item) =>
        ["judgment", "judgement", "reserved"].includes(String(item.stage || "").toLowerCase()) ||
        String(item.status || "").toLowerCase() === "reserved"
      ).length,
      pendingFilings: activeCases.filter((item) =>
        String(item.status || "").toLowerCase() === "under scrutiny"
      ).length,
      adjournments: cases.filter((item) =>
        String(item.status || "").toLowerCase() === "adjourned"
      ).length,
      totalCases: cases.length,
      activeCases: activeCases.length,
      disposedCases: cases.filter((item) => isTerminalStatus(item.status)).length,
      successRate: lawyer.successRate || 0
    },
    cases: cases.map(toApiCase),
    notifications: [],
    defects: []
  });
};

exports.getLawyerCases = async (req, res) => {
  const lawyer = await Lawyer.findById(req.user._id).select("_id").lean();
  if (!lawyer) return res.status(404).json({ error: "Lawyer not found" });

  const cases = await Case.find({ lawyerId: lawyer._id })
    .sort({ nextHearingDate: 1 })
    .lean();
  const safeCases = cases.map(toApiCase);
  res.json({ cases: safeCases, totalCount: safeCases.length });
};

exports.updateCaseReadiness = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.caseId)) {
    return res.status(400).json({ error: "Invalid case ID" });
  }
  const caseObj = await Case.findOneAndUpdate(
    { _id: req.params.caseId, lawyerId: req.user._id },
    { $set: { readinessStatus: "Ready" } },
    { new: true, runValidators: true }
  );
  if (!caseObj) return res.status(404).json({ error: "Case not found" });
  res.json({ success: true, readinessStatus: caseObj.readinessStatus });
};

exports.getNotifications = async (req, res) => {
  const cases = await Case.find({ lawyerId: req.user._id })
    .sort({ nextHearingDate: 1 })
    .lean();
  const notifications = [];
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  for (const item of cases) {
    if (item.status === "Under Objection") {
      notifications.push({
        type: "warning",
        icon: "!",
        title: "Filing requires correction",
        caseNumber: item.caseNumber,
        message: item.scrutinyReason || "The registry has returned this filing for correction.",
        timestamp: item.scrutinyDeadline
          ? `Deadline ${new Date(item.scrutinyDeadline).toLocaleDateString()}`
          : "Action required"
      });
    }
    if (item.nextHearingDate) {
      const hearingDate = new Date(item.nextHearingDate);
      if (hearingDate >= now && hearingDate < tomorrow) {
        notifications.push({
          type: "urgent",
          icon: "!",
          title: "Hearing scheduled today",
          caseNumber: item.caseNumber,
          message: `Hearing scheduled for ${item.timeSlot}.`,
          timestamp: hearingDate.toLocaleDateString()
        });
      }
    }
  }
  res.json({
    notifications,
    totalCount: notifications.length,
    unreadCount: notifications.length
  });
};

exports.getDefects = async (req, res) => {
  const cases = await Case.find({
    lawyerId: req.user._id,
    status: "Under Objection"
  }).sort({ scrutinyDeadline: 1 }).lean();
  const defects = cases.map((item) => ({
    caseNumber: item.caseNumber,
    deadline: item.scrutinyDeadline
      ? new Date(item.scrutinyDeadline).toLocaleDateString()
      : "Not set",
    reason: item.scrutinyReason || "The registry has requested corrections."
  }));
  res.json({ defects, totalCount: defects.length });
};

exports.getScrutinyQueue = async (_req, res) => {
  const cases = await Case.find({
    status: { $in: ["Under Scrutiny", "Under Objection"] }
  })
    .populate("lawyerId", "username")
    .sort({ createdAt: 1 })
    .lean();
  const queue = cases.map((item) => ({
    _id: String(item._id),
    diaryNumber: item.diaryNumber || item.caseNumber,
    filedAt: item.createdAt,
    caseType: item.caseType,
    lawyerName: item.lawyerId?.username || "Unknown",
    daysPending: item.createdAt
      ? Math.max(0, Math.floor((Date.now() - new Date(item.createdAt).getTime()) / 86400000))
      : 0,
    status: item.status,
    scrutinyReason: item.scrutinyReason || ""
  }));
  res.json({ cases: queue, totalCount: queue.length });
};

exports.reviewCase = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.caseId)) {
    return res.status(400).json({ error: "Invalid case ID" });
  }
  const { action, reason } = req.body || {};
  if (!["approve", "object"].includes(action)) {
    return res.status(400).json({ error: "Action must be approve or object" });
  }
  if (action === "object" && (typeof reason !== "string" || !reason.trim())) {
    return res.status(400).json({ error: "A reason is required when raising an objection" });
  }

  const update = action === "approve"
    ? {
      $set: { status: "Pending" },
      $unset: { scrutinyReason: 1, scrutinyDeadline: 1 }
    }
    : {
      $set: {
        status: "Under Objection",
        scrutinyReason: reason.trim(),
        scrutinyDeadline: new Date(Date.now() + 7 * 86400000)
      }
    };
  const caseObj = await Case.findOneAndUpdate(
    { _id: req.params.caseId, status: { $in: ["Under Scrutiny", "Under Objection"] } },
    update,
    { new: true, runValidators: true }
  );
  if (!caseObj) return res.status(404).json({ error: "Case not found in the scrutiny queue" });
  res.json({ success: true, status: caseObj.status });
};

exports.fileNewCase = async (req, res) => {
  const {
    caseType,
    courtType,
    petitioner,
    respondent,
    stage,
    nextHearingDate,
    timeSlot,
    courtFee,
    affidavitId,
    vakalatnamaNumber
  } = req.body;

  const requiredValues = [caseType, courtType, petitioner, respondent, stage, nextHearingDate, timeSlot];
  if (requiredValues.some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({ error: "All required case fields must be provided" });
  }

  const hearingDate = new Date(nextHearingDate);
  if (Number.isNaN(hearingDate.getTime())) {
    return res.status(400).json({ error: "Next hearing date is invalid" });
  }

  const numericFields = { courtFee, affidavitId, vakalatnamaNumber };
  for (const [field, value] of Object.entries(numericFields)) {
    if (value !== undefined && value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
      return res.status(400).json({ error: `${field} must be a non-negative number` });
    }
  }

  const suffix = crypto.randomUUID().slice(0, 8).toUpperCase();
  const caseNumber = `CASE/${hearingDate.getFullYear()}/${suffix}`;
  const diaryNumber = `DIARY/${hearingDate.getFullYear()}/${suffix}`;

  const newCase = await Case.create({
    lawyerId: req.user._id,
    caseType: caseType.trim(),
    courtType: courtType.trim(),
    caseNumber,
    diaryNumber,
    petitioner: petitioner.trim(),
    respondent: respondent.trim(),
    stage: stage.trim(),
    nextHearingDate: hearingDate,
    timeSlot: timeSlot.trim(),
    courtFee: courtFee === undefined || courtFee === "" ? 0 : Number(courtFee),
    status: "Under Scrutiny",
    affidavitId: affidavitId === undefined || affidavitId === "" ? undefined : Number(affidavitId),
    vakalatnamaNumber: vakalatnamaNumber === undefined || vakalatnamaNumber === ""
      ? undefined
      : Number(vakalatnamaNumber)
  });

  res.status(201).json({
    success: true,
    caseId: String(newCase._id),
    caseNumber,
    diaryNumber,
    status: newCase.status,
    message: `Case filed successfully. Case number: ${caseNumber}; diary number: ${diaryNumber}`
  });
};

exports.updateLawyerProfile = async (req, res) => {
  const { mobile, specializations, courts } = req.body;
  const normalizeList = (value) => {
    if (value === undefined) return undefined;
    const list = Array.isArray(value) ? value : [value];
    return list.map((item) => String(item).trim()).filter(Boolean);
  };

  const update = {};
  if (mobile !== undefined) update.mobile = String(mobile).trim();
  const normalizedSpecializations = normalizeList(specializations);
  const normalizedCourts = normalizeList(courts);
  if (normalizedSpecializations !== undefined) update.specializations = normalizedSpecializations;
  if (normalizedCourts !== undefined) update.courts = normalizedCourts;

  const lawyer = await Lawyer.findByIdAndUpdate(req.user._id, update, {
    new: true,
    runValidators: true,
    select: "username email mobile BarCouncilRegistrationNumber specializations courts vakalatnamaValidity"
  });
  if (!lawyer) return res.status(404).json({ error: "Lawyer not found" });

  res.json({ success: true, message: "Profile updated successfully", lawyer });
};

exports.getDailyCauseList = async (req, res) => {
  const availableMinutes = req.query.availableMinutes === undefined
    ? 300
    : Number(req.query.availableMinutes);
  if (!Number.isInteger(availableMinutes) || availableMinutes < 1 || availableMinutes > 720) {
    return res.status(400).json({ error: "availableMinutes must be an integer from 1 to 720" });
  }

  const allCases = await Case.find({
    status: { $nin: ["Judgment", "Judgement", "Disposed", "Withdrawn", "Under Scrutiny", "Under Objection"] }
  }).lean();
  const dailyCauseListData = generateDailyCauseList(allCases, availableMinutes);

  res.json({
    success: true,
    date: new Date().toISOString().slice(0, 10),
    data: dailyCauseListData
  });
};

exports.getCasePriorityDetails = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.caseId)) {
    return res.status(400).json({ error: "Invalid case ID" });
  }

  const caseObj = await Case.findById(req.params.caseId).lean();
  if (!caseObj) return res.status(404).json({ error: "Case not found" });

  const priority = calculatePriority(caseObj);
  res.json({
    success: true,
    caseNumber: caseObj.caseNumber,
    priorityScore: priority.score,
    estimatedTime: estimateCaseTime(caseObj),
    breakdown: priority.breakdown,
    reasoning: priority.reasoning
  });
};

exports.updateCaseAction = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.caseId)) {
    return res.status(400).json({ error: "Invalid case ID" });
  }

  const { action, extendMinutes } = req.body || {};
  let update;
  if (action === "extend") {
    const extraMinutes = Number(extendMinutes);
    if (![15, 30, 60].includes(extraMinutes)) {
      return res.status(400).json({ error: "Extension must be 15, 30, or 60 minutes" });
    }
    const caseObj = await Case.findById(req.params.caseId);
    if (!caseObj) return res.status(404).json({ error: "Case not found" });
    const currentMinutes = caseObj.scheduledMinutes || estimateCaseTime(caseObj);
    caseObj.scheduledMinutes = currentMinutes + extraMinutes;
    await caseObj.save();
    return res.json({
      success: true,
      caseId: String(caseObj._id),
      action,
      scheduledMinutes: caseObj.scheduledMinutes
    });
  }

  const statusByAction = {
    call: "Called",
    pass: "Passed",
    adjourn: "Adjourned",
    heard: "Heard"
  };
  if (!Object.hasOwn(statusByAction, action)) {
    return res.status(400).json({ error: "Unsupported case action" });
  }
  update = await Case.findByIdAndUpdate(
    req.params.caseId,
    { $set: { status: statusByAction[action] } },
    { new: true, runValidators: true }
  );
  if (!update) return res.status(404).json({ error: "Case not found" });

  res.json({ success: true, caseId: String(update._id), action, status: update.status });
};
