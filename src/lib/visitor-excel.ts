import ExcelJS from 'exceljs';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { VisitorFormSubmission } from '@/lib/visitor-forms';
import { formatJakartaDateTime } from '@/lib/utils';

export async function exportVisitorWorkbook(supabase: SupabaseClient, exportedAt = new Date()) {
  const visitors: VisitorFormSubmission[] = [];
  let cursor: VisitorFormSubmission | undefined;
  for (;;) {
    let query = supabase.from('visitor_form_submissions')
      .select('id,visitor_type,full_name,brand_name,product_name,consultation_topic,domicile,age,whatsapp_url,catalog_url,created_at')
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(500);
    // A cursor avoids duplicate or skipped rows when new visitors submit during export.
    if (cursor) query = query.or(`created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`);
    const { data, error } = await query.returns<VisitorFormSubmission[]>();
    if (error) throw error;
    if (!data?.length) break;
    visitors.push(...data);
    cursor = data[data.length - 1];
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PRIDE Industri 2026';
  workbook.created = exportedAt;
  for (const type of ['booth', 'umum'] as const) {
    const name = type === 'booth' ? 'Visitor Booth' : 'Visitor Umum';
    const color = type === 'booth' ? 'FF166534' : 'FF1D4ED8';
    const records = visitors.filter(row => row.visitor_type === type);
    const headers = type === 'booth'
      ? ['No.', 'Nama', 'Nama Brand Usaha', 'Produk Usaha', 'Konsultasi tentang', 'Link PO WhatsApp', 'Link E-Katalog', 'Waktu Pengisian (WIB)']
      : ['No.', 'Nama', 'Domisili', 'Umur (tahun)', 'Link PO WhatsApp', 'Link E-Katalog', 'Waktu Pengisian (WIB)'];
    const widths = type === 'booth' ? [7, 30, 30, 46, 30, 40, 40, 27] : [7, 30, 46, 15, 40, 40, 27];
    const rows = records.map((row, index) => [
      index + 1, row.full_name,
      ...(type === 'booth' ? [row.brand_name, row.product_name, row.consultation_topic] : [row.domicile, row.age]),
      row.whatsapp_url, row.catalog_url,
      // Excel dates have no timezone; store the Jakarta wall-clock value explicitly.
      new Date(Date.parse(row.created_at) + 7 * 60 * 60 * 1000),
    ]);
    const sheet = workbook.addWorksheet(name, {
      properties: { tabColor: { argb: color } },
      views: [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: false }],
    });
    sheet.columns = widths.map(width => ({ width, style: { font: { name: 'Calibri', size: 11 }, alignment: { vertical: 'top', wrapText: true } } }));
    sheet.mergeCells(1, 1, 1, headers.length);
    sheet.getCell('A1').value = `PRIDE Industri 2026 | ${name}`;
    sheet.getRow(1).font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    sheet.getRow(1).alignment = { vertical: 'middle' };
    sheet.getRow(1).height = 32;
    sheet.mergeCells(2, 1, 2, headers.length);
    sheet.getCell('A2').value = `Total: ${records.length} visitor | Diekspor: ${formatJakartaDateTime(exportedAt)} WIB`;
    sheet.getRow(2).font = { name: 'Calibri', size: 11, color: { argb: 'FF475569' } };
    sheet.getRow(2).height = 24;
    sheet.getRow(3).height = 8;
    sheet.getRow(4).values = headers;
    sheet.addRows(rows);
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, rows.length + 4), column: headers.length } };
    sheet.getRow(4).height = 30;
    sheet.getRow(4).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    sheet.getRow(4).alignment = { vertical: 'middle', wrapText: true };
    rows.forEach((values, index) => {
      const row = sheet.getRow(index + 5);
      row.eachCell({ includeEmpty: true }, cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: index % 2 ? 'FFFFFFFF' : type === 'booth' ? 'FFF0FDF4' : 'FFEFF6FF' } };
        cell.border = { bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } } };
      });
      const lines = Math.max(...values.map((value, column) => value instanceof Date ? 1 : String(value ?? '').split(/\r?\n/).reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / (widths[column] - 2))), 0)));
      row.height = Math.min(409, Math.max(30, lines * 16 + 8));
      row.getCell(1).alignment = { horizontal: 'center', vertical: 'top' };
      row.getCell(1).numFmt = '0';
      if (type === 'umum') row.getCell(4).numFmt = '0';
      row.getCell(headers.length).numFmt = 'dd/mm/yyyy hh:mm:ss "WIB"';
      for (const column of [headers.length - 2, headers.length - 1]) {
        const value = row.getCell(column).value;
        if (typeof value === 'string' && /^https?:\/\//i.test(value)) {
          row.getCell(column).value = { text: value, hyperlink: value };
          row.getCell(column).font = { name: 'Calibri', size: 11, color: { argb: 'FF1D4ED8' }, underline: true };
        }
      }
    });
    sheet.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:4' };
    sheet.headerFooter.oddFooter = '&LPRIDE Industri 2026&RHalaman &P dari &N';
  }
  return workbook.xlsx.writeBuffer();
}
