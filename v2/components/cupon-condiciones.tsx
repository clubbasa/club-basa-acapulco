import { MAX_INVITADOS_AL_MES, MAX_SIX_PROMOCION, VENCE_TEXTO } from '@/lib/cupones-config';
import { META_SELLOS } from '@/lib/sellos-config';

export function CuponCondiciones() {
  return <p className="text-sm text-ink/70">Solo clientes nuevos, en su primera compra. Un cupón por WhatsApp. Por cada six, el invitado recibe 1 panquecito extra y quien invita gana 1 sello, máximo {MAX_SIX_PROMOCION} de cada uno. Los sellos se dan cuando se confirma el pago. Máximo {MAX_INVITADOS_AL_MES} amigos por código al mes. Puedes registrar el cupón hasta el {VENCE_TEXTO}; después de registrarlo tienes 30 días para usarlo. Con {META_SELLOS} sellos ganas un six gratis al comprar otro six. Sujeto a disponibilidad.</p>;
}
