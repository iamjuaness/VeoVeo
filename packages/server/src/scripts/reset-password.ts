// Admin reset for a forgotten password, no email involved. Needs MONGO_URI (read from .env).
// Usage: pnpm --filter @veoveo/server reset-password <email>
// The new password is asked interactively so it never lands in shell history.
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import User from "../features/users/user.model.js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !process.env.MONGO_URI) {
  console.error("Usage: pnpm --filter @veoveo/server reset-password <email>  (MONGO_URI required)");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = (await rl.question("Nueva contraseña (8-64 caracteres): ")).trim();
rl.close();
if (password.length < 8 || password.length > 64) {
  console.error("La contraseña debe tener entre 8 y 64 caracteres.");
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI);
// Only the password and sessions change; every other field of the user is left as is.
const result = await User.updateOne(
  { email },
  { $set: { password: await bcrypt.hash(password, 10), refreshTokens: [] }, $unset: { refreshToken: 1 } },
);
await mongoose.disconnect();

if (!result.matchedCount) {
  console.error(`No existe un usuario con el email ${email}.`);
  process.exit(1);
}
console.log(`Contraseña de ${email} actualizada. Todas sus sesiones se cerraron.`);
