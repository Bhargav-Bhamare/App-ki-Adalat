require("dotenv").config();

const mongoose = require("mongoose");
const Case = require("../model/case");
const Lawyer = require("../model/lawyer");
const sampleCases = require("./caseData");

async function initializeDatabase() {
  const mongoUrl = process.env.ATLASDB_URL || process.env.MONGO_URI;
  const lawyerId = process.env.SEED_LAWYER_ID;
  if (!mongoUrl) throw new Error("ATLASDB_URL or MONGO_URI is required");
  if (!mongoose.isValidObjectId(lawyerId)) {
    throw new Error("SEED_LAWYER_ID must be a valid lawyer account ID");
  }

  await mongoose.connect(mongoUrl);
  const lawyer = await Lawyer.findById(lawyerId).select("_id role");
  if (!lawyer || lawyer.role !== "LAWYER") {
    throw new Error("SEED_LAWYER_ID must identify an existing lawyer account");
  }

  const existingCases = await Case.countDocuments({ lawyerId: lawyer._id });
  if (existingCases > 0) {
    console.log("Cases already exist for this lawyer; no sample cases were added.");
    return;
  }

  await Case.insertMany(sampleCases.map((caseObj) => ({
    ...caseObj,
    lawyerId: lawyer._id
  })));
  console.log("Sample cases inserted successfully.");
}

if (require.main === module) {
  initializeDatabase()
    .catch((error) => {
      console.error("Error initializing database:", error);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = initializeDatabase;
