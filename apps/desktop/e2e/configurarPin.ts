import type { Page } from "@playwright/test";

export async function configurarPin(window: Page): Promise<void> {
  await window.getByLabel("Novo PIN", { exact: true }).fill("835729");
  await window.getByLabel("Confirme o novo PIN").fill("835729");
  await window.getByRole("button", { name: "Salvar PIN" }).click();
}
