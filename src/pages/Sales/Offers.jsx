import {useNavigate,useLocation} from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import { apiClient, errorMessage } from '../../api/client';
import './Offers.css';
import {useAuth} from '../../context/AuthContext';

const initialForm = {
  name: '', code: '', description: '', offer_type: 'BUY_X_GET_Y',
  status: 'draft', automatic:true, repeatable:true, starts_at:null, ends_at:null, buy_quantity: 1, get_quantity: 1,
  discount_percentage: 0, discount_amount: 0, products: [], branches: [],
};
const types = [
  ['BUY_X_GET_Y', 'Buy X Get Y'],
  ['PERCENTAGE_DISCOUNT', 'Percentage discount'],
  ['FIXED_DISCOUNT', 'Fixed amount discount'],
];
const pretty = (value) => value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function Offers() {
  const {hasPermission}=useAuth();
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
  const [products, setProducts] = useState([]);

  const update = (field, value) => setForm(previous => ({ ...previous, [field]: value }));
  const reset = () => { setEditing(null); setForm({ ...initialForm }); setError(''); };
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
  useEffect(() => {
    refresh();
    apiClient.get('/products/')
      .then(({ data }) => setProducts(Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []))
      .catch(() => {});
  }, []);

  useEffect(()=>{let live=true;if(mode==='create'){reset();}else if(id){setEditing(id);setBusy(true);apiClient.get(`/offers/${id}/`).then(({data})=>{if(live)setForm({...initialForm,...data});}).catch(e=>{if(live)setError(errorMessage(e));}).finally(()=>{if(live)setBusy(false);});}return()=>{live=false;};},[location.pathname]);
  const remove=async(o)=>{if(!window.confirm(`Delete ${o.name}?`))return;try{await apiClient.delete(`/offers/${o.id}/`);navigate(base);await refresh();}catch(e){setError(errorMessage(e));}};
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) await apiClient.patch(`/offers/${editing}/`, form);
      else await apiClient.post('/offers/', form);
      reset();
      await refresh();
      navigate(base);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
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
        step={options.step}
        value={form[name]}
        onChange={event => update(name, type === 'number' ? Number(event.target.value) : event.target.value)}
        placeholder={options.placeholder || ''}
      />
    </label>
  );

  if(!hasPermission("*"))return <p>Administrator access required.</p>;
  return (
    <main className="offers-page">
      <header className="offers-header">
        <div>
          <h1>Offers &amp; Promotions</h1>
          <p>Configure server-validated promotions for your selected products.</p>
        </div>
      </header>

      {error && <div className="offers-alert" role="alert">{error}</div>}

      {mode==='list'&&<><div className="offers-actions"><input className="offer-control" placeholder="Search offers" value={search} onChange={e=>setSearch(e.target.value)}/><select className="offer-control" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{["draft","active","paused","archived"].map(x=><option key={x}>{x}</option>)}</select><button className="offers-button offers-button-primary" onClick={()=>navigate(base+"/create")}>Create offer</button></div></>}
      {mode==='detail'&&<section className="offers-panel"><h2>{form.name}</h2><p>{form.code} · {form.offer_type} · {form.status}</p><p>{form.description}</p><p>{form.offer_type==='BUY_X_GET_Y'?`Buy ${form.buy_quantity}, get ${form.get_quantity} cheapest eligible units free`:form.offer_type==='PERCENTAGE_DISCOUNT'?`${form.discount_percentage}% discount`:`₹${form.discount_amount} per unit`}</p><p>{form.products.length||"All"} eligible products</p><button onClick={()=>navigate(base)}>Back</button> <button onClick={()=>navigate(base+"/"+id+"/edit")}>Edit</button></section>}
      {(mode==='create'||mode==='edit')&&<section className="offers-panel">
        <div className="offers-panel-heading">
          <div>
            <h2>{editing ? 'Edit offer' : 'Create offer'}</h2>
            <p>Set up the offer details and choose which products qualify.</p>
          </div>
        </div>
        <form onSubmit={save}>
          <div className="offers-form-grid">
            {field('name', 'Offer name', 'text', { required: true, placeholder: 'e.g. Weekend BOGO' })}
            {field('code', 'Offer code', 'text', { required: true, placeholder: 'e.g. WEEKEND-BOGO' })}
            <label className="offer-field">
              <span className="offer-label">Offer type</span>
              <select className="offer-control" value={form.offer_type} onChange={event => update('offer_type', event.target.value)}>
                {types.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="offer-field offers-span-full">
              <span className="offer-label">Description</span>
              <textarea className="offer-control offer-description" rows={2} value={form.description} onChange={event => update('description', event.target.value)} placeholder="Optional details about this promotion" />
            </label>
            <label className="offer-field">
              <span className="offer-label">Status</span>
              <select className="offer-control" value={form.status} onChange={event => update('status', event.target.value)}>
                {['draft', 'active', 'paused', 'archived'].map(value => <option key={value} value={value}>{pretty(value)}</option>)}
              </select>
            </label>
            {form.offer_type === 'BUY_X_GET_Y' ? (
              <>
                {field('buy_quantity', 'Buy quantity', 'number', { min: 1, step: 1, required: true })}
                {field('get_quantity', 'Free quantity', 'number', { min: 1, step: 1, required: true })}
              </>
            ) : form.offer_type === 'PERCENTAGE_DISCOUNT' ? (
              field('discount_percentage', 'Discount (%)', 'number', { min: 0, step: 0.01, required: true })
            ) : (
              field('discount_amount', 'Discount amount', 'number', { min: 0, step: 0.01, required: true })
            )}
          </div>

          <div className="offers-form-grid">{['starts_at','ends_at'].map(k=><label key={k}>{k==='starts_at'?'Starts':'Ends'}<input type="datetime-local" className="offer-control" value={form[k]?new Date(new Date(form[k]).getTime()-new Date(form[k]).getTimezoneOffset()*60000).toISOString().slice(0,16):''} onChange={e=>update(k,e.target.value?new Date(e.target.value).toISOString():null)}/></label>)}<label><input type="checkbox" checked={form.automatic} onChange={e=>update('automatic',e.target.checked)}/> Automatic offer</label><label><input type="checkbox" checked={form.repeatable} onChange={e=>update('repeatable',e.target.checked)}/> Repeatable</label></div>
          <div className="offers-product-section">
            <div className="offers-product-heading">
              <div>
                <h3>Eligible products</h3>
                <p>Choose the products to which this promotion applies.</p>
              </div>
              <span className="offers-selection-count">{form.products.length} selected</span>
            </div>
            <select
              className="offer-control offers-product-select"
              multiple
              aria-label="Eligible products"
              value={form.products}
              onChange={event => update('products', Array.from(event.target.selectedOptions, option => option.value))}
            >
              {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
            <p className="offers-help">Hold Ctrl (Windows) or Command (Mac) to select multiple products.</p>
          </div>

          <div className="offers-actions">
            {<button type="button" className="offers-button offers-button-secondary" onClick={()=>navigate(base)}>Cancel</button>}
            <button type="submit" className="offers-button offers-button-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Update offer' : 'Save offer'}</button>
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
                  <p>{offer.code} · {pretty(offer.offer_type)} · {pretty(offer.status)}</p>
                  {offer.description && <p>{offer.description}</p>}
                </div>
                <div className="offers-actions"><button className="offers-button offers-button-secondary" onClick={()=>navigate(base+'/'+offer.id)}>View</button><button className="offers-button offers-button-secondary" onClick={()=>navigate(base+'/'+offer.id+'/edit')}>Edit</button><button className="offers-button offers-button-secondary" onClick={()=>remove(offer)}>Delete</button></div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
