/**
 * Enlaces que pasan a semibold en hover sin mover a los vecinos: un ::after invisible repite el texto
 * (lo lee de `data-text`) en semibold y reserva ese ancho. Al ser `visibility: hidden`, los lectores
 * de pantalla no lo leen. Requiere `data-text` con el mismo texto del enlace.
 * La alineación (items-*) la pone cada uso.
 */
export const RESERVA_SEMIBOLD =
  "inline-flex flex-col after:invisible after:h-0 after:overflow-hidden after:select-none " +
  "after:font-semibold after:content-[attr(data-text)]";
