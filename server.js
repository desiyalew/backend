import dotenv from "dotenv";
import app from "./app.js";

dotenv.config();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`  IBMS Incident & Service Management Server running`);
  console.log(`  Port: http://localhost:${PORT}`);
  console.log(`  API Health: http://localhost:${PORT}/api/v1/health`);
  console.log(`====================================================`);
});
