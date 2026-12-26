import type {CartLine, ConfigurationGroup} from './cart';
import {deliveryFee, deliveryLabel, formatDeliveryDay, formatDeliveryTime, type DeliverySelection} from './delivery';
export const WA='527445887237';
const configLabel=(configuration:ConfigurationGroup[])=>configuration.flatMap(g=>g.selections.map(s=>s.quantity>1?`${s.name} x${s.quantity}`:s.name)).join(', ');

export type OrderMessageOptions = {
  /** Nombre de quien pide; si viene, el mensaje abre "soy <nombre>", como en la versión anterior. */
  customerName?: string;
  /** Entrega elegida en "Tu pedido" (club / punto $30 / domicilio por cotizar) y día/hora opcionales. */
  delivery?: DeliverySelection;
};

export function buildOrder(cartLines:CartLine[], options:OrderMessageOptions={}){
  const lines=cartLines.filter(l=>l.qty>0).map(l=>{
    const label=l.kind==='combo'?`${l.name} (${l.components.map(c=>{
      const name=c.qty>1?`${c.name} x${c.qty}`:c.name;
      return c.configuration?`${name}: ${configLabel(c.configuration)}`:name;
    }).join(', ')})`:l.kind==='configured'?`${l.name} (${configLabel(l.configuration)})`:l.name;
    return `• ${label} x${l.qty}${l.unitPrice?` — $${l.unitPrice*l.qty}`:''}`;
  });
  const subtotal=cartLines.filter(l=>l.qty>0).reduce((sum,l)=>sum+l.unitPrice*l.qty,0);
  const name=options.customerName?.trim();
  const greeting=name?`Hola Club BASA 👋, soy ${name} y quiero solicitar:`:'Hola Club BASA 👋\nQuiero hacer este pedido:';

  if(!options.delivery){
    return `${greeting}\n${lines.join('\n')}\n\n¿Me confirman disponibilidad y costo de envío a mi ubicación?`;
  }

  const {method,day,time}=options.delivery;
  const fee=deliveryFee(method);
  const when=[formatDeliveryDay(day),formatDeliveryTime(time)].filter(Boolean).join(' · ');
  const deliveryLine=`${deliveryLabel(method)}${when?` · ${when}`:''}`;
  const feeLine=method==='punto'
    ? 'Entrega en un punto de la ruta: $30'
    : method==='domicilio'
      ? 'Envío a domicilio: por cotizar con mi ubicación (zonas de referencia $60 cercana / $80 ampliada).'
      : undefined;
  const total=subtotal+(fee??0);
  const totalLine=method==='domicilio'?`Total: $${total} + envío por cotizar`:`Total: $${total}`;
  return [greeting,...lines,deliveryLine,feeLine,totalLine].filter(Boolean).join('\n');
}
export function waLink(text:string){return `https://wa.me/${WA}?text=${encodeURIComponent(text)}`}
// Like waLink, but targets an arbitrary phone number (e.g. a customer's) instead of the business WA number.
export function waLinkTo(phone:string,text:string){return `https://wa.me/${phone.replace(/\D/g,'')}?text=${encodeURIComponent(text)}`}
