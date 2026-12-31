import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactPayload,contactError} from '../src/utils/invoiceContact.js';

test('walk-in name and phone are included in checkout request',()=>{
 const payload=contactPayload('cust-walkin',[],'  Receipt Guest  ',' +91 98765 43210 ');
 assert.deepEqual(payload,{customerId:'cust-walkin',customerName:'Receipt Guest',customerMobile:'+91 98765 43210'});
 assert.equal(contactError(payload),'');
});
test('registered selection uses the saved contact, not previous guest values',()=>{
 const payload=contactPayload('customer1',[{id:'customer1',name:'Saved customer',mobile:'9876543210'}],'wrong','invalid');
 assert.deepEqual(payload,{customerId:'customer1',customerName:'Saved customer',customerMobile:'9876543210'});
});
test('empty guest contact is allowed and malformed phone is rejected',()=>{
 assert.equal(contactError(contactPayload('cust-walkin',[],'','')),'');
 for(const number of ['invalid','123','1'.repeat(41)])assert.notEqual(contactError(contactPayload('cust-walkin',[],'',number)),'');
});
