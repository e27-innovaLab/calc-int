"use client";

import { useEffect, useRef } from "react";

/**
 * Widget de Cloudflare Turnstile (el captcha). Es casi siempre invisible: el usuario no ve un desafío
 * salvo que parezca un bot. Entrega un token de un solo uso que el formulario manda en el header
 * `x-captcha-response`; el servidor lo valida con el plugin `captcha` de Better Auth (ver src/lib/auth.ts).
 *
 * Si no está la variable NEXT_PUBLIC_TURNSTILE_SITE_KEY, el captcha queda apagado: el componente no
 * renderiza nada y `captchaHabilitado` es false (así en desarrollo o sin claves todo sigue funcionando).
 * Importante: la clave pública (acá) y la secreta (en el servidor) van juntas; si ponés una, poné la otra.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export const captchaHabilitado = Boolean(SITE_KEY);

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

// Carga el script una sola vez para toda la página.
let cargaDelScript: Promise<void> | null = null;
function cargarScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  cargaDelScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("No se pudo cargar Turnstile"));
    document.head.appendChild(s);
  });
  return cargaDelScript;
}

interface Props {
  /** Se llama con el token cuando se resuelve, o con null si expira, falla o se reinicia. */
  onToken: (token: string | null) => void;
  /** Al cambiar este número (p. ej. tras un envío fallido), el widget se reinicia para dar un token nuevo. */
  reiniciar?: number;
}

export function Turnstile({ onToken, reiniciar = 0 }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const idWidget = useRef<string | null>(null);

  useEffect(() => {
    if (!SITE_KEY) return;
    let activo = true;
    cargarScript()
      .then(() => {
        if (!activo || !contenedor.current || !window.turnstile) return;
        idWidget.current = window.turnstile.render(contenedor.current, {
          sitekey: SITE_KEY,
          callback: (token: string) => onToken(token),
          "error-callback": () => onToken(null),
          "expired-callback": () => onToken(null),
          "timeout-callback": () => onToken(null),
        });
      })
      .catch(() => onToken(null));
    return () => {
      activo = false;
      if (idWidget.current && window.turnstile) {
        try {
          window.turnstile.remove(idWidget.current);
        } catch {
          // el widget ya no existe; nada que hacer
        }
        idWidget.current = null;
      }
    };
    // Solo al montar: el callback de React (setState) es estable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (reiniciar === 0) return;
    if (idWidget.current && window.turnstile) {
      try {
        window.turnstile.reset(idWidget.current);
      } catch {
        // ignorar
      }
      onToken(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reiniciar]);

  if (!SITE_KEY) return null;
  return <div ref={contenedor} className="min-h-[65px]" />;
}
