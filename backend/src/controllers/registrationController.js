const { spawn } = require("child_process");
const { pool } = require("../config/db");

const ML_SCRIPTS_DIR = process.env.ML_SCRIPTS_DIR;
const PYTHON_EXECUTABLE = process.env.PYTHON_EXECUTABLE || "python";

// POST /api/admin/employees/:id/register-face
// Triggers the ML team's register_employee.py for this employee, exactly as
// if someone ran it from the terminal:
//   python register_employee.py --code <code> --name "<name>" --camera 0 --samples 25
//
// This opens the registration camera window on the machine running the
// Node backend (a physical kiosk / registration station), NOT in the
// browser. The HTTP request stays open until the script finishes (the
// admin follows the on-screen prompts on that machine).
async function registerFace(req, res) {
  const employeeId = req.params.id;
  const samples = Number(req.body.samples) || 25;
  const cameraSource = req.body.camera || "0";

  if (!ML_SCRIPTS_DIR) {
    return res.status(500).json({
      error: "ML_SCRIPTS_DIR is not configured in backend/.env - point it at the ml folder that contains register_employee.py.",
    });
  }

  const employeeResult = await pool.query(
    `SELECT employee_code, full_name FROM employees WHERE id = $1`,
    [employeeId]
  );

  if (employeeResult.rows.length === 0) {
    return res.status(404).json({ error: "Employee not found." });
  }

  const { employee_code: code, full_name: name } = employeeResult.rows[0];

  const args = [
    "register_employee.py",
    "--code", code,
    "--name", name,
    "--camera", String(cameraSource),
    "--samples", String(samples),
  ];

  const child = spawn(PYTHON_EXECUTABLE, args, { cwd: ML_SCRIPTS_DIR });

  let output = "";
  let errorOutput = "";

  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });

  child.stderr.on("data", (chunk) => {
    errorOutput += chunk.toString();
  });

  child.on("error", (err) => {
    // e.g. python executable or script path not found
    return res.status(500).json({
      error: `Could not start register_employee.py: ${err.message}`,
    });
  });

  child.on("close", (exitCode) => {
    if (res.headersSent) return; // already responded via child.on("error")

    if (exitCode === 0) {
      return res.json({
        success: true,
        message: `Face registration completed for ${name} (${code}).`,
        log: output,
      });
    }

    return res.status(500).json({
      success: false,
      error: "register_employee.py exited with an error or was cancelled.",
      log: output,
      stderr: errorOutput,
    });
  });
}

module.exports = { registerFace };
