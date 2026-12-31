export function contactPayload(customerId,customers,name,mobile){
 const selected=customers.find(customer=>String(customer.id)===String(customerId));
 return {customerId,customerName:selected?String(selected.name||'').trim():String(name||'').trim(),customerMobile:selected?String(selected.mobile||'').trim():String(mobile||'').trim()};
}
export function contactError(payload){
 if(payload.customerName.length>160)return 'Customer name must be at most 160 characters.';
 if(payload.customerMobile.length>40)return 'Customer phone must be at most 40 characters.';
 const number=payload.customerMobile;
 if(payload.customerId==='cust-walkin'&&number&&number!=='0000000000'&&(!/^\+?[0-9 ().-]+$/.test(number)||number.replace(/[^0-9]/g,'').length<7||number.replace(/[^0-9]/g,'').length>15))return 'Enter a valid customer phone number.';
 return '';
}
