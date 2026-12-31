// null requests the best automatic offer; "none" is an explicit per-sale opt-out.
// Coupon quotes must not be combined with a selected offer.
export function requestedOfferId(selection, couponCode) {
 return couponCode || selection === 'auto' ? null : selection;
}
export function selectionForCoupon(selection) {
 return selection === 'none' ? 'none' : 'auto';
}
export function canRestoreAutomatic(selection, couponCode, quote) {
 return !couponCode && selection !== 'auto' && !!quote?.eligibleOffers?.some(offer => offer.automatic);
}
