import {createRequire} from "node:module";
import {once} from "node:events";
import assert from "node:assert/strict";
import {practiceServer} from "../preparation/server.mjs";
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve("playwright",{paths:[process.cwd(),process.cwd()+"/../client"]}));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
try{
  for(const width of [320,390,1280]){
    const server=practiceServer().listen(0,"127.0.0.1");
    await once(server,"listening");
    const origin="http://127.0.0.1:"+server.address().port;
    const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"});
    const page=await ctx.newPage();
    page.setDefaultTimeout(4500);
    const errors=[],writes=[];
    page.on("pageerror",e=>errors.push(e.message));
    await ctx.route("**/*",route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin){errors.push(url.origin);return route.abort()}
      if(req.method()==="POST")writes.push(url.pathname.split("/").at(-1));
      return route.continue();
    });
    try{
      const text=name=>page.getByText(name,{exact:true}).waitFor();
      const next=page.locator("#next");
      await page.goto(origin);
      await text("Accept delivery");
      await page.check("#drop");
      await next.click();
      await text("Collect the bag");
      await ctx.setOffline(true);
      await page.waitForFunction(()=>!navigator.onLine && document.querySelector("#next").disabled);
      assert.equal(writes.length,1);
      await ctx.setOffline(false);
      await next.click();
      await text("Ready to leave");
      await page.reload();
      await text("Start delivery");
      await next.click();
      await text("On the way");
      assert.match(await page.locator("#location").innerText(),/%/);
      await page.fill("#pin","1111");
      await next.click();
      await text("Incorrect practice PIN.");
      assert.equal(await page.inputValue("#pin"),"");
      await page.fill("#pin","4826");
      await page.check("#drop");
      await next.click();
      await text("Delivery complete");
      assert.ok(await next.isDisabled());
      assert.deepEqual(writes,["claim","picked-up","delivering","delivered","delivered"]);
      assert.deepEqual(errors,[]);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      console.log("PASS",width,"lost claim, offline lock, reconnect, pickup, reload, tracking, wrong PIN, lost completion reply");
    }catch(e){console.error(errors,await page.locator("body").innerText());throw e}
    finally{await ctx.close();server.close()}
  }
}finally{await browser.close()}
