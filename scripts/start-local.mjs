import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if(existsSync(".env.local"))process.loadEnvFile(".env.local");
const server=spawn(process.execPath,["--use-env-proxy","node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1"],{stdio:"inherit",env:process.env});
let worker;
if(process.env.TELEGRAM_BOT_TOKEN&&process.env.TELEGRAM_BOT_USERNAME){
  worker=spawn(process.execPath,["--use-env-proxy","scripts/telegram-local.mjs"],{stdio:"inherit",env:process.env});
  worker.on("exit",code=>{if(code)console.warn("Telegram worker stopped; web application remains available.")});
}
const stop=()=>{worker?.kill();server.kill()};
process.on("SIGINT",stop);process.on("SIGTERM",stop);
server.on("exit",code=>{worker?.kill();process.exitCode=code||0});
