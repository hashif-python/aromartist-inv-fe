export function manualDiscount(value,mode,subtotal,allowed=true){
 const input=String(value??'').trim();
 if(!input)return {amount:0,error:''};
 if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input))return {amount:0,error:'Enter a non-negative discount with up to two decimal places.'};
 const n=Number(input);
 if(!Number.isFinite(n)||n>9999999999999)return {amount:0,error:'Enter a valid discount amount.'};
 if(!n)return {amount:0,error:''};
 if(!allowed)return {amount:0,error:'You do not have permission to apply manual discounts. Remove the discount or ask an administrator.'};
 if(mode==='percent'&&n>100)return {amount:0,error:'Discount percentage cannot exceed 100%.'};
 const known=subtotal!==undefined&&Number.isFinite(subtotal)&&subtotal>=0;
 if(mode==='percent'&&!known)return {amount:0,error:'Wait for the product prices before applying a percentage discount.'};
 const amount=mode==='percent'?Math.round(Math.round(subtotal*100)*Math.round(n*100)/10000)/100:Math.round(n*100)/100;
 if(known&&amount>Math.round(subtotal*100)/100)return {amount:0,error:'Discount cannot exceed the cart subtotal.'};
 return {amount,error:''};
}
