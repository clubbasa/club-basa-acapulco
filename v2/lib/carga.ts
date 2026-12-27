// El video de intro sale en la primera visita y en la 10, 20, 30…
export const CADA = 10;
export const tocaVideo = (visita: number) => visita === 1 || visita % CADA === 0;

/**
 * Corre antes de pintar la página y muestra la pantalla de carga (una vez por sesión, en el inicio o el menú).
 * Si además toca el video («video»), la pantalla espera a que este la releve.
 * Las condiciones del video son las mismas que en components/intro.tsx.
 */
export const DECIDIR_CARGA = `(function(){try{var p=location.pathname,s=sessionStorage,l=localStorage;if((p!=='/'&&p!=='/menu')||s.getItem('basa-carga')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;s.setItem('basa-carga','1');var n=(Number(l.getItem('basa-intro-visitas'))||0)+1;var video=!s.getItem('basa-intro')&&!l.getItem('basa-pidio')&&!s.getItem('basa-cotizando')&&(n===1||n%${CADA}===0);document.documentElement.setAttribute('data-carga',video?'video':'sola')}catch(e){}})()`;
