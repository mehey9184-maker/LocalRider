import type {OrderChatProvider,OrderChatMessage} from '../../src/services/orderChatProvider';
import {status} from './fixture-server';
const messages:OrderChatMessage[]=[];
const displayNames={rider:"Lebo",customer:"Sam",merchant:"Thandi · Example kitchen"} as const;
function authorize(orderId:string){
 if(orderId!=='demo-order-01'||!['rider_assigned','picked_up','delivering'].includes(status()))throw new Error('Demo conversation is not available for this order.');
}
export const orderChatProvider:OrderChatProvider={
 mode:'rehearsal',
 async read(orderId){authorize(orderId);return [...messages];},
 async send(orderId,text,role){
  authorize(orderId);
  const message=text.trim();
  if(!message||message.length>500||!['rider','customer','merchant'].includes(role))throw new Error('Enter a message of 1–500 characters.');
  messages.push({id:crypto.randomUUID(),role,displayName:displayNames[role],text:message,createdAt:new Date().toISOString()});
  return [...messages];
 },
};
