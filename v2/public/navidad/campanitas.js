// Campanitas de la página de Navidad: «Noche de paz» (Gruber, 1818, dominio público),
// tocada con sonidos generados aquí mismo. No usa grabaciones.
(() => {
  const PULSO = .42, DO = 523.25;
  const NOTA = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, C: 12, D: 14, E: 16, F: 17 };
  // nota y duración en corcheas; cada compás suma 6
  const FRASE = 'g1.5 a.5 g1 e3', SUBE = 'a2 a1 C1.5 b.5 a1';
  const MELODIA = [FRASE, FRASE, 'D2 D1 b3', 'C2 C1 g3', SUBE, FRASE, SUBE, FRASE, 'D2 D1 F1.5 D.5 b1', 'C3 E3', 'C1 g1 e1 g1.5 f.5 d1', 'c6'];
  const ACORDES = ['cc', 'cc', 'gg', 'cc', 'ff', 'cc', 'ff', 'cc', 'gg', 'cc', 'cg', 'cc'];
  const TRIADA = { c: [-12, -5, 4], f: [-7, 0, 9], g: [-5, 2, 11] };
  const notas = [];
  MELODIA.forEach((compas, i) => {
    let t = i * 6;
    for (const n of compas.split(' ')) { notas.push([t, NOTA[n[0]], .5]); t += +n.slice(1); }
    [...ACORDES[i]].forEach((a, k) => TRIADA[a].forEach((s, j) => notas.push([i * 6 + k * 3 + j, s - (j === 2 ? 12 : 0), .13])));
  });
  notas.sort((a, b) => a[0] - b[0]);
  const VUELTA = 12 * 6 + 6;

  const campana = (ctx, salida, t, semitono, fuerza) => {
    const f = DO * 2 ** (semitono / 12);
    for (const [arm, nivel, dura] of [[1, 1, 2.2], [3, .16, .8], [5.4, .05, .3]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * arm;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(fuerza * nivel, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + dura);
      o.connect(g).connect(salida); o.start(t); o.stop(t + dura + .05);
    }
  };
  const mezcla = (ctx, volumen) => {
    const entrada = ctx.createGain(), fin = ctx.createGain(), eco = ctx.createDelay(1), vuelve = ctx.createGain();
    fin.gain.value = volumen; eco.delayTime.value = .31; vuelve.gain.value = .22;
    entrada.connect(fin); entrada.connect(eco); eco.connect(vuelve).connect(eco); vuelve.connect(fin); fin.connect(ctx.destination);
    return [entrada, fin.gain];
  };
    const boton = document.getElementById('sonido');
  if (!boton || !window.AudioContext) return;
  const VOLUMEN = .22, CLAVE = 'basa-navidad-sonido';
  const guardar = (v) => { try { localStorage.setItem(CLAVE, v); } catch {} };
  const apagadoAntes = () => { try { return localStorage.getItem(CLAVE) === 'no'; } catch { return false; } };
  let ctx, entrada, volumen, encendido = false, i = 0, inicio = 0, pausa;

  const programar = () => {
    if (!encendido || ctx.state !== 'running') return;
    for (;;) {
      const [p, s, f] = notas[i % notas.length], t = inicio + (Math.floor(i / notas.length) * VUELTA + p) * PULSO;
      if (t > ctx.currentTime + 1.5) break;
      campana(ctx, entrada, Math.max(t, ctx.currentTime), s, f); i++;
    }
  };
  const pintar = () => { boton.dataset.on = encendido; boton.lastElementChild.textContent = encendido ? 'Quitar sonido' : 'Activar sonido'; };
  const prender = () => {
    if (!ctx) { ctx = new AudioContext(); [entrada, volumen] = mezcla(ctx, 0); inicio = ctx.currentTime + .15; setInterval(programar, 400); }
    clearTimeout(pausa); encendido = true; pintar();
    ctx.resume().then(() => { volumen.cancelScheduledValues(0); volumen.setTargetAtTime(VOLUMEN, ctx.currentTime, .15); programar(); });
  };
  const apagar = () => {
    encendido = false; pintar();
    volumen.cancelScheduledValues(0); volumen.setTargetAtTime(0, ctx.currentTime, .06);
    pausa = setTimeout(() => ctx.suspend(), 400);
  };
  boton.addEventListener('click', () => { if (encendido) { apagar(); guardar('no'); } else { prender(); guardar('si'); } });
  // El navegador no permite sonido sin un toque. El primero en la página lo prende,
  // salvo que sea en un enlace o botón, o que la persona ya lo haya quitado antes.
  // pointerup además de click: en iPhone un toque en texto no siempre genera click.
  for (const tipo of ['pointerup', 'click']) document.addEventListener(tipo, (e) => {
    if (e.target.closest('a,button')) return;
    if (encendido) { if (ctx.state !== 'running') ctx.resume(); } else if (!ctx && !apagadoAntes()) prender();
  });
  const alSalir = () => { if (ctx) document.hidden ? ctx.suspend() : encendido && ctx.resume().then(programar); };
  document.addEventListener('visibilitychange', alSalir);
  addEventListener('pagehide', () => ctx && ctx.suspend());
  addEventListener('pageshow', alSalir);
  pintar(); boton.hidden = false;
})();
