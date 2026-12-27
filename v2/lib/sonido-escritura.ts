// Sonido de pluma sobre papel, generado en el momento (sin archivos), al ritmo de los trazos de «Acapulco».
// Solo suena si el navegador lo permite sin toque; si no, no hace nada y no atrasa la página.
export const SONIDO_ESCRITURA = `(function(){try{
if(!document.documentElement.getAttribute('data-carga'))return;
var C=window.AudioContext||window.webkitAudioContext;if(!C)return;var c=new C();
if(c.state!=='running'){c.close();return}
var trazos=[[0.3,0.091],[0.391,0.093],[0.484,0.035],[0.519,0.087],[0.606,0.089],[0.696,0.047],[0.743,0.061],[0.804,0.094],[0.897,0.067],[0.964,0.053],[1.017,0.125],[1.142,0.045],[1.187,0.09],[1.277,0.123]];
var n=Math.floor(c.sampleRate*.5),ruido=c.createBuffer(1,n,c.sampleRate),d=ruido.getChannelData(0),g=0;
for(var i=0;i<n;i++){if(i%220===0)g=.35+Math.random()*.65;d[i]=(Math.random()*2-1)*g}
var ya=c.currentTime-performance.now()/1000;
trazos.forEach(function(x){var t=ya+x[0],dur=x[1];if(t<c.currentTime)return;
var s=c.createBufferSource(),f=c.createBiquadFilter(),v=c.createGain();s.buffer=ruido;s.loop=true;
f.type='bandpass';f.Q.value=1.1;f.frequency.setValueAtTime(2600,t);f.frequency.linearRampToValueAtTime(4800,t+dur*.6);f.frequency.linearRampToValueAtTime(3200,t+dur);
v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(.34,t+Math.min(.02,dur/3));v.gain.linearRampToValueAtTime(.16,t+dur*.8);v.gain.linearRampToValueAtTime(.0001,t+dur);
s.connect(f).connect(v).connect(c.destination);s.start(t,Math.random()*.3);s.stop(t+dur)});
setTimeout(function(){c.close()},2500);
}catch(e){}})()`;
