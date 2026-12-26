'use client';

// Animación de carga premium + video de intro.
// - Carga: velo crema breve con el nombre del club; nunca bloquea el pedido
//   (se desvanece solo y no captura toques al terminar).
// - Video: contador de visitas en localStorage. Primera visita se reproduce
//   silenciado (regla del navegador) con botón para activar audio; a la
//   décima visita (10, 20, 30…) se vuelve a reproducir y se ofrece con audio
//   tras la interacción del usuario, porque ningún navegador permite audio
//   automático sin un toque previo.
// - El archivo se conecta con NEXT_PUBLIC_INTRO_VIDEO_URL (o /intro.mp4 en
//   public/). Sin video configurado, solo corre la animación de carga.
// — Lolo (Muse)

import { useEffect, useRef, useState } from 'react';

const VISITS_KEY = 'clubbasa-visits';
const INTRO_VIDEO_SRC = process.env.NEXT_PUBLIC_INTRO_VIDEO_URL || '';
const INTRO_POSTER =
  'https://res.cloudinary.com/m71breje/image/upload/w_1200,h_800,c_fill,g_auto,q_auto,f_auto/v1786171381/panquecitos_sin_logo_i59l6l.jpg';

export default function IntroExperience() {
  const [loaderVisible, setLoaderVisible] = useState(true);
  const [loaderLeaving, setLoaderLeaving] = useState(false);
  const [videoVisit, setVideoVisit] = useState<0 | 1 | 10>(0);
  const [videoOpen, setVideoOpen] = useState(false);
  const [withAudio, setWithAudio] = useState(false);
  const counted = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const leaveTimer = window.setTimeout(() => setLoaderLeaving(true), reduced ? 150 : 1250);
    const hideTimer = window.setTimeout(() => setLoaderVisible(false), reduced ? 350 : 1750);

    if (!counted.current) {
      counted.current = true;
      try {
        const visits = Number(localStorage.getItem(VISITS_KEY) || '0') + 1;
        localStorage.setItem(VISITS_KEY, String(visits));
        if (INTRO_VIDEO_SRC && (visits === 1 || visits % 10 === 0)) {
          setVideoVisit(visits === 1 ? 1 : 10);
          // Espera a que el velo de carga se retire para no competir con él.
          window.setTimeout(() => setVideoOpen(true), reduced ? 400 : 1800);
        }
      } catch {
        /* localStorage no disponible: sin contador, sin video */
      }
    }
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    if (!videoOpen || !videoRef.current) return;
    // Primera visita: autoplay silenciado. Décima: se espera el toque en
    // "Reproducir con audio" (interacción) para poder sonar.
    if (videoVisit === 1) {
      videoRef.current.muted = true;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [videoOpen, videoVisit]);

  const enableAudio = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    setWithAudio(true);
    void video.play().catch(() => undefined);
  };

  return (
    <>
      {loaderVisible && (
        <div className={`premiumLoader${loaderLeaving ? ' leaving' : ''}`} aria-hidden="true">
          <div className="premiumLoaderInner">
            <span className="premiumLoaderBadge">Acapulco · Garita</span>
            <strong>
              Club BASA <em>Acapulco</em>
            </strong>
            <span className="premiumLoaderBar">
              <span />
            </span>
            <small>Panquecitos recién horneados…</small>
          </div>
        </div>
      )}

      {videoOpen && INTRO_VIDEO_SRC && (
        <div className="introVideoBackdrop" role="dialog" aria-modal="true" aria-label="Video de bienvenida Club BASA">
          <div className="introVideoCard">
            <video
              ref={videoRef}
              src={INTRO_VIDEO_SRC}
              poster={INTRO_POSTER}
              playsInline
              controls={withAudio}
              onEnded={() => setVideoOpen(false)}
            />
            <div className="introVideoActions">
              {!withAudio && (
                <button type="button" className="btn primary" onClick={enableAudio}>
                  {videoVisit === 10 ? '▶ Reproducir con audio' : '🔊 Activar audio'}
                </button>
              )}
              <button type="button" className="btn secondary" onClick={() => setVideoOpen(false)}>
                Saltar y ver el menú
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
