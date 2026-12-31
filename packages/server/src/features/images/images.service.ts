import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";

const CACHE_DIR = path.join(process.cwd(), ".cache", "images");

// Asegurar que el directorio de caché existe
async function ensureCacheDir() {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
  } catch (error) {
    console.error("Error al crear el directorio de caché:", error);
  }
}

export interface OptimizeOptions {
  url: string;
  width?: number;
  height?: number;
  quality?: number;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_CACHE_BYTES = 500 * 1024 * 1024;
// shortcut: the folder is scanned once per 100 new images, so it can pass the limit by that many files
const PRUNE_EVERY = 100;
let writes = 0;

/** Deletes the oldest files until the folder fits in maxBytes. */
export async function pruneCache(dir = CACHE_DIR, maxBytes = MAX_CACHE_BYTES) {
  const files = await Promise.all(
    (await fs.readdir(dir)).map(async (name) => {
      const file = path.join(dir, name);
      const s = await fs.stat(file).catch(() => null);
      return { file, size: s?.size ?? 0, mtime: s?.mtimeMs ?? 0 };
    }),
  );
  let total = files.reduce((t, f) => t + f.size, 0);
  for (const f of files.sort((a, b) => a.mtime - b.mtime)) {
    if (total <= maxBytes) break;
    await fs.rm(f.file, { force: true });
    total -= f.size;
  }
}

export class ImagesService {
  /**
   * SSRF guard: https only, no localhost / private IP literals.
   * shortcut: hostnames resolving to private IPs (DNS rebinding) are not checked, add dns.lookup check or host allowlist if exposed publicly.
   */
  static isAllowedUrl(raw: string): boolean {
    let u: URL;
    try {
      u = new URL(raw);
    } catch {
      return false;
    }
    if (u.protocol !== "https:") return false;
    // IMAGE_HOSTS="m.media-amazon.com,..." turns this into an allowlist (recommended in production)
    const allow = (process.env.IMAGE_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
    if (allow.length && !allow.some((h) => u.hostname.toLowerCase() === h || u.hostname.toLowerCase().endsWith(`.${h}`))) return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local")) return false;
    if (h.startsWith("[") || h.includes(":")) return false; // IPv6 literals
    const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (m) {
      const [a, b] = [Number(m[1]), Number(m[2])];
      if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return false;
    }
    return true;
  }

  /**
   * Genera un nombre de archivo único para la caché basado en los parámetros.
   */
  private static getCacheKey(options: OptimizeOptions): string {
    const data = JSON.stringify({
      url: options.url,
      width: options.width,
      height: options.height,
      quality: options.quality || 80,
    });
    const hash = crypto.createHash("sha256").update(data).digest("hex");
    return `${hash}.webp`;
  }

  /**
   * Obtiene la imagen optimizada (de la caché o descargando y procesando la original).
   */
  static getOptimizedImage(options: OptimizeOptions): Promise<string> {
    // the same image requested by many clients at once is downloaded and encoded once
    const key = this.getCacheKey(options);
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const p = this.render(options).finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  private static inflight = new Map<string, Promise<string>>();

  private static async render(options: OptimizeOptions): Promise<string> {
    await ensureCacheDir();

    const cacheFilename = this.getCacheKey(options);
    const cacheFilePath = path.join(CACHE_DIR, cacheFilename);

    // 1. Verificar si ya existe en la caché
    try {
      await fs.access(cacheFilePath);
      return cacheFilePath;
    } catch {
      // Si fs.access falla, el archivo no existe, procedemos a procesarlo.
    }

    // 2. Descargar la imagen original
    let imageBuffer: Buffer;
    try {
      const response = await fetch(options.url, {
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      });
      if (!response.ok) {
        throw new Error(`Error al descargar la imagen: ${response.statusText}`);
      }
      const declared = Number(response.headers?.get?.("content-length") ?? 0);
      if (declared > MAX_IMAGE_BYTES) throw new Error("Imagen demasiado grande");
      // count while streaming: content-length can be absent or false
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > MAX_IMAGE_BYTES) throw new Error("Imagen demasiado grande");
        chunks.push(chunk);
      }
      imageBuffer = Buffer.concat(chunks);
    } catch (error) {
      console.error(`Error descargando la imagen desde ${options.url}:`, error);
      throw new Error("No se pudo descargar la imagen original.");
    }

    // 3. Procesar y optimizar con Sharp
    try {
      let pipeline = sharp(imageBuffer);

      // Redimensionar si se especifican dimensiones
      if (options.width || options.height) {
        pipeline = pipeline.resize({
          width: options.width,
          height: options.height,
          fit: "inside",
          withoutEnlargement: true,
        });
      }

      // Convertir a WebP con calidad especificada
      const quality = options.quality ? Math.min(Math.max(options.quality, 1), 100) : 80;
      pipeline = pipeline.webp({ quality });

      // Guardar en la caché
      // write to a temp file, then rename: concurrent readers never see a half-written image
      const tmp = `${cacheFilePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
      try {
        await pipeline.toFile(tmp);
        await fs.rename(tmp, cacheFilePath);
      } catch (e) {
        await fs.rm(tmp, { force: true });
        throw e;
      }

      if (writes++ % PRUNE_EVERY === 0) pruneCache().catch((e) => console.error("pruneCache:", e));

      return cacheFilePath;
    } catch (error) {
      console.error("Error al procesar la imagen con Sharp:", error);
      throw new Error("Error en el procesamiento de la imagen.");
    }
  }
}
