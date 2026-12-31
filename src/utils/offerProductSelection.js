// An empty server-side products array means all current and future products.
// Keep it distinct from an explicit selection that happens to be empty.
export const allOfferProducts=()=>({all:true,ids:[]});
export const clearOfferProducts=()=>({all:false,ids:[]});

export function selectionFromOfferProducts(ids){
  const unique=[...new Set((ids||[]).map(String))];
  return unique.length?{all:false,ids:unique}:allOfferProducts();
}

export function toggleOfferProduct(selection,catalogue,id){
  const key=String(id);
  // Use the entire catalogue, never the filtered/search-visible subset.
  if(selection.all){
    return {all:false,ids:[...new Set(catalogue.map(product=>String(product.id)))].filter(value=>value!==key)};
  }
  return {all:false,ids:selection.ids.includes(key)?selection.ids.filter(value=>value!==key):[...selection.ids,key]};
}

export const validOfferProductSelection=selection=>selection.all||selection.ids.length>0;

export function offerProductPayload(selection){
  if(!validOfferProductSelection(selection))throw Error('Select at least one product or select all products.');
  return selection.all?[]:selection.ids;
}
