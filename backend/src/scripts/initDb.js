const fs = require("fs");
const path = require("path");
const { pool } = require("../config/db");

async function run() {
  const sql = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
  await pool.query(sql);
  console.log("Database schema created successfully.");
  process.exit(0);
}

if (require.main === module) {
  run().catch((err) => {
    console.error("Failed to initialise database:", err);
    process.exit(1);
  });
}

module.exports = { run };
