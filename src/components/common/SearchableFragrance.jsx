import React,{useEffect,useId,useRef,useState} from 'react';

export function SearchableFragrance({label,value,options,onChange,disabled=false}){
 const [open,setOpen]=useState(false),[search,setSearch]=useState('');
 const host=useRef(null),trigger=useRef(null),input=useRef(null),id=useId();
 const selected=options.find(item=>String(item.id)===String(value));
 const filtered=options.filter(item=>`${item.name} ${item.code||''} ${item.oilName||''}`.toLowerCase().includes(search.trim().toLowerCase()));
 useEffect(()=>{
  if(!open)return;
  input.current?.focus();
  const outside=e=>{if(!host.current?.contains(e.target))setOpen(false);};
  document.addEventListener('pointerdown',outside);
  return()=>document.removeEventListener('pointerdown',outside);
 },[open]);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 const close=()=>{setOpen(false);trigger.current?.focus();};
 return <div ref={host} className="erp-field relative min-w-0" onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();close();}}}>
  <span id={id}>{label}</span>
  <button type="button" ref={trigger} style={{marginTop:0}} className="erp-input flex items-center justify-between gap-2 w-full text-left" aria-labelledby={id} aria-expanded={open} aria-controls={open?`${id}-options`:undefined} disabled={disabled} onClick={()=>{setSearch('');setOpen(v=>!v);}}>
   <span className="truncate">{selected?.name||'Search and select fragrance'}</span><span aria-hidden="true">▾</span>
  </button>
  {open&&<div id={`${id}-options`} className="absolute top-full left-0 right-0 z-40 mt-1 p-2 rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl">
   <input ref={input} className="erp-input w-full" aria-label="Search fragrance" placeholder="Name, code or oil" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(filtered.length===1){onChange(filtered[0].id);close();}}}}/>
   <div className="max-h-64 overflow-y-auto mt-2" role="group" aria-label="Fragrance options">
    {filtered.length?filtered.map(item=><button key={item.id} type="button" aria-pressed={String(item.id)===String(value)} style={{marginTop:0,whiteSpace:"normal"}} className={`w-full text-left px-3 py-2 rounded-lg block hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600 ${String(item.id)===String(value)?'bg-violet-100 font-semibold':''}`} onClick={()=>{onChange(item.id);close();}}>{item.name}{item.code&&<span className="block text-xs text-slate-500">{item.code}</span>}</button>):<p className="p-3 text-sm text-slate-500">No matching fragrances.</p>}
   </div>
  </div>}
 </div>;
}
