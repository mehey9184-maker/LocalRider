import type {DeliveryStatus} from '../types';
export function deliveryProgressStep(status:DeliveryStatus):0|1|2|3|null{
 switch(status){
  case 'finding_rider':return 0;
  case 'rider_assigned':return 1;
  case 'picked_up':case 'delivering':return 2;
  case 'delivered':return 3;
  default:return null;
 }
}
