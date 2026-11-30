/**
 * pm2: backend va panel bitta serverda. Ishga tushirish (repo ildizidan):
 *
 *   pm2 start deploy/ecosystem.config.cjs && pm2 save
 *   pm2 reload deploy/ecosystem.config.cjs     # yangilashdan keyin
 *
 * Ikkalasi ham faqat 127.0.0.1 da tinglaydi — tashqaridan faqat nginx orqali (deploy/nginx).
 * Muhit o'zgaruvchilari: crm-backend/.env va crm-sotuv-paneli/.env.production.local
 * (namunalar — deploy/env/). Bu faylga hech qanday maxfiy qiymat yozilmaydi.
 */
const path = require("node:path")

const root = path.resolve(__dirname, "..")

module.exports = {
  apps: [
    {
      name: "crm-backend",
      cwd: path.join(root, "crm-backend"),
      script: "src/server.ts",
      // .env dagi qiymatlar; NODE_ENV pastda majburan production.
      node_args: "--env-file=.env",
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
      // server.ts to'xtash uchun 10 soniya kutadi (ochiq so'rovlar, fon ishlari).
      kill_timeout: 15_000,
      max_memory_restart: "400M",
      // Ketma-ket yiqilsa — pm2 to'xtovsiz qayta ishga tushirib, serverni band qilmasin.
      exp_backoff_restart_delay: 1_000,
      max_restarts: 20,
      time: true,
    },
    {
      name: "crm-panel",
      cwd: path.join(root, "crm-sotuv-paneli"),
      script: "node_modules/next/dist/bin/next",
      args: "start --hostname 127.0.0.1 --port 3000",
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
      kill_timeout: 15_000,
      max_memory_restart: "600M",
      exp_backoff_restart_delay: 1_000,
      max_restarts: 20,
      time: true,
    },
  ],
}
