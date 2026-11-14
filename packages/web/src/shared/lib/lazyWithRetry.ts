import { lazy, type ComponentType } from "react";

const KEY = "veoveo-chunk-reload";

/** Detecta fallo de import dinámico (chunk viejo tras un deploy). */
export const isChunkError = (e: unknown) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically|Unable to preload CSS/i.test(
    (e as Error)?.message ?? String(e)
  );

/** Recarga una sola vez (evita bucle) para traer el index.html y chunks nuevos. */
export function reloadOnceForChunkError(): boolean {
  try {
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, "1");
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      const mod = await factory();
      try {
        sessionStorage.removeItem(KEY);
      } catch {
        /* sin storage */
      }
      return mod;
    } catch (e) {
      if (isChunkError(e) && reloadOnceForChunkError()) {
        return new Promise<{ default: T }>(() => {}); // espera el reload
      }
      throw e;
    }
  });
}
