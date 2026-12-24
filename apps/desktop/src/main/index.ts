import { app, BrowserWindow } from "electron";
import { join } from "node:path";
import { lerConfiguracaoOuPadrao } from "@castelinho/db";
import { registerIpcHandlers } from "./ipc";
import { startServer } from "./server";
import { closeDatabase, getDatabase } from "./db";
import { iniciarRetryPeriodicoDeImpressao, pararRetryPeriodicoDeImpressao } from "./printing";
import { fazerBackupAgora } from "./backup";
import { iniciarAnuncioMdns, pararAnuncioMdns } from "./mdns";
import { inicializarLogger } from "./logger";
import { rendererPermitido } from "./rendererAccess";

app.setName("Castelinho PDV");
app.setAppUserModelId("com.castelinho.pdv");

/** "Backup automático do SQLite a cada 30 minutos" (seção 10). */
const BACKUP_INTERVALO_MS = 30 * 60 * 1000;
let backupTimer: NodeJS.Timeout | null = null;

/** Nunca deve travar o app — falha de disco não pode impedir a pizzaria de operar. */
function backupMelhorEsforco(): void {
  try {
    fazerBackupAgora();
  } catch (err) {
    console.error("Falha ao gerar backup automático:", err);
  }
}

let mainWindow: BrowserWindow | null = null;

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    icon: join(__dirname, "../renderer/logo-castelinho.png"),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!rendererPermitido(url)) event.preventDefault();
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  // electron-vite expõe a URL do servidor de dev em ELECTRON_RENDERER_URL;
  // em produção carregamos o HTML já buildado.
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

app.whenReady().then(async () => {
  const db = getDatabase();
  inicializarLogger(db);
  registerIpcHandlers();
  await startServer(db);
  const porta = Number(lerConfiguracaoOuPadrao(db, "server.port", "8420"));
  iniciarAnuncioMdns(porta);
  iniciarRetryPeriodicoDeImpressao(db);
  backupMelhorEsforco();
  backupTimer = setInterval(backupMelhorEsforco, BACKUP_INTERVALO_MS);
  backupTimer.unref();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    pararRetryPeriodicoDeImpressao();
    pararAnuncioMdns();
    if (backupTimer) clearInterval(backupTimer);
    closeDatabase();
    app.quit();
  }
});
