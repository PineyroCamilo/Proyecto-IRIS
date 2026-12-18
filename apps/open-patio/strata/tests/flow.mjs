import {chromium} from 'playwright-core';import bin from '@sparticuz/chromium';import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:await bin.executablePath(),args:bin.args,headless:true})
const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:.65,hasTouch:true});p.setDefaultTimeout(35000)
let errors=[];p.on('pageerror',e=>{console.log('ERR',e.message);errors.push(e.message)})
const wait=n=>p.waitForTimeout(n),cap=async name=>p.screenshot({path:'/tmp/'+name+'.jpg',quality:87,timeout:60000}),click=async act=>p.evaluate(act=>{let el=document.querySelector('#content [data-act="'+act+'"]')||document.querySelector('[data-act="'+act+'"]');if(!el||el.disabled)throw Error('Missing '+act);el.click()},act)
try{
await p.goto('file://'+process.cwd()+'/dist/index.html')
await p.waitForSelector('#intro',{state:'hidden'})
console.log('home');await click('play');await wait(1650);await p.waitForFunction(()=>document.getElementById('target').innerText.includes('Amatista'));console.log('playing');await cap('v3play')
await p.keyboard.down('Space');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('openpatio.strata.01')).broken>=1);await p.keyboard.up('Space');console.log('broke');
await click('bag');await wait(500);await cap('v3bag');await click('forge');await click('startjob');await click('forge');await click('polish');await wait(400);await cap('polish')
await p.evaluate(async()=>{for(let j=0;j<7&&document.querySelector('.arc');j++){
 await new Promise(res=>{function frame(){if(!document.querySelector('.arc'))return res()
 const a=parseFloat(document.querySelector('.arc').style.transform.slice(7))+33,b=parseFloat(document.querySelector('.needle').style.transform.slice(7));if(Math.abs(a-b)<21){document.getElementById('wheel').click();res()}else requestAnimationFrame(frame)}frame()});await new Promise(r=>setTimeout(r,530))}})
console.log('polish',await p.locator('#content').innerText());await click('claim');await click('goals');await click('reward');await click('up');await click('tool')
let data=await p.evaluate(()=>JSON.parse(localStorage.getItem('openpatio.strata.01')));assert(data.tool===2&&data.sparks===4);console.log('upgrade',data.coins);
await click('close');await p.reload();await p.waitForSelector('#intro',{state:'hidden'});assert.equal(await p.locator('#play span').textContent(),'Continuar');console.log('PASS',errors)
}finally{await browser.close()}
