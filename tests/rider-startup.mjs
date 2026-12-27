import { createRequire } from "node:module";
import { createServer } from "node:http";
import { once } from "node:events";
import { gzipSync } from "node:zlib";
import { readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve("playwright", {paths:[process.cwd(),process.cwd()+"/../client"]}));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:["--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
const mime = {".js":"text/javascript",".css":"text/css",".html":"text/html",".json":"application/json",".svg":"image/svg+xml"};
async function measure(dir, optimized) {
  const files = new Map();
  for (const file of ["index.html","manifest.json","app-icon.svg","sw.js","firebase-messaging-sw.js",
      ...readdirSync(dir+"/assets").map(name => "assets/"+name)]) {
    files.set("/"+file, gzipSync(readFileSync(dir+"/"+file)));
  }
  const requests = [];
  const server = createServer((req,res) => {
    const path = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
    const body = files.get(path);
    if (!body) return res.writeHead(404).end();
    requests.push(path);
    res.writeHead(200,{"Content-Type":mime[extname(path)],"Content-Encoding":"gzip",
      "Content-Length":body.length,"Cache-Control":path.startsWith("/assets/")?"public,max-age=31536000,immutable":"no-cache",
      "Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:"});
    res.end(body);
  }).listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin = "http://127.0.0.1:"+server.address().port;
  const context = await browser.newContext({viewport:{width:390,height:844}});
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:150,
    downloadThroughput:125000,uploadThroughput:62500,connectionType:"cellular3g"});
  const login = page.locator('input[type="email"]');
  try {
    await page.goto(origin+"/",{waitUntil:"commit"});
    await login.waitFor({timeout:22000});
    const ready = Math.round(await page.evaluate(()=>performance.now()));
    await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready.then(()=>true),
      new Promise((_,reject)=>setTimeout(()=>reject(Error("service worker timeout")),20000))]));
    const paths = [...new Set(requests)];
    const bytes = list => list.reduce((total,path)=>total+files.get(path).length,0);
    const js = paths.filter(path=>path.endsWith(".js") && path!=="/sw.js");
    console.log(dir,{readyMs:ready,jsGzip:bytes(js),uniqueGzip:bytes(paths),requestedGzip:bytes(requests),js});
    if (!optimized) return;
    assert.ok(bytes(js)<340000,"startup JS budget exceeded");
    assert.ok(bytes(paths)<380000,"install budget exceeded");
    assert.ok(!paths.some(p=>/HistoryCharts|maplibre|riderStore|Html5Qrcode|index\.esm/.test(p)));
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const chart = [...files.keys()].find(path=>path.includes("/HistoryCharts-"));
    assert.ok(chart);
    await page.evaluate(path=>import(path).then(()=>true),chart);
    await page.waitForFunction(path=>caches.match(path).then(Boolean),chart);
    // Exercise production module resolution without camera, GPS or sign-in.
    for (const prefix of ["TripMaps-", "HistoryMap-", "MapboxAppMapBackground-", "Html5QrcodePlugin-", "index.esm-", "riderStore-"]) {
      const path = [...files.keys()].find(file => file.startsWith("/assets/"+prefix) && file.endsWith(".js"));
      assert.ok(path, prefix);
      await page.evaluate(file => import(file).then(() => true), path);
      await page.waitForFunction(file => caches.match(file).then(Boolean), path);
    }
    console.log("PASS deferred modules loaded and cached on demand");
    const count = requests.length;
    await context.setOffline(true);
    await page.reload({waitUntil:"domcontentloaded",timeout:10000});
    await login.waitFor({timeout:6000});
    await page.evaluate(path=>import(path).then(()=>true),chart);
    assert.equal(requests.length,count);
    assert.deepEqual(errors,[]);
    console.log("PASS offline login screen and previously opened chart chunk");
  } catch(e) {
    console.log(errors,requests,(await page.locator("body").innerText()).slice(0,180));
    throw e;
  } finally {
    await context.close();
    server.close();
  }
}
try {
  if (process.argv[2]) await measure(process.argv[2],false);
  await measure("dist",true);
} finally { await browser.close(); }
