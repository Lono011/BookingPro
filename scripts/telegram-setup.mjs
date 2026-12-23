import { createInterface } from "node:readline/promises";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
const rl=createInterface({input:process.stdin,output:process.stdout});
let token, chat;
try{
  token=(await rl.question("BotFather token (stored only in .env.local): ")).trim();
  chat=(await rl.question("Admin Telegram chat/user ID: ")).trim();
}finally{rl.close()}
if(!/^\d{6,}:\S{20,}$/.test(token)||!/^\d+$/.test(chat)){
  console.error("Invalid token or private chat ID.");process.exit(1);
}
try{
  const call=async(method,payload={})=>{
    const response=await fetch("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
    return response.json();
  };
  const me=await call("getMe");
  if(!me.ok||!me.result?.username)throw new Error("Invalid bot token.");
  const hook=await call("getWebhookInfo");
  if(!hook.ok)throw new Error("Could not check webhook configuration.");
  const target=".env.local";
  if(!existsSync(target))throw new Error("Run npm run setup:local first.");
  const original=readFileSync(target,"utf8");
  const values={TELEGRAM_BOT_TOKEN:token,TELEGRAM_BOT_USERNAME:me.result.username,TELEGRAM_ADMIN_CHAT_ID:chat};
  for(const key of ["TELEGRAM_WEBHOOK_SECRET","CRON_SECRET"]){if(!new RegExp("^"+key+"=.+","m").test(original))values[key]=randomBytes(32).toString("hex")}
  const lines=original.split(/\r?\n/).filter(line=>!Object.hasOwn(values,line.split("=")[0]));
  writeFileSync(target, lines.filter(Boolean).concat(Object.entries(values).map(([k,v])=>k+"="+v)).join("\n")+"\n",{mode:0o600});
  console.log("Configured @"+me.result.username+". Open https://t.me/"+me.result.username+" and send /start.");
  const test=await call("sendMessage",{chat_id:chat,text:"BookingPro подключён. Тестовое уведомление."});
  console.log(test.ok?"Admin notification delivered.":"Admin notification not delivered. Open the bot and send /start, then test in CRM.");
  if(hook.result.url)console.log("An existing webhook is registered. Local polling is disabled until you intentionally switch transport.");
}catch(e){console.error(e.message==="Invalid bot token."?e.message:"Telegram setup failed. Check connection and configuration.");process.exitCode=1}
