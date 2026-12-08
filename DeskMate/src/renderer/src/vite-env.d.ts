/// <reference types="vite/client" />
import type { DeskMateAPI } from "./types";
declare global {
  interface Window { deskMate: DeskMateAPI; }
}
