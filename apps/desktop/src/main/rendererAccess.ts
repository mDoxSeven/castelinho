import { app } from "electron";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export function rendererPermitido(url: string): boolean {
  const dev = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined;
  try {
    const pagina = new URL(url);
    if (dev) return pagina.origin === new URL(dev).origin;
    return pagina.protocol === "file:" && fileURLToPath(pagina) === join(__dirname, "../renderer/index.html");
  } catch {
    return false;
  }
}
