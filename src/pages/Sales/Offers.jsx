import {useNavigate,useLocation} from 'react-router-dom';
import React, { useEffect, useState, useRef } from 'react';
import { apiClient, errorMessage } from '../../api/client';
import './Offers.css';
import {toast} from 'sonner';
import {useAuth} from '../../context/AuthContext';
import {allOfferProducts,clearOfferProducts,selectionFromOfferProducts,toggleOfferProduct,validOfferProductSelection,offerProductPayload} from '../../utils/offerProductSelection';

const initialForm = {
  name: '', code: '', description: '', rule:'STANDARD', offer_type: 'BUY_X_GET_Y',
  status: 'active', automatic:true, requires_coupon:false, redemption_limit:0, repeatable:true, starts_at:null, ends_at:null, buy_quantity: 1, get_quantity: 1,
  discount_percentage: 0, discount_amount: 0, products: [], branches: [],
};
const types = [
  ['BUY_X_GET_Y', 'Buy X Get Y'],
  ['PERCENTAGE_DISCOUNT', 'Percentage discount'],
  ['FIXED_DISCOUNT', 'Fixed amount discount'],
];
const ruleOptions=[
 ['STANDARD','Custom offer'],
 ['BUY_50_REWARD_30_50','Buy 2 × 50 or 100 ml, get 1 free'],
 ['SINGLE_ITEM_VOUCHER','₹100 voucher · exactly one product'],
 ['BUY_N_PERCENT_ONE','Buy 2, get 40% off one product'],
];
const ruleSummary=o=>o.rule==='BUY_50_REWARD_30_50'?'Buy two 50 ml bottles and get a 30/50 ml bottle free, or two 100 ml bottles and get a 30/50/100 ml bottle free. The cheapest qualifying reward is free. The two paid bottles must be the same size; 30 ml is reward-only.':o.rule==='SINGLE_ITEM_VOUCHER'?`₹${o.discount_amount} voucher for exactly one product (quantity 1). One redemption per code.`:o.rule==='BUY_N_PERCENT_ONE'?`Buy ${o.buy_quantity} eligible units, get ${o.discount_percentage}% off the cheapest one per qualifying group.`:'';
const pretty = (value) => value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function Offers() {
  const {hasPermission}=useAuth();
  const canView=hasPermission('sales.offer.view'),canCreate=hasPermission('sales.offer.create'),canEdit=hasPermission('sales.offer.edit'),canDelete=hasPermission('sales.offer.delete');
  const navigate=useNavigate();const location=useLocation();
  const base='/sales/offers';const parts=location.pathname.slice(base.length).split('/').filter(Boolean);
  const mode=parts[0]==='create'?'create':parts[1]==='edit'?'edit':parts[0]?'detail':'list';
  const id=mode==='edit'||mode==='detail'?parts[0]:null;
  const [search,setSearch]=useState('');const [status,setStatus]=useState('');
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ ...initialForm });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saveLock=useRef(false);
  const [products, setProducts] = useState([]);
  const [branchOptions,setBranchOptions]=useState([]),[allBranchesAllowed,setAllBranchesAllowed]=useState(false),[optionsReady,setOptionsReady]=useState(false);
  const [productSearch,setProductSearch] = useState('');
  const [productSelection,setProductSelection]=useState(allOfferProducts);
  const allProducts=productSelection.all;
  const selectedProductIds=new Set(productSelection.ids);
  const selectedCount=allProducts?products.length:selectedProductIds.size;
  const productSelectionValid=validOfferProductSelection(productSelection);
  const masterProductCheckbox=useRef(null);
  useEffect(()=>{
    if(masterProductCheckbox.current)masterProductCheckbox.current.indeterminate=!allProducts&&selectedCount>0;
  },[allProducts,selectedCount,mode,optionsReady,busy]);
  const hasRedemptions=Number(form.redemption_count||0)>0;
  const isCoupon=!!form.requires_coupon;
  const retailRule=form.rule||'STANDARD';
  const activation=isCoupon?'coupon':form.automatic?'automatic':'manual';
  const toggleProduct=id=>setProductSelection(previous=>toggleOfferProduct(previous,products,id));
  const visibleProducts=products.filter(p=>String(p.name||'').toLowerCase().includes(productSearch.trim().toLowerCase()));
  const changeActivation=value=>setForm(p=>{
    const coupon=value==='coupon';
    if(hasRedemptions&&coupon!==p.requires_coupon)return p;
    if(coupon)return {...p,rule:p.rule==='SINGLE_ITEM_VOUCHER'?p.rule:'STANDARD',requires_coupon:true,automatic:false,offer_type:'FIXED_DISCOUNT',redemption_limit:1,repeatable:false,discount_percentage:0,discount_amount:p.requires_coupon?p.discount_amount:'',code:p.requires_coupon?p.code:''};
    return {...p,rule:p.rule==='SINGLE_ITEM_VOUCHER'?'STANDARD':p.rule,requires_coupon:false,automatic:value==='automatic',repeatable:p.requires_coupon?true:p.repeatable,redemption_limit:p.requires_coupon?0:p.redemption_limit,code:p.requires_coupon?'':p.code};
  });

  const chooseRule=rule=>setForm(p=>{
    if(hasRedemptions)return p;
    const defaults=['Buy 2 Get 1 – 50 ml','Buy 2 Get 1 – 50/100 ml','₹100 single-product voucher','Buy 2 Get 40% Off One'];
    const keepName=p.name&&(!defaults.includes(p.name)||editing);
    if(rule==='BUY_50_REWARD_30_50')return {...p,rule,offer_type:'BUY_X_GET_Y',requires_coupon:false,automatic:true,buy_quantity:2,get_quantity:1,discount_percentage:0,discount_amount:0,repeatable:false,redemption_limit:0,name:keepName?p.name:'Buy 2 Get 1 – 50/100 ml',code:p.requires_coupon?'':p.code};
    if(rule==='SINGLE_ITEM_VOUCHER')return {...p,rule,offer_type:'FIXED_DISCOUNT',requires_coupon:true,automatic:false,buy_quantity:1,get_quantity:1,discount_amount:100,discount_percentage:0,repeatable:false,redemption_limit:1,name:keepName?p.name:'₹100 single-product voucher',code:p.requires_coupon?p.code:''};
    if(rule==='BUY_N_PERCENT_ONE')return {...p,rule,offer_type:'PERCENTAGE_DISCOUNT',requires_coupon:false,automatic:true,buy_quantity:2,get_quantity:1,discount_percentage:40,discount_amount:0,repeatable:false,redemption_limit:0,name:keepName?p.name:'Buy 2 Get 40% Off One',code:p.requires_coupon?'':p.code};
    return {...p,rule:'STANDARD'};
  });
  const update = (field, value) => setForm(previous => ({ ...previous, [field]: value }));
  const reset = () => { setEditing(null); setForm({ ...initialForm }); setProductSearch(''); setProductSelection(allOfferProducts()); setError(''); };
  useEffect(()=>{if(error)toast.error(error,{id:'offers-error'});},[error]);
  const refresh = async () => {
    try {
      const response = (await apiClient.get('/offers/')).data;
      setRows(Array.isArray(response) ? response : Array.isArray(response?.results) ? response.results : []);
      setError('');
    } catch (e) {
      setRows([]);
      setError(errorMessage(e));
    }
  };
  useEffect(()=>{if(canView)refresh();},[canView]);
  useEffect(()=>{
    let live=true;setOptionsReady(false);
    if(!canView||!((mode==='create'&&canCreate)||(mode==='edit'&&canEdit)))return;
    apiClient.get('/offers/options/',{params:{action:mode}}).then(({data})=>{
      if(!live)return;
      setProducts(data.products||[]);setBranchOptions(data.branches||[]);setAllBranchesAllowed(!!data.allBranchesAllowed);setOptionsReady(true);
    }).catch(e=>{if(live)setError(errorMessage(e));});
    return()=>{live=false;};
  },[mode,canView,canCreate,canEdit]);
  useEffect(()=>{let live=true;if(!canView)return;if(mode==='create'){reset();}else if(id){setEditing(id);setBusy(true);setForm({...initialForm});apiClient.get(`/offers/${id}/`).then(({data})=>{if(live){setForm({...initialForm,...data});setProductSelection(selectionFromOfferProducts(data.products));}}).catch(e=>{if(live)setError(errorMessage(e));}).finally(()=>{if(live)setBusy(false);});}return()=>{live=false;};},[location.pathname,canView]);
  const remove=async(o)=>{if(!canDelete||!o.canDelete)return;if(!window.confirm(`Delete ${o.name}?`))return;try{await apiClient.delete(`/offers/${o.id}/`);navigate(base);await refresh();}catch(e){setError(errorMessage(e));}};
  const save = async (event) => {
    event.preventDefault();
    if(saveLock.current)return;
    if(!optionsReady||(editing?(!canEdit||form.canEdit!==true):!canCreate)){setError('You do not have permission for this action.');return;}
    if(!allBranchesAllowed&&!form.branches.length){setError('Select at least one assigned branch.');return;}
    if(!productSelectionValid){setError('Select at least one product or select All products.');return;}
    saveLock.current=true;
    setBusy(true);
    setError('');
    try {
      const selection={...form,products:offerProductPayload(productSelection)};
      const payload=isCoupon?{...selection,offer_type:'FIXED_DISCOUNT',redemption_limit:1,repeatable:false,automatic:false,discount_percentage:0}:selection;
      if (editing) await apiClient.patch(`/offers/${editing}/`, payload);
      else await apiClient.post('/offers/', payload);
      reset();
      await refresh();
      toast.success(editing?'Promotion updated':'Promotion created');
      navigate(base);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      saveLock.current=false;
      setBusy(false);
    }
  };

  const field = (name, label, type = 'text', options = {}) => (
    <label className="offer-field" key={name}>
      <span className="offer-label">{label}</span>
      <input
        className="offer-control"
        type={type}
        required={options.required ?? false}
        min={options.min}
        max={options.max}
        step={options.step}
        readOnly={options.readOnly}
        value={form[name]??''}
        onChange={event => update(name, event.target.value)}
        placeholder={options.placeholder || ''}
      />
    </label>
  );

  if(!canView)return <div className="offers-panel">Offers &amp; Promotions view permission is required.</div>;
  if((mode==='create'&&!canCreate)||(mode==='edit'&&(!canEdit||form.canEdit===false)))return <div className="offers-panel"><p>You do not have access to modify this promotion.</p><button className="offers-button offers-button-secondary" onClick={()=>navigate(base)}>Back to offers</button></div>;
  return (
    <main className="offers-page">
      <header className="offers-header">
        <div>
          <h1>Offers &amp; Promotions</h1>
          <p>Configure server-validated promotions for your selected products.</p>
        </div>
      </header>



      {mode==='list'&&<><div className="offers-toolbar"><input aria-label="Search offers" className="offer-control" placeholder="Search offers" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter offers by status" className="offer-control" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{["draft","active","paused","archived"].map(x=><option key={x}>{x}</option>)}</select>{canCreate&&<button className="offers-button offers-button-primary" onClick={()=>navigate(base+"/create")}>Create offer</button>}</div></>}
      {mode==='detail'&&<section className="offers-panel"><h2>{form.name}</h2><p>{form.code} · {form.offer_type} · {form.status}{form.requires_coupon?' · Coupon only':''}</p><p>{form.description}</p>{form.requires_coupon&&<p>Redemptions: {form.redemption_count||0} / 1</p>}<p>{ruleSummary(form)|| (form.offer_type==='BUY_X_GET_Y'?`Buy ${form.buy_quantity}, get ${form.get_quantity} cheapest eligible units free`:form.offer_type==='PERCENTAGE_DISCOUNT'?`${form.discount_percentage}% discount`:`₹${form.discount_amount} ${isCoupon?'off eligible order total':'per unit'}`)}</p><p>{form.products.length||"All"} eligible products</p><button onClick={()=>navigate(base)}>Back</button> {canEdit&&form.canEdit&&<button className="offers-button offers-button-secondary" onClick={()=>navigate(base+"/"+id+"/edit")}>Edit</button>}</section>}
       {mode==='edit'&&busy&&!form.id?<p>Loading promotion…</p>:null}
      {(mode==='create'||(mode==='edit'&&form.id))&&<section className="offers-panel">
        <div className="offers-panel-heading">
          <div>
            <h2>{editing ? (isCoupon?'Edit coupon':'Edit offer') : (isCoupon?'Create coupon':'Create offer')}</h2>
            <p>Set up the offer details and choose which products qualify.</p>
          </div>
        </div>
        <form onSubmit={save} className="offers-form">
          <section className="offers-product-section" style={{paddingTop:0,borderTop:0}}>
            <div className="offer-field"><span className="offer-label">Promotion rule</span>
              <select className="offer-control" value={retailRule} onChange={e=>chooseRule(e.target.value)} disabled={hasRedemptions}>{ruleOptions.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
              {ruleSummary(form)&&<div className="offer-rule"><span className="offer-rule-dot"/><span>{ruleSummary(form)}</span></div>}
            </div>
          </section>
          <div className="offers-form-grid">
            {field('name', 'Offer name', 'text', { required: true, placeholder: isCoupon?'e.g. Customer reward':'e.g. Weekend BOGO' })}
            <label className="offer-field">
              <span className="offer-label">Activation</span>
              <select className="offer-control" value={activation} disabled={hasRedemptions||retailRule!=='STANDARD'} onChange={e=>changeActivation(e.target.value)}>
                <option value="automatic">Automatic eligible offer</option>
                <option value="manual">Select when eligible</option>
                <option value="coupon">Coupon / promo code only</option>
              </select>
            </label>
            <label className="offer-field">
              <span className="offer-label">Status</span>
              <select className="offer-control" value={form.status} onChange={event=>update('status',event.target.value)}>
                {['draft','active','paused','archived'].map(value=><option key={value} value={value}>{pretty(value)}</option>)}
              </select>
            </label>
            {isCoupon?<><div className="offer-field">
              <label htmlFor="coupon-code" className="offer-label">Coupon code</label>
              <div className="offer-code-row"><input id="coupon-code" className="offer-control" value={form.code} onChange={e=>update('code',e.target.value.toUpperCase())} placeholder="Generated on save" maxLength={50} readOnly={hasRedemptions}/>
              {!hasRedemptions&&form.code?<button type="button" className="offers-button offers-button-secondary" onClick={()=>update('code','')}>Auto-generate</button>:null}</div>
              <span className="offers-help">Leave blank to generate a unique code.</span>
            </div>
            {field('discount_amount','Coupon value (₹)','number',{min:0.01,step:0.01,required:true,placeholder:'0.00'})}
            <div className="offer-field"><span className="offer-label">Redemption rule</span><div className="offer-rule"><span className="offer-rule-dot"/><strong>{hasRedemptions?'Redeemed':'Single use only'}</strong></div><span className="offers-help">{retailRule==='SINGLE_ITEM_VOUCHER'?'Exactly one product in the cart (quantity 1).':'Fixed amount off the order, once per code.'}</span></div></>:<>
            {field('code','Offer code (optional)','text',{placeholder:'Generated on save',readOnly:hasRedemptions})}
            <label className="offer-field"><span className="offer-label">Offer type</span><select className="offer-control" value={form.offer_type} disabled={retailRule!=='STANDARD'} onChange={event=>update('offer_type',event.target.value)}>
              {types.map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </select></label>
            {form.offer_type==='BUY_X_GET_Y'?<><div className="offer-quantity-grid">
              {field('buy_quantity','Buy quantity','number',{min:1,step:1,required:true,readOnly:retailRule==='BUY_50_REWARD_30_50'})}
              {field('get_quantity','Free quantity','number',{min:1,step:1,required:true,readOnly:retailRule==='BUY_50_REWARD_30_50'})}
            </div></>:form.offer_type==='PERCENTAGE_DISCOUNT'?<>{retailRule==='BUY_N_PERCENT_ONE'&&field('buy_quantity','Minimum group quantity','number',{min:2,step:1,required:true})}{field('discount_percentage','Discount (%)','number',{min:retailRule==='BUY_N_PERCENT_ONE'?0.01:0,max:100,step:0.01,required:true})}</>:field('discount_amount','Discount per unit (₹)','number',{min:0,step:0.01,required:true})}
            </>}
            <label className="offer-field offers-span-full">
              <span className="offer-label">Description</span>
              <textarea className="offer-control offer-description" rows={2} value={form.description} onChange={event=>update('description',event.target.value)} placeholder="Optional details about this promotion"/>
            </label>
          </div>
          <section className="offers-product-section">
            <div className="offers-product-heading"><div><h3>Validity</h3><p>Optional dates limit when the promotion can be used.</p></div></div>
            <div className={'offers-form-grid'+(isCoupon||form.offer_type!=='BUY_X_GET_Y'?' offers-validity-grid':'')}>
              {['starts_at','ends_at'].map(k=><label className="offer-field" key={k}><span className="offer-label">{k==='starts_at'?'Starts':'Ends'}</span><input type="datetime-local" className="offer-control" value={form[k]?new Date(new Date(form[k]).getTime()-new Date(form[k]).getTimezoneOffset()*60000).toISOString().slice(0,16):''} onChange={e=>update(k,e.target.value?new Date(e.target.value).toISOString():null)}/></label>)}
              {!isCoupon&&(form.offer_type==='BUY_X_GET_Y'||retailRule==='BUY_N_PERCENT_ONE')?<label className="offer-field"><span className="offer-label">Repeat within checkout</span><span className="offer-check-control"><input type="checkbox" checked={form.repeatable} onChange={e=>update('repeatable',e.target.checked)}/> Repeatable</span></label>:null}
            </div>
          </section>
          <section className="offers-product-section">
            <div className="offers-product-heading"><div><h3>Eligible branches</h3><p>{allBranchesAllowed?'Leave none selected to apply organization-wide.':'Choose one or more of your assigned physical branches.'}</p></div><span className="offers-selection-count">{form.branches.length?form.branches.length+' selected':allBranchesAllowed?'All branches':'Select branches'}</span></div>
            {!optionsReady?<p className="offers-help">Loading permitted branches…</p>:<>
              {allBranchesAllowed&&<button type="button" className="offers-button offers-button-secondary" onClick={()=>update('branches',[])} disabled={!form.branches.length}>Use all branches</button>}
              <div className="offers-product-checklist" role="group" aria-label="Eligible branches">
                {branchOptions.map(branch=><label key={branch.id} className={'offer-product-option'+(form.branches.includes(branch.id)?' selected':'')}><input type="checkbox" checked={form.branches.includes(branch.id)} onChange={()=>setForm(p=>({...p,branches:p.branches.includes(branch.id)?p.branches.filter(x=>x!==branch.id):[...p.branches,branch.id]}))}/><span>{branch.name}{branch.status!=='active'?' (inactive)':''}</span></label>)}
                {!branchOptions.length&&<p className="offers-empty">No physical branches are assigned.</p>}
              </div>
            </>}
          </section>
          <section className="offers-product-section">
            <div className="offers-product-heading">
              <div><h3>Eligible products</h3><p>Select all products or choose individual products. Promotion rules still determine which items qualify.</p></div>
              <span className="offers-selection-count" aria-live="polite">{allProducts?(optionsReady?`All ${selectedCount} selected`:'All products'):`${selectedCount} selected`}</span>
            </div>
            <div className="offers-product-select-all">
              <label className="offer-master-option">
                <input ref={masterProductCheckbox} type="checkbox" checked={allProducts} disabled={!optionsReady||busy} onChange={()=>setProductSelection(previous=>previous.all?clearOfferProducts():allOfferProducts())}/>
                <span><strong>Select all products</strong><small>Includes new products added later, not just search results.</small></span>
              </label>
              <button type="button" className="offers-button offers-button-secondary" disabled={!optionsReady||busy||(!allProducts&&!selectedCount)} onClick={()=>setProductSelection(clearOfferProducts())}>Clear selection</button>
            </div>
            <div className="offers-product-toolbar">
              <input className="offer-control" aria-label="Search eligible products" placeholder="Search products" value={productSearch} disabled={!optionsReady||busy} onChange={e=>setProductSearch(e.target.value)}/>
            </div>
            <div className="offers-product-checklist" role="group" aria-label="Eligible products">
              {!optionsReady?<p className="offers-empty">Loading products…</p>:visibleProducts.length?visibleProducts.map(product=>{
                const checked=allProducts||selectedProductIds.has(String(product.id));
                return <label className={'offer-product-option'+(checked?' selected':'')} key={product.id}><input type="checkbox" checked={checked} disabled={busy} onChange={()=>toggleProduct(product.id)}/><span>{product.name}</span></label>;
              }):<p className="offers-empty">No matching products.</p>}
            </div>
            {!productSelectionValid&&<p className="offers-help" role="status">Select at least one product or select all products before saving.</p>}
          </section>
          <div className="offers-actions">
            <button type="button" className="offers-button offers-button-secondary" onClick={()=>navigate(base)}>Cancel</button>
            <button type="submit" className="offers-button offers-button-primary" disabled={busy||!optionsReady||!productSelectionValid||(!allBranchesAllowed&&!form.branches.length)||(mode==='edit'&&!form.canEdit)}>{busy?'Saving…':editing?'Update '+(isCoupon?'coupon':'offer'):'Save '+(isCoupon?'coupon':'offer')}</button>
          </div>
        </form>
      </section>}

      {mode==='list' && (
        <section className="offers-existing" aria-label="Existing offers">
          <h2>Existing offers</h2>
          <div className="offers-list">
            {rows.filter(o=>(!status||o.status===status)&&`${o.name} ${o.code}`.toLowerCase().includes(search.toLowerCase())).map(offer => (
              <article className="offers-list-item" key={offer.id}>
                <div>
                  <strong>{offer.name}</strong>
                  <p>{offer.code} · {pretty(offer.offer_type)} · {pretty(offer.status)}{offer.requires_coupon?(' · '+(Number(offer.redemption_count)>0?'Redeemed':'Single-use coupon')):''}</p>
                  {ruleSummary(offer)&&<p>{ruleSummary(offer)}</p>}{offer.description && <p>{offer.description}</p>}
                </div>
                <div className="offers-item-actions"><button className="offers-button offers-button-secondary" onClick={()=>navigate(base+'/'+offer.id)}>View</button>{canEdit&&offer.canEdit&&<button className="offers-button offers-button-secondary" onClick={()=>navigate(base+'/'+offer.id+'/edit')}>Edit</button>}{canDelete&&offer.canDelete&&<button className="offers-button offers-button-secondary" onClick={()=>remove(offer)}>Delete</button>}</div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
