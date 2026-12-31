import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allOfferProducts,clearOfferProducts,selectionFromOfferProducts,toggleOfferProduct,validOfferProductSelection,offerProductPayload} from '../src/utils/offerProductSelection.js';

const catalogue=[{id:'amber-100'},{id:'amber-30'},{id:'aqua-50'},{id:'musk-100'}];

test('all-products mode sends the server wildcard and includes newly created products',()=>{
 const selection=allOfferProducts();
 assert.equal(selection.all,true);
 assert.deepEqual(offerProductPayload(selection),[]);
 assert.deepEqual(selectionFromOfferProducts([]),selection);
});

test('deselecting one item while all are selected preserves other products across search results',()=>{
 const result=toggleOfferProduct(allOfferProducts(),catalogue,'amber-30');
 assert.equal(result.all,false);
 assert.deepEqual(offerProductPayload(result),['amber-100','aqua-50','musk-100']);
 assert.deepEqual(offerProductPayload(toggleOfferProduct(result,catalogue,'amber-30')),['amber-100','aqua-50','musk-100','amber-30']);
});

test('clear selection never submits empty array as an all-products offer',()=>{
 const result=clearOfferProducts();
 assert.equal(validOfferProductSelection(result),false);
 assert.throws(()=>offerProductPayload(result),/Select at least one product/);
 const specific=toggleOfferProduct(result,catalogue,'aqua-50');
 assert.deepEqual(offerProductPayload(specific),['aqua-50']);
 assert.equal(validOfferProductSelection(toggleOfferProduct(specific,catalogue,'aqua-50')),false);
});

test('editing an existing restricted offer normalizes IDs and preserves all explicit choices',()=>{
 const result=selectionFromOfferProducts([4,'4','old']);
 assert.deepEqual(offerProductPayload(result),['4','old']);
 assert.deepEqual(offerProductPayload(toggleOfferProduct(result,catalogue,'amber-100')),['4','old','amber-100']);
 assert.deepEqual(offerProductPayload(allOfferProducts()),[]);
});
