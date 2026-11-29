import { downloadExcel } from "./export.js";

if (typeof window !== "undefined") {
  window.downloadExcel = downloadExcel;
}

