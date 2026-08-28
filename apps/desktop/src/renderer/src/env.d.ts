/// <reference types="vite/client" />
import type { CastelinhoApi } from "@castelinho/shared";

declare global {
  interface Window {
    castelinho: CastelinhoApi;
  }
}

export {};
