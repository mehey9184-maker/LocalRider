export type ChatRole='rider'|'customer'|'merchant';
export type OrderChatMessage={id:string;role:ChatRole;displayName:string;text:string;createdAt:string};
export interface OrderChatProvider {
 mode:'unavailable'|'rehearsal';
 read(orderId:string):Promise<OrderChatMessage[]>;
 send(orderId:string,text:string,role:ChatRole):Promise<OrderChatMessage[]>;
}
// Deliberately unavailable until a participant-authorized API and SQL contract is deployed.
// The in-memory fixture is aliased only by the isolated rehearsal build.
export const orderChatProvider:OrderChatProvider={
 mode:'unavailable',
 async read(){throw new Error('Order chat is temporarily unavailable.');},
 async send(){throw new Error('Order chat is temporarily unavailable.');},
};
