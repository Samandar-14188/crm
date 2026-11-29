import * as XLSX from "xlsx";

/**
 * Jadval ma'lumotlarini toza .xlsx fayl sifatida yuklab olish uchun yordamchi funksiya.
 */
export function exportToExcel<T extends Record<string, string | number>>(
  rows: T[],
  sheetName: string,
  fileName: string
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}
