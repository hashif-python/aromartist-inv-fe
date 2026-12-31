import {usePagedList} from '../../hooks/usePagedList';
import {Link} from 'react-router-dom';
import React,{useEffect,useRef,useState} from 'react';
import {apiClient as api,errorMessage} from '../../api/client';
import {useAuth} from '../../context/AuthContext';
import {RecipeEditor} from './ProductRecipe';
import {InvoiceReceipt} from './InvoiceReceipt';
import {toast} from 'sonner';
import {manualDiscount} from '../../utils/manualDiscount';
import {requestedOfferId,selectionForCoupon,canRestoreAutomatic} from '../../utils/offerSelection';
import {contactPayload,contactError} from '../../utils/invoiceContact';
const notifyError=detail=>{if(detail)toast.error(String(detail),{id:'web-pos-error'});};
const money=n=>`INR ${Number(n||0).toFixed(2)}`;
export default function DirectPOS(){
 const {user,hasPermission,singleLocationMode,storeSetup}=useAuth();const [workspace,setWorkspace]=useState({branches:[]}),[branchId,setBranch]=useState(storeSetup?.branchId||user?.branchId||''),[physicalBranchId,setPhysical]=useState(''),[cart,setCart]=useState([]),[creating,setCreating]=useState(false),[customers,setCustomers]=useState([]),[customerId,setCustomer]=useState('cust-walkin'),[method,setMethod]=useState('Cash'),[cash,setCash]=useState(''),[busy,setBusy]=useState(false),[quote,setQuote]=useState(null),[receipt,setReceipt]=useState(null),[pending,setPending]=useState(null),[confirmSale,setConfirmSale]=useState(null);const lock=useRef(false);
 const [guestName,setGuestName]=useState(''),[guestMobile,setGuestMobile]=useState('');
 const changeCustomer=value=>{setCustomer(value);setGuestName('');setGuestMobile('');};
 const customerDetails=()=>contactPayload(customerId,customers,guestName,guestMobile);
 const [payments,setPayments]=useState([{method:'Cash',amount:''},{method:'UPI',amount:''}]);
 const splitTotal=payments.reduce((n,p)=>n+Math.round(Number(p.amount||0)*100),0);
 const storageKey=`blend_checkout_${user?.id}`;const branch=workspace.branches.find(b=>b.id===branchId);const physical=workspace.branches.filter(b=>branch?.physicalBranches?.includes(b.id)&&!b.isVirtual);const usable=!!branch&&(!branch.isVirtual||!!physicalBranchId);

 const catalogue=usePagedList('/perfume-products/',{params:{branchId,physicalBranchId:physicalBranchId||undefined,status:'active'},pageSize:24,enabled:usable,staleTime:0});
 const {rows:visibleProducts,count:productCount,loading:posCatalogueLoading,error:posCatalogueError,refresh:reload,remote:posPagination}=catalogue;
 const {page:posPage,setPage:setPosPage,search,setSearch}=posPagination;
 useEffect(()=>{api.get('/perfume-workspace/',{params:{branchesOnly:1}}).then(r=>{setWorkspace(r.data);if(!branchId&&r.data.branches.length)setBranch(r.data.branches[0].id);}).catch(e=>notifyError(errorMessage(e)));api.get('/customers/').then(r=>setCustomers(r.data)).catch(e=>toast.error(errorMessage(e),{id:'web-pos-customers'}));const saved=sessionStorage.getItem(storageKey);if(saved){try{setPending(JSON.parse(saved));}catch{sessionStorage.removeItem(storageKey);}}},[]);
 useEffect(()=>{setQuote(null);},[branchId,physicalBranchId]);
 const changeBranch=(value)=>{if(cart.length&&!window.confirm('Clear the current cart and switch branch?'))return;setCart([]);changeCustomer('cust-walkin');clearDiscount();resetPromotions();setBranch(value);setPhysical('');};
 const add=p=>{setQuote(null);setCart(rows=>rows.some(r=>r.productId===p.id)?rows.map(r=>r.productId===p.id?{...r,qty:r.qty+1}:r):[...rows,{productId:p.id,recipeRevision:p.recipeRevision,pricingToken:p.pricingToken,qty:1,name:p.name,price:p.sellingPrice,volume:p.fillVolumeMl}]);};
 const [offerId,setOfferId]=useState('auto'),[couponInput,setCouponInput]=useState(''),[couponCode,setCouponCode]=useState(''),[quoteError,setQuoteError]=useState(''),[quoteAttempt,setQuoteAttempt]=useState(0);
 const clearCoupon=()=>{setCouponInput('');setCouponCode('');setQuote(null);};
 const resetPromotions=()=>{clearCoupon();setOfferId('auto');};
 const removeOffer=()=>{setQuote(null);setOfferId('none');toast.info('Offers disabled for this sale',{description:'Recalculating the total without the offer.'});};
 const restoreAutomatic=()=>{setQuote(null);setOfferId('auto');};
 const applyCoupon=()=>{if(!couponInput.trim())return;setCouponCode(couponInput.trim().toUpperCase());setOfferId(selectionForCoupon);setQuote(null);setQuoteAttempt(n=>n+1);};
 const total=cart.reduce((n,r)=>n+r.qty*Number(r.price),0);
 const done=i=>{setConfirmSale(null);setReceipt(i);setPayments([{method:'Cash',amount:''},{method:'UPI',amount:''}]);setCash('');setMethod('Cash');setCart([]);changeCustomer('cust-walkin');setQuote(null);clearDiscount();resetPromotions();setPending(null);sessionStorage.removeItem(storageKey);reload();toast.success('Sale completed',{description:i.invoiceNumber});};
 const status=async()=>{setBusy(true);try{const r=await api.get('/perfume-status/',{params:{checkoutKey:pending.checkoutKey}});if(r.data.invoice)done(r.data.invoice);else notifyError('No posted invoice found. Retry the saved original payment request below; do not create a fresh checkout.');}catch(e){notifyError(errorMessage(e));}finally{setBusy(false);}};
 const post=async(payload)=>{const r=await api.post('/sales/pos/checkout/',payload);done(r.data.invoice);};
 const pay=async()=>{
  if(lock.current||confirmSale)return;
  lock.current=true;setBusy(true);
  try{
   if(pending){const state=await api.get('/perfume-status/',{params:{checkoutKey:pending.checkoutKey}});if(state.data.invoice)return done(state.data.invoice);return await post(pending);}
   if(!confirmedQuote)throw Error(discountCheck.error||quoteError||'Wait for the verified cart total.');
   const contact=customerDetails();const invalidContact=contactError(contact);if(invalidContact)throw Error(invalidContact);
   const payload={...quotePayload(),...contact,paymentMethod:method,...(method==='Split'?{payments}:{}),gstRate,interState,discount:discountAmount,checkoutKey:crypto.randomUUID(),tendered:Number(cash||payable)};
   const r=await api.post('/perfume-quote/',payload);
   if(Math.round(Number(r.data.total)*100)!==Math.round(Number(confirmedQuote.total)*100)||String(r.data.offer?.id||'')!==String(confirmedQuote.offer?.id||'')){setQuote({...r.data,key:quoteKey});throw Error('Prices or offers changed. Review the new total before collecting payment.');}
   setQuote({...r.data,key:quoteKey});
   payload.expectedTotal=Number(r.data.total);
   if(method==='Split'&&(payments.length<2||new Set(payments.map(p=>p.method)).size!==payments.length||payments.some(p=>!/^\d+(\.\d{1,2})?$/.test(p.amount)||Number(p.amount)<=0)||splitTotal!==Math.round(Number(r.data.total)*100)))throw Error('Enter distinct payment methods and amounts matching the final total.');
   if(method==='Cash'&&Number(cash||payable)<Number(r.data.total))throw Error('Cash received is below the total.');
   setConfirmSale({payload,quote:r.data,branchName:branch.isVirtual?physical.find(b=>b.id===physicalBranchId)?.name:branch.name});
  }catch(e){notifyError(e.response||e.request?errorMessage(e):e.message);}
  finally{setBusy(false);lock.current=false;}
 };
 const confirmCheckout=async()=>{
  if(lock.current||!confirmSale)return;
  lock.current=true;setBusy(true);
  const payload=confirmSale.payload;
  try{
   // Store the original checkout key before sending payment, for safe retry after network failures.
   sessionStorage.setItem(storageKey,JSON.stringify(payload));setPending(payload);setConfirmSale(null);
   await post(payload);
  }catch(e){notifyError(e.response||e.request?errorMessage(e):e.message);
   if(e.response?.status>=400&&e.response?.status<500){
    try{const r=await api.get('/perfume-status/',{params:{checkoutKey:payload.checkoutKey}});if(r.data.invoice)done(r.data.invoice);else{setPending(null);sessionStorage.removeItem(storageKey);}}catch{/* Keep checkout key until status is known. */}
   }
  }finally{setBusy(false);lock.current=false;}
 };

 const [discountMode,setDiscountMode]=useState('amount');
 const [discountValue,setDiscountValue]=useState('');
 const canDiscount=hasPermission('pos.discount.apply');
 const discountCheck=manualDiscount(discountValue,discountMode,total,canDiscount);
 const discountAmount=discountCheck.amount;
 const clearDiscount=()=>{setDiscountMode('amount');setDiscountValue('');};
 useEffect(()=>{if(!cart.length){clearDiscount();resetPromotions();changeCustomer('cust-walkin');}},[cart.length]);
 useEffect(()=>{if(posCatalogueError)toast.error(String(posCatalogueError),{id:'web-pos-catalogue'});},[posCatalogueError]);
 const gstRate=18;
 const interState=false;
 const quotePayload=()=>({branchId,physicalBranchId,cart:cart.map(({productId,recipeRevision,pricingToken,qty})=>({productId,recipeRevision,pricingToken,qty})),discount:discountAmount,gstRate,interState,offerId:requestedOfferId(offerId,couponCode),couponCode:couponCode||undefined});
 const quoteKey=JSON.stringify(quotePayload());
 const confirmedQuote=!discountCheck.error&&quote?.key===quoteKey?quote:null;
 const payable=confirmedQuote?Number(confirmedQuote.total):Math.max(0,total-discountAmount);
 useEffect(()=>{
  setQuoteError('');
  setQuote(null);
  if(!usable||!cart.length||discountCheck.error){return;}
  const ctrl=new AbortController();
  const timer=setTimeout(()=>api.post('/perfume-quote/',quotePayload(),{signal:ctrl.signal}).then(({data})=>{if(!ctrl.signal.aborted)setQuote({...data,key:quoteKey});}).catch(e=>{if(!ctrl.signal.aborted){setQuote(null);const detail=errorMessage(e);if(!couponCode&&offerId!=='auto'&&offerId!=='none'&&detail.includes('Selected offer is not eligible'))setOfferId('auto');else{setQuoteError(detail);toast.error(detail,{id:'web-pos-quote'});}}}),250);
  return()=>{clearTimeout(timer);ctrl.abort();};
 },[quoteKey,usable,discountCheck.error,quoteAttempt]);

 const itemCount=cart.reduce((n,r)=>n+Number(r.qty||0),0);
 return <div className="space-y-5 pb-10 responsive-pos">
  <style>{`@media print {body *{visibility:hidden!important} #aroma-thermal,#aroma-thermal *{visibility:visible!important} #aroma-thermal{position:absolute!important;top:0;left:0;width:72mm!important;max-width:72mm!important;padding:0!important;border:0!important;box-shadow:none!important;background:white!important;color:black!important} @page{size:auto;margin:0}}`}</style>
  <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 px-6 py-6 text-white shadow-lg">
   <div className="flex flex-wrap items-center justify-between gap-4">
    <div><div className="text-xs uppercase tracking-[.2em] text-violet-200 font-bold">Aromartist · Retail Billing</div><h1 className="mt-1 text-2xl md:text-3xl font-black">Perfume POS</h1><Link to="/sales/settlement" className="inline-block mt-2 text-sm text-violet-100 underline">Daily Settlement / Opening Cash →</Link><p className="text-slate-300 text-sm mt-1">Blend to order · Stock-validated checkout · Quick billing</p></div>
    <div className="rounded-xl bg-white/10 px-5 py-3 text-right"><div className="text-xs text-slate-300">Current sale</div><div className="text-2xl font-extrabold">{money(payable)}</div><div className="text-xs text-slate-300">{itemCount} items</div></div>
   </div>
  </div>
  {pending&&<div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2"><strong>Checkout recovery required</strong><p className="text-sm">Controls are frozen until the original payment is resolved.</p><div className="flex gap-2 flex-wrap"><button className="erp-primary" disabled={busy} onClick={status}>Check original transaction status</button><button className="erp-primary" disabled={busy} onClick={pay}>Retry original request</button></div></div>}
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-end gap-4">
   {!singleLocationMode&&<label className="flex-1 min-w-[200px] text-xs font-semibold text-slate-600">Selling branch<select className="erp-input mt-1" disabled={!!pending||busy} value={branchId} onChange={e=>changeBranch(e.target.value)}><option value="">Select branch</option>{workspace.branches.map(b=><option key={b.id} value={b.id}>{b.name}{b.isVirtual?' (virtual)':''}</option>)}</select></label>}
   {branch?.isVirtual&&<label className="flex-1 min-w-[200px] text-xs font-semibold text-slate-600">Physical selling branch<select className="erp-input mt-1" disabled={!!pending||busy} value={physicalBranchId} onChange={e=>{setCart([]);changeCustomer('cust-walkin');clearDiscount();resetPromotions();setPhysical(e.target.value);}}><option value="">Select physical branch</option>{physical.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
   <button className="erp-secondary" type="button" disabled={!usable||!!pending||busy} onClick={()=>setCreating({mode:'mix'})}>Mix Fragrance</button>
  </div>
  {creating&&<RecipeEditor mixOnly key={creating.mode+':'+(creating.product?.id||'new')} initialMode={creating.mode} initialValues={creating.product?{recipe:creating.product.recipe,bottleSizeId:creating.product.bottleSizeId,fragranceType:creating.product.fragranceType,fillVolumeMl:creating.product.fillVolumeMl,pricingMode:'auto',formulaNo:'',status:'active'}:undefined} branchId={branchId} physicalBranchId={physicalBranchId} onCancel={()=>setCreating(false)} onSaved={p=>{setCreating(false);reload();add(p);}}/>}
  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
   <section className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
    <div className="p-5 border-b border-slate-100"><div className="flex items-center justify-between mb-4"><div><h2 className="text-lg font-extrabold text-slate-900">Product catalogue</h2><p className="text-xs text-slate-500">Choose a perfume to add to the current bill</p></div><span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">{productCount} products</span></div><input aria-label="Search products" className="erp-input w-full" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search perfume name or product code…"/></div>
    <div className="p-4 grid sm:grid-cols-2 2xl:grid-cols-3 gap-3 max-h-[660px] overflow-y-auto">
     
{posCatalogueLoading && (
  <div
    role="status"
    aria-live="polite"
    className="col-span-full flex min-h-[320px] flex-col items-center justify-center gap-4 py-12"
  >
    <div className="relative h-16 w-16">
      <div className="absolute inset-0 rounded-full border-4 border-violet-100" />
      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-violet-600 animate-spin" />
    </div>

    <div className="text-center">
      <h3 className="text-base font-semibold text-slate-800">
        Loading perfumes...
      </h3>
      <p className="mt-2 text-sm text-slate-500">
        Retrieving products, prices and stock availability.
      </p>
      <p className="mt-1 text-xs text-slate-400">
        Please wait a moment.
      </p>
    </div>

    <div className="flex items-center gap-2">
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className="h-2 w-2 rounded-full bg-violet-500 animate-bounce"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  </div>
)}
{posCatalogueError&&!posCatalogueLoading&&<div className="col-span-full p-4 text-slate-600">Product catalogue unavailable. <button className="erp-secondary" onClick={reload}>Retry loading products</button></div>}
     {!posCatalogueLoading&&!posCatalogueError&&visibleProducts.length===0&&<p className="col-span-full py-16 text-center text-sm text-slate-500">No perfumes found. Mix fragrances to begin.</p>}
     {!posCatalogueLoading&&!posCatalogueError&&productCount>24&&<div className="col-span-full flex items-center justify-between gap-2"><button className="erp-secondary" disabled={posPage<=1} onClick={()=>setPosPage(posPage-1)}>Previous</button><span>Page {posPage} / {Math.ceil(productCount/24)}</span><button className="erp-secondary" disabled={posPage*24>=productCount} onClick={()=>setPosPage(posPage+1)}>Next</button></div>}
     {!posCatalogueLoading&&!posCatalogueError&&visibleProducts.map(p=><article className="rounded-2xl border border-slate-200 p-4 bg-white hover:border-violet-300 hover:shadow-md transition-all flex flex-col gap-3" key={p.id}>
      <div className="flex justify-between gap-2"><div className="w-11 h-11 rounded-xl bg-violet-50 flex items-center justify-center text-xl">✦</div><span className={`self-start text-[11px] font-bold px-2 py-1 rounded-full ${p.available>0?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700'}`}>{p.available} available</span></div>
      <div><h3 className="font-extrabold text-slate-900 text-base">{p.name}</h3><p className="text-xs text-slate-500 mt-1">{p.fillVolumeMl} ml · {p.pricing?.typeName||'Perfume'}</p><p className="text-xl font-black text-violet-800 mt-2">{money(p.sellingPrice)}</p></div>
      {p.pricingError&&<p role="alert" className="text-xs text-red-600">{p.pricingError}</p>}
      <p className="text-xs text-slate-500 line-clamp-2">{(p.recipe||[]).map(r=>`${r.name} ${r.percentage}%`).join(' + ')}</p>
      <div className="grid grid-cols-2 gap-2 mt-auto"><button className="rounded-xl bg-violet-700 text-white text-xs font-bold py-2.5 disabled:opacity-40 hover:bg-violet-800" disabled={!!pending||busy||p.available<1} onClick={()=>add(p)}>+ Add to bill</button><button className="rounded-xl border border-violet-200 bg-violet-50 text-violet-800 text-xs font-bold py-2.5 disabled:opacity-40" disabled={!!pending||busy} onClick={()=>setCreating({mode:'mix',product:p})}>Mix Fragrance</button></div>
     </article>)}
    </div>
   </section>
   <section className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden xl:sticky xl:top-24">
    <div className="p-5 border-b border-slate-100 flex items-center justify-between"><div><h2 className="text-lg font-extrabold text-slate-900">Current sale</h2><p className="text-xs text-slate-500">{itemCount} items · Live cart</p></div><span className="rounded-xl bg-slate-900 text-white px-3 py-2 text-sm font-bold">BILL</span></div>
    <div className="px-5 py-3 max-h-[340px] overflow-y-auto space-y-3">
     {!cart.length&&<div className="py-12 text-center"><div className="text-3xl mb-2">🛍️</div><p className="font-semibold text-slate-600">Your cart is empty</p><p className="text-xs text-slate-400 mt-1">Select perfumes from the catalogue</p></div>}
     {cart.map(r=><div key={r.productId} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
      <div className="flex justify-between gap-2"><div><p className="text-sm font-bold text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.volume} ml · {money(r.price)} each</p></div><button className="text-rose-600 text-xs font-semibold" type="button" disabled={!!pending||busy} onClick={()=>{setQuote(null);setCart(rows=>rows.filter(x=>x.productId!==r.productId));}}>Remove</button></div>
      <div className="flex justify-between items-center mt-3"><div className="flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden"><button className="px-3 py-1.5 font-bold disabled:opacity-30" disabled={!!pending||busy||r.qty<=1} onClick={()=>{setQuote(null);setCart(rows=>rows.map(x=>x.productId===r.productId?{...x,qty:x.qty-1}:x));}}>−</button><span className="min-w-8 text-center text-sm font-bold">{r.qty}</span><button className="px-3 py-1.5 font-bold" disabled={!!pending||busy} onClick={()=>{setQuote(null);setCart(rows=>rows.map(x=>x.productId===r.productId?{...x,qty:x.qty+1}:x));}}>+</button></div><strong className="text-sm">{money(r.qty*Number(r.price))}</strong></div>
     </div>)}
    </div>
    <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-4">
     <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
      <label className="block text-xs font-bold text-slate-600">Customer<select className="erp-input mt-1 w-full" disabled={!!pending||busy||!!confirmSale} value={customerId} onChange={e=>changeCustomer(e.target.value)}><option value="cust-walkin">Walk-in customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name} · {c.mobile}</option>)}</select></label>
      {customerId==='cust-walkin'?<div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="text-xs font-semibold text-slate-600">Customer name (optional)<input className="erp-input mt-1 w-full" placeholder="Enter name" maxLength={160} disabled={!!pending||busy||!!confirmSale} value={guestName} onChange={e=>setGuestName(e.target.value)}/></label>
        <label className="text-xs font-semibold text-slate-600">Customer phone (optional)<input className="erp-input mt-1 w-full" placeholder="Enter phone" type="tel" maxLength={40} disabled={!!pending||busy||!!confirmSale} value={guestMobile} onChange={e=>setGuestMobile(e.target.value)}/></label>
      </div>:<p className="text-xs text-slate-600 break-words">Customer phone: {customerDetails().customerMobile||'Not available'}</p>}
     </div>
     <label className="block text-xs font-bold text-slate-600">Payment method<select className="erp-input mt-1 w-full" value={method} disabled={!!pending||busy} onChange={e=>setMethod(e.target.value)}>{['Cash','Card','UPI','Bank Transfer','Split'].map(m=><option key={m}>{m}</option>)}</select></label>
     {method==='Split'&&<div className="space-y-2">{payments.map((p,i)=><div key={i} className="flex gap-2"><select aria-label="Payment method" className="erp-input w-1/2" disabled={!!pending||busy} value={p.method} onChange={e=>setPayments(old=>old.map((x,j)=>j===i?{...x,method:e.target.value}:x))}>{['Cash','UPI','Card','Bank Transfer'].map(m=><option key={m} disabled={payments.some((x,j)=>j!==i&&x.method===m)}>{m}</option>)}</select><input aria-label="Payment amount" className="erp-input min-w-0 flex-1" type="number" min="0.01" step="0.01" value={p.amount} disabled={!!pending||busy} onChange={e=>setPayments(old=>old.map((x,j)=>j===i?{...x,amount:e.target.value}:x))}/><button type="button" disabled={!!pending||busy||payments.length<=2} onClick={()=>setPayments(old=>old.filter((_,j)=>j!==i))}>Remove</button></div>)}<button type="button" className="erp-primary" disabled={!!pending||busy||payments.length>=4} onClick={()=>setPayments(old=>[...old,{method:['Cash','UPI','Card','Bank Transfer'].find(m=>!old.some(x=>x.method===m)),amount:''}])}>Add payment</button><p>Remaining: {money(payable-splitTotal/100)}</p></div>}
     {method==='Cash'&&<label className="block text-xs font-bold text-slate-600">Cash received<input className="erp-input mt-1 w-full" type="number" min="0" step="0.01" disabled={!!pending||busy} value={cash} onChange={e=>setCash(e.target.value)} placeholder={String(payable.toFixed(2))}/></label>}
     <div className="rounded-xl border border-violet-100 bg-white p-3 space-y-3">
       {canDiscount?<><div className="flex items-center justify-between"><label className="text-sm font-bold text-slate-700" htmlFor="manual-discount">Manual discount</label>{discountValue&&<button type="button" className="text-xs font-semibold text-violet-700" disabled={!!pending||busy} onClick={clearDiscount}>Remove</button>}</div>
       <div className="flex gap-2"><select aria-label="Discount type" value={discountMode} disabled={!!pending||busy||!cart.length} onChange={e=>{setDiscountMode(e.target.value);setDiscountValue('');}} className="erp-input w-28"><option value="amount">Amount ₹</option><option value="percent">Percent %</option></select><input id="manual-discount" aria-label="Manual discount value" inputMode="decimal" type="text" value={discountValue} disabled={!!pending||busy||!cart.length} onChange={e=>setDiscountValue(e.target.value)} onBlur={()=>{if(discountCheck.error)toast.error(discountCheck.error,{id:'web-pos-discount'});}} placeholder="0.00" className="erp-input flex-1 min-w-0" aria-invalid={!!discountCheck.error}/></div>
       <div className="flex justify-between text-xs text-emerald-700"><span>Manual discount {confirmedQuote?'confirmed':'entered'}</span><strong>−{money(discountAmount)}</strong></div>
       {discountCheck.error&&<p className="text-xs text-slate-600">Correct or remove discount to continue.</p>}</>:discountValue?<button type="button" className="erp-secondary" onClick={clearDiscount}>Remove unauthorized discount</button>:null}
     </div>
     {cart.length>0&&<div className="space-y-3 border border-slate-200 rounded-xl p-3 bg-white">
       <label className="block text-sm font-semibold text-slate-700">Promo code</label><div className="flex flex-wrap gap-2"><input aria-label="Promo code" className="erp-input flex-1 min-w-[130px]" placeholder="Enter coupon code" value={couponInput} onChange={e=>setCouponInput(e.target.value)} disabled={busy||!!pending}/><button type="button" className="erp-primary" disabled={busy||!!pending||!couponInput.trim()} onClick={applyCoupon}>Apply</button>{couponCode&&<button type="button" className="erp-secondary" disabled={busy||!!pending} onClick={clearCoupon}>Remove</button>}</div>
       {confirmedQuote?.offer&&<div className="rounded-lg bg-emerald-50 text-emerald-800 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{confirmedQuote.couponApplied?'Coupon applied':offerId==='auto'?'Automatic offer applied':'Offer applied'}</strong>{!confirmedQuote.couponApplied&&<button type="button" className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40" disabled={busy||!!pending||!!confirmSale} onClick={removeOffer}>Remove offer</button>}</div><p>{confirmedQuote.offer.name} · Save {money(confirmedQuote.offer.discount)}</p>{confirmedQuote.offer.rewardAllocations?.map(row=><p key={row.key} className="text-xs mt-1">{cart.find(item=>String(item.productId)===String(row.key))?.name||"Eligible item"}: −{money(row.discount)}</p>)}</div>}
       {canRestoreAutomatic(offerId,couponCode,confirmedQuote)&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"><span className="text-slate-600">{offerId==='none'?'Automatic offers removed for this sale':'A specific offer is selected'}</span><button type="button" className="erp-secondary" disabled={busy||!!pending||!!confirmSale} onClick={restoreAutomatic}>Restore automatic offer</button></div>}
       {!couponCode&&confirmedQuote?.eligibleOffers?.some(o=>String(o.id)!==String(confirmedQuote.offer?.id))&&<div className="space-y-2"><strong>Eligible offers</strong>{confirmedQuote.eligibleOffers.filter(o=>String(o.id)!==String(confirmedQuote.offer?.id)).map(o=><button key={o.id} type="button" className="erp-secondary w-full text-left" disabled={busy||!!pending} onClick={()=>{setQuote(null);setOfferId(String(o.id));}}>Apply {o.name} · Save {money(o.discount)}</button>)}</div>}
       {quoteError||discountCheck.error?<p className="text-xs text-slate-600">Total not verified. Review discount, coupon or cart and retry.</p>:!confirmedQuote?<p className="text-xs text-slate-500">Checking final cart total…</p>:null}{quoteError&&!discountCheck.error&&<button type="button" className="erp-secondary" disabled={busy||!!pending} onClick={()=>setQuoteAttempt(n=>n+1)}>Retry total</button>}
     </div>}
     <div className="border-t border-dashed border-slate-300 pt-4 space-y-2"><div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>{money(total)}</span></div>{confirmedQuote&&Number(confirmedQuote.manualDiscount??discountAmount)>0&&<div className="flex justify-between text-sm text-emerald-700"><span>Manual discount</span><span>−{money(confirmedQuote.manualDiscount??discountAmount)}</span></div>}{confirmedQuote&&Number(confirmedQuote.promotionDiscount)>0&&<div className="flex justify-between text-sm text-emerald-700"><span>Offer / coupon</span><span>−{money(confirmedQuote.promotionDiscount)}</span></div>}<p className="text-[11px] text-amber-700">Final discounts are confirmed by the server.</p><div className="flex items-center justify-between pt-2"><strong className="text-base">Total payable</strong><strong className="text-2xl text-violet-800">{money(payable)}</strong></div>{method==='Cash'&&<p className="text-xs text-emerald-700">Estimated change: {money(Math.max(0,Number(cash||payable)-payable))}</p>}</div>
     <button className="w-full rounded-xl bg-violet-700 hover:bg-violet-800 py-3.5 text-white font-extrabold text-sm shadow-sm disabled:opacity-40" disabled={!!pending||busy||!confirmedQuote||!usable||!cart.length||cart.some(r=>!Number.isInteger(r.qty)||r.qty<1)} onClick={pay}>{busy?'Processing…':'Validate Stock & Complete Sale →'}</button>
     {confirmedQuote&&<div className="rounded-xl bg-white p-3 text-xs border border-slate-200"><h3 className="font-bold mb-2">Ingredient & packaging requirements</h3>{(quote.ingredients||[]).map(r=><p key={r.materialId}>{r.name}: {r.required} {r.unit} required / {r.available} available</p>)}</div>}
    </div>
   </section>
  </div>
  {receipt&&<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3 flex-wrap mb-4"><h2 className="font-extrabold text-lg text-emerald-700">✓ Sale completed · {receipt.invoiceNumber}</h2><button type="button" className="erp-primary" onClick={()=>window.print()}>Print thermal receipt</button></div><InvoiceReceipt invoice={receipt} thermal id="aroma-thermal"/><p className="text-center text-xs text-slate-500 mt-3">Invoice saved in Sales → Invoices. Ingredients were deducted once.</p></div>}

 {confirmSale&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setConfirmSale(null);}}>
  <div role="dialog" aria-modal="true" aria-labelledby="confirm-perfume-sale-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
   <div className="bg-slate-900 px-6 py-5 text-white"><div className="text-xs font-semibold uppercase tracking-widest text-cyan-300">Perfumosol POS</div><h2 id="confirm-perfume-sale-title" className="mt-1 text-xl font-bold">Confirm payment</h2><p className="mt-1 text-sm text-slate-300">Review the sale before posting the invoice.</p></div>
   <div className="space-y-3 px-6 py-5 text-sm">
    <div className="flex justify-between gap-3"><span className="text-slate-500">Branch</span><strong className="text-right">{confirmSale.branchName}</strong></div>
    <div className="flex justify-between gap-3"><span className="text-slate-500">Customer name</span><strong className="text-right break-words min-w-0">{confirmSale.payload.customerName||'Walk-in customer'}</strong></div>
    <div className="flex justify-between gap-3"><span className="text-slate-500">Customer phone</span><strong className="text-right break-words min-w-0">{confirmSale.payload.customerMobile||'—'}</strong></div>
    <div className="flex justify-between"><span className="text-slate-500">Items</span><strong>{itemCount}</strong></div>
    <div className="flex justify-between"><span className="text-slate-500">Payment method</span><strong>{confirmSale.payload.paymentMethod}</strong></div>{confirmSale.payload.payments?.map(p=><div key={p.method}>{p.method}: {money(p.amount)}</div>)}
    <div className="border-t border-slate-200 pt-3 flex justify-between"><span className="text-slate-500">Subtotal</span><strong>{money(total)}</strong></div>
    <div className="flex justify-between"><span className="text-slate-500">Discount</span><strong className="text-emerald-700">−{money(confirmSale.quote.discount ?? confirmSale.payload.discount)}</strong></div>
    <div className="rounded-xl bg-cyan-50 px-4 py-3 flex items-center justify-between"><span className="font-semibold text-slate-800">Amount to collect</span><strong className="text-xl text-slate-950">{money(confirmSale.quote.total)}</strong></div>
    <p className="text-xs text-slate-500">The server has verified prices, stock and any applied coupon or promotion.</p>
   </div>
   <div className="flex gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4"><button type="button" disabled={busy} onClick={()=>setConfirmSale(null)} className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 hover:bg-slate-100">Cancel</button><button type="button" disabled={busy} onClick={confirmCheckout} className="flex-1 rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy?'Processing…':'Confirm & post sale'}</button></div>
  </div>
 </div>}
 </div>;
}
