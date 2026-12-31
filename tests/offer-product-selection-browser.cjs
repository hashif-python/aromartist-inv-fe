// Mocked-API browser integration test. Run with Playwright + Chromium installed.
// Start the server with VITE_API_BASE_URL=/api/v1 npm run dev -- --host 127.0.0.1 --port 5179
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const catalogue=[
 {id:'amber-100',name:'Amber · PARFUM · 100 ml'},
 {id:'amber-30',name:'Amber · PARFUM · 30 ml'},
 {id:'aqua-50',name:'Aqua · PARFUM · 50 ml'},
 {id:'musk-100',name:'Musk · PARFUM · 100 ml'},
];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  const payloads=[];
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/v1/**',async route=>{
   const url=new URL(route.request().url());
   const path=url.pathname.slice('/api/v1'.length);
   const method=route.request().method();
   let data=[];
   if(path==='/auth/me/')data={id:1,username:'owner',name:'Test owner',role:'owner',permissions:['*'],organization:'Test organization'};
   else if(path==='/auth/token/refresh/')data={};
   else if(path==='/offers/options/')data={allBranchesAllowed:true,branches:[],products:catalogue};
   else if(path==='/offers/'&&method==='POST'){
    const payload=route.request().postDataJSON();
    payloads.push(payload); data={id:'test-offer',...payload};
   }
   else if(path==='/offers/')data=[];
   await route.fulfill({status:method==='POST'&&path==='/offers/'?201:200,json:data});
  });
  const url=process.env.E2E_URL||'http://127.0.0.1:5179';
  const master=page.getByRole('checkbox',{name:/Select all products/});
  const checkboxes=page.getByRole('group',{name:'Eligible products'}).getByRole('checkbox');
  const search=page.getByRole('textbox',{name:'Search eligible products'});
  const save=page.getByRole('button',{name:'Save offer',exact:true});
  await page.goto(url+'/sales/offers/create');
  await page.waitForFunction(()=>document.querySelectorAll('.offer-master-option input:not([disabled])').length===1);
  assert.equal(await master.isChecked(),true);
  assert.equal(await checkboxes.count(),4);
  assert.equal(await page.locator('.offers-product-checklist input:checked').count(),4);
  await page.getByRole('button',{name:'Clear selection',exact:true}).click();
  assert.equal(await master.isChecked(),false);
  assert.equal(await page.locator('.offers-product-checklist input:checked').count(),0);
  assert.equal(await save.isDisabled(),true);
  await search.fill('Amber');
  assert.equal(await checkboxes.count(),2);
  await master.check();
  assert.equal(await page.locator('.offers-product-checklist input:checked').count(),2);
  await page.getByRole('checkbox',{name:'Amber · PARFUM · 30 ml',exact:true}).uncheck();
  assert.equal(await master.isChecked(),false);
  assert.equal(await master.evaluate(node=>node.indeterminate),true);
  await search.clear();
  assert.equal(await page.locator('.offers-product-checklist input:checked').count(),3);
  assert.equal(await page.getByRole('checkbox',{name:'Musk · PARFUM · 100 ml',exact:true}).isChecked(),true);
  await page.getByRole('textbox',{name:'Offer name',exact:true}).fill('Filtered specific offer');
  await save.click();
  await page.waitForURL('**/sales/offers');
  assert.deepEqual(payloads[0].products,['amber-100','aqua-50','musk-100']);
  await page.goto(url+'/sales/offers/create');
  await page.waitForFunction(()=>document.querySelectorAll('.offer-master-option input:not([disabled])').length===1);
  await page.getByRole('textbox',{name:'Offer name',exact:true}).fill('All products offer');
  await save.click();
  await page.waitForURL('**/sales/offers');
  assert.deepEqual(payloads[1].products,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS: master selection, search, individual exclusion, cleared selection and both saved payloads.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
