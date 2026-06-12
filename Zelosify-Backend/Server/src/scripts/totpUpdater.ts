import prisma from "../config/prisma/prisma.js";
import { authenticator } from "otplib";
import fs from "fs";
import path from "path";

async function updateTotpLoop() {
  const outputPath = path.join(process.cwd(), "totp.json");
  console.log(`Starting TOTP updater, writing to ${outputPath}`);
  
  while (true) {
    try {
      const vendorUser = await prisma.user.findUnique({ where: { username: "vendor_user_test" } });
      const hiringUser = await prisma.user.findUnique({ where: { username: "hiring_user_test" } });

      const totpData = {
        vendor: vendorUser?.totpSecret ? authenticator.generate(vendorUser.totpSecret) : "",
        hiring: hiringUser?.totpSecret ? authenticator.generate(hiringUser.totpSecret) : "",
        timestamp: new Date().toISOString()
      };

      fs.writeFileSync(outputPath, JSON.stringify(totpData, null, 2));
      console.log(`⏱️ [${new Date().toLocaleTimeString()}] TOTP updated: Vendor = ${totpData.vendor} | Hiring Manager = ${totpData.hiring}`);
    } catch (err) {
      console.error("Error updating TOTP:", err);
    }
    // Update every 10 seconds to ensure the file always has active/valid codes
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
}

updateTotpLoop();
