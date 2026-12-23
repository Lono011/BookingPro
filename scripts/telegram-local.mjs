/**
 * Local Telegram transport. No tunnel or public HTTPS endpoint is necessary.
 * Forward updates to the existing protected webhook, and run notification jobs.
 * Never use polling if this bot already has an external webhook registered.
 */
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const cronSecret = process.env.CRON_SECRET;
const base = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
if (!token || !secret || !cronSecret || !process.env.TELEGRAM_BOT_USERNAME) {
  console.error("Telegram is not configured. Run npm run telegram:setup first.");
  process.exit(1);
}
if (!/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(base)) {
  console.error("Local polling requires APP_URL to be a loopback URL. Use webhook mode for deployments.");
  process.exit(1);
}
let stopped = false;
const controller = new AbortController();
for (const signal of ["SIGINT","SIGTERM"]) process.on(signal,()=>{stopped=true;controller.abort()});
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
async function bot(method, payload={}, timeout=15000) {
  const response = await fetch("https://api.telegram.org/bot"+token+"/"+method,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),
    signal:AbortSignal.any([controller.signal,AbortSignal.timeout(timeout)])
  });
  const result=await response.json();
  if(!response.ok||!result.ok) throw new Error("Telegram HTTP "+(result.error_code || response.status));
  return result.result;
}
async function local(path,headers,data) {
  const response=await fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(data),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
  if(!response.ok) throw new Error("Local API HTTP "+response.status);
  return response.json();
}
async function waitForApp(){
  for(let i=0;i<60&&!stopped;i++){
    try {const response=await fetch(base+"/api/health",{signal:AbortSignal.timeout(2000)});if(response.ok)return true;} catch {}
    await pause(1000);
  }
  return false;
}
try{
  if(!await waitForApp())throw new Error("Local application did not start.");
  const me=await bot("getMe");
  const hook=await bot("getWebhookInfo");
  if(hook.url)throw new Error("A webhook is already registered. Stop local polling; do not interrupt a production bot.");
  console.log("Telegram polling active: @"+me.username);
  let offset=0, nextCron=0;
  while(!stopped){
    try{
      if(Date.now()>=nextCron){
        nextCron=Date.now()+30000;
        const result=await local("/api/cron/notifications",{Authorization:"Bearer "+cronSecret},{});
        if(result.processed) console.log("Notification jobs:",result.processed,"sent:",result.sent,"failed:",result.failed);
      }
      const updates=await bot("getUpdates",{offset,timeout:20,allowed_updates:["message","callback_query"]},30000);
      for(const update of updates){
        await local("/api/telegram/webhook",{"x-telegram-bot-api-secret-token":secret},update);
        offset=update.update_id+1;
      }
    }catch(error){
      if(stopped)break;
      console.warn("Telegram worker will retry:", error.message?.startsWith("Telegram HTTP")||error.message?.startsWith("Local API HTTP")?error.message:"Network or local server error");
      await pause(3000);
    }
  }
}catch(error){
  if(!stopped){console.error("Telegram setup:",error.message?.startsWith("A webhook")||error.message?.startsWith("Local application")||error.message?.startsWith("Telegram HTTP")?error.message:"Cannot connect to Telegram. Check token, network and proxy.");process.exitCode=1;}
}
