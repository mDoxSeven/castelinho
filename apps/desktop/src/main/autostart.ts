import { app } from "electron";

/** "Iniciar com o Windows" (seção 10) — usa o mecanismo nativo do Electron, sem tocar no Registro na mão. */
export function autostartAtivo(): boolean {
  return app.getLoginItemSettings().openAtLogin;
}

export function definirAutostart(ativo: boolean): void {
  app.setLoginItemSettings({ openAtLogin: ativo });
}
