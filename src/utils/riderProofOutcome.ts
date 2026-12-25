export type DeliveryProofFailure='invalid'|'locked'|'offline'|'unconfirmed';
export type DeliveryProofOutcome={kind:'confirmed'}|{kind:DeliveryProofFailure};
export function proofFailureFromCode(code:unknown):DeliveryProofFailure{
 if(code==='INVALID_DELIVERY_CONFIRMATION')return 'invalid';
 if(code==='DELIVERY_PIN_LOCKED')return 'locked';
 return 'unconfirmed';
}
export function proofFailureMessage(kind:DeliveryProofFailure,mode:'keypad'|'qr'):string{
 if(kind==='invalid')return mode==='keypad'?'Incorrect PIN. Ask the customer to check their four-digit code.':'This order QR was not accepted. Check the customer’s code.';
 if(kind==='locked')return 'Too many confirmation attempts. Follow LocalEats support instructions before retrying.';
 if(kind==='offline')return 'You are offline. Reconnect and refresh the delivery before retrying.';
 return 'Delivery could not be verified. Close this screen and refresh the delivery before retrying.';
}
