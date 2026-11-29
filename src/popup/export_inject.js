import { downloadCSV, downloadExcel } from "./export.js";

if (typeof window !== "undefined") {
  window.downloadCSV = downloadCSV;
  window.downloadExcel = downloadExcel;
}

