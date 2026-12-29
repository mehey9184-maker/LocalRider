'use strict'
// Optional isolated browser for manual practice. Never changes the user's device location.
const {chromium}=require('playwright')
async function open(){
  const origin='http://127.0.0.1:4904'
  const browser=await chromium.launch({headless:false,executablePath:process.env.CHROMIUM})
  try{
    const context=await browser.newContext({viewport:{width:390,height:844}})
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await context.grantPermissions(['geolocation'],{origin})
    const update=()=>context.setGeolocation({latitude:-26.21,longitude:28.04,accuracy:6})
    await update()
    const page=await context.newPage()
    await page.goto(origin)
    const timer=setInterval(()=>update().catch(()=>clearInterval(timer)),12000)
    page.on('close',()=>{clearInterval(timer);void browser.close()})
  }catch(e){await browser.close();throw e}
}
open().catch(e=>{console.error(e);process.exitCode=1})
