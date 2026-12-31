import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestedOfferId,selectionForCoupon,canRestoreAutomatic} from '../src/utils/offerSelection.js';

test('auto, opt-out, and explicit offer are distinct request values',()=>{
 assert.equal(requestedOfferId('auto',''),null);
 assert.equal(requestedOfferId('none',''),'none');
 assert.equal(requestedOfferId('offer-1',''),'offer-1');
 assert.equal(JSON.parse(JSON.stringify({offerId:requestedOfferId('none','')})).offerId,'none');
});
test('coupon replaces selected offer for the request but does not forget opt-out',()=>{
 const selection=selectionForCoupon('none');
 assert.equal(selection,'none');
 assert.equal(requestedOfferId(selection,'VOUCHER'),null);
 assert.equal(requestedOfferId(selection,''),'none');
 assert.equal(selectionForCoupon('offer-1'),'auto');
});
test('restore automatic option only appears for eligible automatic offers and no active coupon',()=>{
 const eligible={eligibleOffers:[{id:'a',automatic:true},{id:'b',automatic:false}]};
 assert.equal(canRestoreAutomatic('none','',eligible),true);
 assert.equal(canRestoreAutomatic('offer-1','',eligible),true);
 assert.equal(canRestoreAutomatic('auto','',eligible),false);
 assert.equal(canRestoreAutomatic('none','VOUCHER',eligible),false);
 assert.equal(canRestoreAutomatic('none','',{eligibleOffers:[{automatic:false}]}),false);
 assert.equal(canRestoreAutomatic('none','',null),false);
});
