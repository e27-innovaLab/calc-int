/**
 * Reglas del «nombre de usuario». Es SOLO visual: se muestra arriba a la derecha y en Ajustes, y
 * NO se usa para iniciar sesión (eso sigue siendo con el email). Por eso se limita el largo —para que
 * entre y se lea en la cabecera— y se prohíben los espacios y los símbolos raros.
 *
 * Se guarda en el campo `name` del usuario de Better Auth (ya existe en la DB), así que esto no necesita
 * ningún cambio de esquema. Sin dependencias de React: se usa tanto en el alta como en Ajustes.
 */

export const NOMBRE_USUARIO_MIN = 3;
export const NOMBRE_USUARIO_MAX = 20;

// Letras (incluye tildes y ñ), números y . _ - . Nada de espacios, símbolos ni emojis.
const FORMATO = /^[\p{L}\p{N}._-]+$/u;

/** Devuelve un mensaje de error en español, o `undefined` si el nombre de usuario es válido. */
export function validarNombreUsuario(valor: string): string | undefined {
  const limpio = valor.trim();
  if (!limpio) return "Elegí un nombre de usuario.";
  if (/\s/.test(limpio)) return "No puede tener espacios.";
  if (limpio.length < NOMBRE_USUARIO_MIN) return `Usá al menos ${NOMBRE_USUARIO_MIN} caracteres.`;
  if (limpio.length > NOMBRE_USUARIO_MAX) return `Máximo ${NOMBRE_USUARIO_MAX} caracteres.`;
  if (!FORMATO.test(limpio)) return "Solo letras, números y . _ - (sin espacios ni símbolos).";
  return undefined;
}
