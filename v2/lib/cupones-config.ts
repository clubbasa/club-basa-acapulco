// Premios y reglas de los cupones. Se cambian solo aquí.
export const MAX_SIX_PROMOCION = 2;
export const PREMIO_EXPRESS = '1 panquecito extra por cada six de tu primera compra, máximo 2';
export const MAX_INVITADOS_AL_MES = 5;
export const DIAS_PARA_USAR = 30;
/** «2027-01-09» → «9 de enero de 2027». */
export const fechaTexto = (f: string) => (f ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${f}T12:00:00Z`)) : '');
export const VENCE = '2027-02-26'; // último día, hora de Acapulco
export const VENCE_TEXTO = '26 de febrero de 2027';
