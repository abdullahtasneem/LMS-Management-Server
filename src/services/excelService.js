/**
 * Enterprise-Grade Excel (.xlsx / .csv) Export, Print-Ready Formatting & Bulk Data Import Engine
 * Uses ExcelJS with strict multi-tenant branding, Unicode Bangla column width padding,
 * real Excel formulas (=SUM, =AVERAGE, =COUNTIF), print pageSetup, and transaction-safe bulk import parsing.
 */

const ExcelJS = require('exceljs');

/**
 * Converts 1-based column index to Excel column letters (1 -> A, 27 -> AA)
 */
function columnLetter(colIdx) {
  let temp = colIdx;
  let letter = '';
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter || 'A';
}

/**
 * Estimates display width with extra padding for Unicode Bangla characters
 */
function measureDisplayLength(val) {
  if (val === null || val === undefined) return 0;
  const str = String(val);
  let len = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    // Bengali Unicode block U+0980..U+09FF renders wider than Latin glyphs
    len += code >= 0x0980 && code <= 0x09ff ? 1.35 : 1.0;
  }
  return len;
}

class ExcelService {
  /**
   * Builds a professionally styled, print-ready worksheet inside the provided workbook
   */
  addStyledWorksheet(workbook, {
    sheetName = 'Report',
    tenant = {},
    reportTitle = 'Institutional Report',
    filterSummary = 'All Records',
    exportedBy = 'System Administrator',
    columns = [],
    rows = [],
    orientation = 'auto',
    summaryRow = null, // { labelColIndex: 0, label: 'GRAND TOTAL', formulas: { colKey: 'SUM' | 'AVERAGE' | 'COUNT' | customFn } }
    rowStyler = null,
  }) {
    const safeSheetName = String(sheetName || 'Report').replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31);
    const ws = workbook.addWorksheet(safeSheetName);
    const colCount = Math.max(1, columns.length);
    const lastCol = columnLetter(colCount);

    // 1. Official Institutional Header Block (Rows 1-4)
    const instName = tenant.nameBn && tenant.name && tenant.nameBn !== tenant.name
      ? `${tenant.name} (${tenant.nameBn})`
      : (tenant.nameBn || tenant.name || 'RizeX EduCloud Institution');
    const instMeta = `${tenant.addressLine1 || 'Dhaka, Bangladesh'} • EIIN: ${tenant.eiinNumber || 'N/A'} • Code: ${tenant.code || 'EMS'}`;
    const generatedStr = new Date().toLocaleString('en-GB', { hour12: true });
    const metaLine = `${filterSummary}  |  Generated: ${generatedStr}  |  Exported By: ${exportedBy}`;

    ws.mergeCells(`A1:${lastCol}1`);
    const r1 = ws.getCell('A1');
    r1.value = instName;
    r1.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF1E1B4B' } };
    r1.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 26;

    ws.mergeCells(`A2:${lastCol}2`);
    const r2 = ws.getCell('A2');
    r2.value = instMeta;
    r2.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
    r2.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 18;

    ws.mergeCells(`A3:${lastCol}3`);
    const r3 = ws.getCell('A3');
    r3.value = reportTitle;
    r3.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF312E81' } };
    r3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
    r3.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(3).height = 22;

    ws.mergeCells(`A4:${lastCol}4`);
    const r4 = ws.getCell('A4');
    r4.value = metaLine;
    r4.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };
    r4.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(4).height = 17;

    ws.getRow(5).height = 8; // Clean breathing spacer

    // 2. Table Header Row (Row 6)
    const headerRowIndex = 6;
    const headerRow = ws.getRow(headerRowIndex);
    headerRow.height = 24;

    columns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
      cell.alignment = {
        horizontal: col.align || 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF334155' } },
        left: { style: 'thin', color: { argb: 'FF334155' } },
        bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
        right: { style: 'thin', color: { argb: 'FF334155' } },
      };
    });

    // 3. Data Rows (Starting at Row 7)
    const dataStartRow = 7;
    const maxColLengths = columns.map((c) => measureDisplayLength(c.header));

    rows.forEach((rowObj, rIdx) => {
      const excelRowNum = dataStartRow + rIdx;
      const row = ws.getRow(excelRowNum);
      row.height = 20;
      const isAlt = rIdx % 2 === 1;

      columns.forEach((col, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        let val = typeof col.value === 'function' ? col.value(rowObj, excelRowNum, rIdx) : rowObj[col.key];

        if (val && typeof val === 'object' && val.formula) {
          cell.value = { formula: val.formula, result: val.result !== undefined ? val.result : undefined };
        } else {
          cell.value = val !== undefined && val !== null ? val : '';
        }

        if (col.numFmt) cell.numFmt = col.numFmt;

        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isAlt ? 'FFF8FAFC' : 'FFFFFFFF' },
        };
        cell.alignment = {
          horizontal: col.align || (typeof val === 'number' ? 'right' : 'left'),
          vertical: 'middle',
          wrapText: Boolean(col.wrapText),
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        const lenSource = (val && typeof val === 'object' && val.formula) ? String(val.result || '100%') : val;
        maxColLengths[cIdx] = Math.max(maxColLengths[cIdx], measureDisplayLength(lenSource));
      });

      if (typeof rowStyler === 'function') {
        rowStyler(row, rowObj, excelRowNum);
      }
    });

    const dataEndRow = dataStartRow + Math.max(0, rows.length - 1);

    // 4. Live Excel Formula Summary / Grand Total Row
    if (summaryRow && rows.length > 0) {
      const totalRowNum = dataEndRow + 1;
      const totalRow = ws.getRow(totalRowNum);
      totalRow.height = 24;

      columns.forEach((col, cIdx) => {
        const cell = totalRow.getCell(cIdx + 1);
        const colLet = columnLetter(cIdx + 1);
        const formulaSpec = summaryRow.formulas ? summaryRow.formulas[col.key] : null;

        if (cIdx === (summaryRow.labelColIndex || 0)) {
          cell.value = summaryRow.label || 'GRAND TOTAL';
        } else if (formulaSpec === 'SUM') {
          cell.value = { formula: `SUM(${colLet}${dataStartRow}:${colLet}${dataEndRow})` };
        } else if (formulaSpec === 'AVERAGE') {
          cell.value = { formula: `ROUND(AVERAGE(${colLet}${dataStartRow}:${colLet}${dataEndRow}),2)` };
        } else if (formulaSpec === 'COUNT') {
          cell.value = { formula: `COUNTA(${colLet}${dataStartRow}:${colLet}${dataEndRow})` };
        } else if (typeof formulaSpec === 'function') {
          cell.value = { formula: formulaSpec(colLet, dataStartRow, dataEndRow, totalRowNum) };
        } else if (typeof formulaSpec === 'string' && formulaSpec.startsWith('=')) {
          cell.value = { formula: formulaSpec.slice(1) };
        } else {
          cell.value = '';
        }

        if (col.numFmt && formulaSpec) cell.numFmt = col.numFmt;
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        cell.alignment = {
          horizontal: cIdx === (summaryRow.labelColIndex || 0) ? 'left' : (col.align || 'right'),
          vertical: 'middle',
        };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF475569' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'double', color: { argb: 'FF0F172A' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
      });
    }

    // 5. Auto-fit Column Widths (with Bangla Unicode safety padding)
    columns.forEach((col, idx) => {
      const targetWidth = col.width
        ? col.width
        : Math.min(48, Math.max(col.minWidth || 10, Math.ceil(maxColLengths[idx]) + 4));
      ws.getColumn(idx + 1).width = targetWidth;
    });

    // 6. Print-Ready Page Setup & Frozen Header Panes
    const resolvedOrientation =
      orientation === 'landscape' || orientation === 'portrait'
        ? orientation
        : (columns.length > 6 ? 'landscape' : 'portrait');

    ws.pageSetup = {
      paperSize: 9, // A4
      orientation: resolvedOrientation,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:6',
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
    };

    ws.views = [{ state: 'frozen', ySplit: 6 }];

    return ws;
  }

  /**
   * Generates UTF-8 BOM CSV buffer so Bangla Unicode opens cleanly in Microsoft Excel
   */
  buildCsvBuffer({ columns = [], rows = [] }) {
    const escapeCell = (val) => {
      if (val === null || val === undefined) return '';
      const raw = typeof val === 'object' && val.formula ? String(val.result ?? '') : String(val);
      if (raw.includes('"') || raw.includes(',') || raw.includes('\n')) {
        return `"${raw.replace(/"/g, '""')}"`;
      }
      return raw;
    };

    const lines = [];
    lines.push(columns.map((c) => escapeCell(c.header)).join(','));
    rows.forEach((rowObj, rIdx) => {
      const line = columns.map((col) => {
        const val = typeof col.value === 'function' ? col.value(rowObj, rIdx + 2, rIdx) : rowObj[col.key];
        return escapeCell(val);
      });
      lines.push(line.join(','));
    });

    return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
  }

  /**
   * 1. Student Directory Workbook
   */
  async buildStudentDirectoryWorkbook(tenant, students, options = {}) {
    const lang = options.lang === 'bn' ? 'bn' : 'en';
    const isBn = lang === 'bn';

    const ALL_COLUMNS = {
      studentIdCode: { key: 'studentIdCode', header: isBn ? 'আইডি কোড' : 'Student ID', width: 18, align: 'center' },
      rollNumber: { key: 'rollNumber', header: isBn ? 'রোল' : 'Roll', width: 8, align: 'center', value: (s) => s.enrollments?.[0]?.rollNumber ?? '—' },
      fullName: { key: 'fullName', header: isBn ? 'নাম (ইংরেজি)' : 'Student Name (EN)', width: 24, value: (s) => s.user?.fullName || '' },
      fullNameBn: { key: 'fullNameBn', header: isBn ? 'নাম (বাংলা)' : 'Student Name (BN)', width: 26, value: (s) => s.user?.fullNameBn || s.user?.fullName || '' },
      className: { key: 'className', header: isBn ? 'শ্রেণি' : 'Class / Marhala', width: 18, value: (s) => s.enrollments?.[0]?.classNameBn || s.enrollments?.[0]?.className || '—' },
      sectionName: { key: 'sectionName', header: isBn ? 'শাখা' : 'Section', width: 14, value: (s) => s.enrollments?.[0]?.sectionName || '—' },
      fatherName: { key: 'fatherName', header: isBn ? 'পিতার নাম' : 'Father Name', width: 22, value: (s) => s.guardians?.[0]?.fatherName || '—' },
      motherName: { key: 'motherName', header: isBn ? 'মাতার নাম' : 'Mother Name', width: 22, value: (s) => s.guardians?.[0]?.motherName || '—' },
      guardianPhone: { key: 'guardianPhone', header: isBn ? 'অভিভাবকের ফোন' : 'Guardian Phone', width: 16, value: (s) => s.guardians?.[0]?.fatherPhone || s.emergencyPhone || '—' },
      email: { key: 'email', header: isBn ? 'ইমেইল' : 'Email', width: 26, value: (s) => s.studentEmail || s.user?.email || '—' },
      bloodGroup: { key: 'bloodGroup', header: isBn ? 'রক্তের গ্রুপ' : 'Blood Group', width: 13, align: 'center' },
      dateOfBirth: { key: 'dateOfBirth', header: isBn ? 'জন্ম তারিখ' : 'Date of Birth', width: 14, align: 'center', value: (s) => s.dateOfBirth ? new Date(s.dateOfBirth).toISOString().split('T')[0] : '—' },
      presentAddress: { key: 'presentAddress', header: isBn ? 'ঠিকানা' : 'Address', width: 30 },
      customMonthlyFee: { key: 'customMonthlyFee', header: isBn ? 'মাসিক ফি (৳)' : 'Monthly Fee (BDT)', width: 16, align: 'right', numFmt: '#,##0', value: (s) => Number(s.customMonthlyFee || 1500) },
    };

    const requestedCols = Array.isArray(options.columns) && options.columns.length > 0
      ? options.columns.filter((k) => ALL_COLUMNS[k])
      : ['studentIdCode', 'rollNumber', 'fullName', 'fullNameBn', 'className', 'sectionName', 'fatherName', 'guardianPhone', 'bloodGroup', 'customMonthlyFee'];

    const selectedColumns = requestedCols.map((k) => ALL_COLUMNS[k]);

    if (options.format === 'csv') {
      return this.buildCsvBuffer({ columns: selectedColumns, rows: students });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';
    wb.created = new Date();

    const formulas = {};
    if (requestedCols.includes('customMonthlyFee')) formulas.customMonthlyFee = 'SUM';
    if (requestedCols.includes('studentIdCode')) formulas.studentIdCode = 'COUNT';

    this.addStyledWorksheet(wb, {
      sheetName: 'Students Directory',
      tenant,
      reportTitle: isBn ? 'শিক্ষার্থী তালিকা ও তথ্য রেজিস্টার' : 'Student Directory Register',
      filterSummary: options.filterSummary || `Total Students: ${students.length}`,
      exportedBy: options.exportedBy,
      columns: selectedColumns,
      rows: students,
      orientation: options.orientation || 'auto',
      summaryRow: {
        labelColIndex: 0,
        label: isBn ? 'সর্বমোট (Total)' : 'GRAND TOTAL',
        formulas,
      },
    });

    return wb.xlsx.writeBuffer();
  }

  /**
   * 2. Monthly Attendance Register Matrix (Day 1..31 + Real Formulas)
   */
  async buildAttendanceMatrixWorkbook(tenant, { monthLabel, className, sectionName, daysInMonth = 31, rows = [] }, options = {}) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';

    const columns = [
      { key: 'rollNumber', header: 'Roll', width: 7, align: 'center' },
      { key: 'studentName', header: 'Student Name', width: 24 },
    ];

    for (let d = 1; d <= daysInMonth; d++) {
      columns.push({
        key: `d_${d}`,
        header: String(d),
        width: 4.5,
        align: 'center',
        value: (r) => r.days?.[d] || '',
      });
    }

    const firstDayLet = columnLetter(3);
    const lastDayLet = columnLetter(2 + daysInMonth);
    const presentLet = columnLetter(3 + daysInMonth);
    const absentLet = columnLetter(4 + daysInMonth);
    const lateLet = columnLetter(5 + daysInMonth);

    columns.push(
      {
        key: 'totalPresent',
        header: 'Total Present',
        width: 13,
        align: 'center',
        value: (r, rowNum) => ({ formula: `COUNTIF(${firstDayLet}${rowNum}:${lastDayLet}${rowNum},"P")`, result: r.totalPresent || 0 }),
      },
      {
        key: 'totalAbsent',
        header: 'Total Absent',
        width: 13,
        align: 'center',
        value: (r, rowNum) => ({ formula: `COUNTIF(${firstDayLet}${rowNum}:${lastDayLet}${rowNum},"A")`, result: r.totalAbsent || 0 }),
      },
      {
        key: 'totalLate',
        header: 'Total Late',
        width: 11,
        align: 'center',
        value: (r, rowNum) => ({ formula: `COUNTIF(${firstDayLet}${rowNum}:${lastDayLet}${rowNum},"L")`, result: r.totalLate || 0 }),
      },
      {
        key: 'attendancePct',
        header: 'Attendance %',
        width: 13,
        align: 'right',
        numFmt: '0.0"%"',
        value: (r, rowNum) => ({
          formula: `IF((${presentLet}${rowNum}+${absentLet}${rowNum}+${lateLet}${rowNum})>0,ROUND((${presentLet}${rowNum}+${lateLet}${rowNum})/(${presentLet}${rowNum}+${absentLet}${rowNum}+${lateLet}${rowNum})*100,1),0)`,
          result: r.attendancePct || 0,
        }),
      }
    );

    if (options.format === 'csv') {
      return this.buildCsvBuffer({ columns, rows });
    }

    this.addStyledWorksheet(wb, {
      sheetName: 'Attendance Matrix',
      tenant,
      reportTitle: `Monthly Attendance Register — ${monthLabel}`,
      filterSummary: `Class: ${className || 'All'} | Section: ${sectionName || 'All'} | Legend: P=Present, A=Absent, L=Late, H=Holiday`,
      exportedBy: options.exportedBy,
      columns,
      rows,
      orientation: 'landscape',
      summaryRow: {
        labelColIndex: 1,
        label: 'CLASS TOTAL / AVG %',
        formulas: {
          totalPresent: 'SUM',
          totalAbsent: 'SUM',
          totalLate: 'SUM',
          attendancePct: 'AVERAGE',
        },
      },
    });

    return wb.xlsx.writeBuffer();
  }

  /**
   * 3. Multi-Tab Exam Tabulation Broadsheet & Subject Pass/Fail Summary
   */
  async buildExamTabulationWorkbook(tenant, { examTitle, className, broadsheet = [], subjects = [] }, options = {}) {
    const columns = [
      { key: 'meritPosition', header: 'Merit Pos.', width: 10, align: 'center' },
      { key: 'rollNumber', header: 'Roll', width: 7, align: 'center' },
      { key: 'studentIdCode', header: 'Student ID', width: 17, align: 'center' },
      { key: 'fullName', header: 'Student Name', width: 24 },
    ];

    subjects.forEach((sub) => {
      const codePrefix = sub.code || sub.name.slice(0, 6);
      columns.push(
        {
          key: `sub_${sub.id}_cq`,
          header: `${codePrefix} CQ`,
          width: 9,
          align: 'right',
          value: (row) => {
            const sr = row.subjects?.find((x) => x.subjectId === sub.id);
            return sr ? Number(sr.cqMarks || 0) : 0;
          },
        },
        {
          key: `sub_${sub.id}_mcq`,
          header: `${codePrefix} MCQ`,
          width: 9,
          align: 'right',
          value: (row) => {
            const sr = row.subjects?.find((x) => x.subjectId === sub.id);
            return sr ? Number(sr.mcqMarks || 0) : 0;
          },
        },
        {
          key: `sub_${sub.id}_prac`,
          header: `${codePrefix} Prac`,
          width: 9,
          align: 'right',
          value: (row) => {
            const sr = row.subjects?.find((x) => x.subjectId === sub.id);
            return sr ? Number(sr.practicalMarks || 0) : 0;
          },
        },
        {
          key: `sub_${sub.id}_tot`,
          header: `${codePrefix} Total`,
          width: 10,
          align: 'right',
          value: (row, rowNum) => {
            const sr = row.subjects?.find((x) => x.subjectId === sub.id);
            const idx = columns.findIndex((c) => c.key === `sub_${sub.id}_cq`);
            if (idx >= 0) {
              const c1 = columnLetter(idx + 1);
              const c3 = columnLetter(idx + 3);
              return { formula: `SUM(${c1}${rowNum}:${c3}${rowNum})`, result: sr ? Number(sr.totalMarks || 0) : 0 };
            }
            return sr ? Number(sr.totalMarks || 0) : 0;
          },
        }
      );
    });

    columns.push(
      { key: 'totalMarks', header: 'Total Marks', width: 12, align: 'right', numFmt: '#,##0', value: (r) => Number(r.totalMarks || 0) },
      { key: 'gpa', header: 'GPA', width: 9, align: 'center', value: (r) => Number(r.gpa || 0) },
      { key: 'grade', header: 'Grade', width: 8, align: 'center' },
      { key: 'madrasaDivision', header: 'Division', width: 16, align: 'center', value: (r) => r.madrasaDivision || '—' },
      { key: 'resultStatus', header: 'Pass/Fail', width: 12, align: 'center' }
    );

    if (options.format === 'csv') {
      return this.buildCsvBuffer({ columns, rows: broadsheet });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';

    const statusColIdx = columns.findIndex((c) => c.key === 'resultStatus') + 1;
    const formulas = { totalMarks: 'AVERAGE', gpa: 'AVERAGE' };
    subjects.forEach((sub) => {
      formulas[`sub_${sub.id}_tot`] = 'AVERAGE';
    });

    // Tab 1: Tabulation Broadsheet
    this.addStyledWorksheet(wb, {
      sheetName: 'Tabulation Broadsheet',
      tenant,
      reportTitle: `${examTitle} — Tabulation Broadsheet`,
      filterSummary: `Class: ${className} | Candidates: ${broadsheet.length}`,
      exportedBy: options.exportedBy,
      columns,
      rows: broadsheet,
      orientation: 'landscape',
      summaryRow: {
        labelColIndex: 3,
        label: 'CLASS AVERAGE',
        formulas,
      },
      rowStyler: (row, rowObj) => {
        const stCell = row.getCell(statusColIdx);
        const passed = rowObj.resultStatus === 'PASSED';
        stCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: passed ? 'FFDCFCE7' : 'FFFEE2E2' },
        };
        stCell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: passed ? 'FF166534' : 'FF991B1B' },
        };
      },
    });

    // Tab 2: Subject-Wise Pass/Fail Summary
    const subjectSummaryRows = subjects.map((sub) => {
      let pass = 0;
      let fail = 0;
      let absent = 0;
      let sum = 0;
      broadsheet.forEach((st) => {
        const sr = st.subjects?.find((x) => x.subjectId === sub.id);
        if (!sr) return;
        sum += Number(sr.totalMarks || 0);
        if (sr.isAbsent) absent++;
        else if (sr.grade === 'F' || sr.grade === 'Rasib') fail++;
        else pass++;
      });
      const total = broadsheet.length;
      return {
        code: sub.code || '—',
        subjectName: sub.nameBn ? `${sub.name} (${sub.nameBn})` : sub.name,
        fullMarks: sub.fullMarks || 100,
        totalStudents: total,
        passedCount: pass,
        failedCount: fail,
        absentCount: absent,
        avgMarks: total > 0 ? Number((sum / total).toFixed(2)) : 0,
      };
    });

    const summaryCols = [
      { key: 'code', header: 'Code', width: 10, align: 'center' },
      { key: 'subjectName', header: 'Subject Name', width: 32 },
      { key: 'fullMarks', header: 'Full Marks', width: 12, align: 'center' },
      { key: 'totalStudents', header: 'Total Appeared', width: 14, align: 'center' },
      { key: 'passedCount', header: 'Passed', width: 11, align: 'center' },
      { key: 'failedCount', header: 'Failed', width: 11, align: 'center' },
      { key: 'absentCount', header: 'Absent', width: 11, align: 'center' },
      {
        key: 'passRate',
        header: 'Pass Rate %',
        width: 14,
        align: 'right',
        numFmt: '0.0"%"',
        value: (r, rowNum) => ({
          formula: `IF(D${rowNum}>0,ROUND(E${rowNum}/D${rowNum}*100,1),0)`,
          result: r.totalStudents > 0 ? Number(((r.passedCount / r.totalStudents) * 100).toFixed(1)) : 0,
        }),
      },
      { key: 'avgMarks', header: 'Avg Marks', width: 13, align: 'right' },
    ];

    this.addStyledWorksheet(wb, {
      sheetName: 'Subject Pass-Fail Summary',
      tenant,
      reportTitle: `${examTitle} — Subject-Wise Pass/Fail Summary`,
      filterSummary: `Class: ${className}`,
      exportedBy: options.exportedBy,
      columns: summaryCols,
      rows: subjectSummaryRows,
      orientation: 'landscape',
      summaryRow: {
        labelColIndex: 1,
        label: 'OVERALL SUMMARY',
        formulas: {
          passedCount: 'SUM',
          failedCount: 'SUM',
          absentCount: 'SUM',
          passRate: 'AVERAGE',
          avgMarks: 'AVERAGE',
        },
      },
    });

    return wb.xlsx.writeBuffer();
  }

  /**
   * 4. Accounts, Fee Collection, Due Defaulters & Payroll Workbook
   */
  async buildAccountsWorkbook(tenant, { invoices = [], expenses = [], payroll = [], balanceSummary = {} }, options = {}) {
    const ledgerType = options.ledger || 'ALL';

    const feeCols = [
      { key: 'invoiceNumber', header: 'Invoice No', width: 18, align: 'center' },
      { key: 'studentIdCode', header: 'Student ID', width: 17, align: 'center' },
      { key: 'studentName', header: 'Student Name', width: 22 },
      { key: 'className', header: 'Class', width: 14 },
      { key: 'month', header: 'Month', width: 12, align: 'center' },
      { key: 'totalAmount', header: 'Total Fee (৳)', width: 15, align: 'right', numFmt: '#,##0', value: (r) => Number(r.totalAmount || 0) },
      { key: 'paidAmount', header: 'Paid (৳)', width: 14, align: 'right', numFmt: '#,##0', value: (r) => Number(r.paidAmount || 0) },
      { key: 'dueAmount', header: 'Due Balance (৳)', width: 16, align: 'right', numFmt: '#,##0', value: (r, rowNum) => ({ formula: `F${rowNum}-G${rowNum}`, result: Math.max(0, Number(r.totalAmount || 0) - Number(r.paidAmount || 0)) }) },
      { key: 'guardianPhone', header: 'Guardian Phone', width: 16, value: (r) => r.guardianPhone || '—' },
      { key: 'status', header: 'Status', width: 12, align: 'center' },
    ];

    if (options.format === 'csv') {
      const targetRows = ledgerType === 'DEFAULTERS'
        ? invoices.filter((i) => i.status !== 'PAID')
        : invoices;
      return this.buildCsvBuffer({ columns: feeCols, rows: targetRows });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';

    // Sheet 1: Fee Collection Register
    if (ledgerType === 'ALL' || ledgerType === 'FEES') {
      this.addStyledWorksheet(wb, {
        sheetName: 'Fee Collection Register',
        tenant,
        reportTitle: 'Monthly Fee Collection & Invoice Register',
        filterSummary: `Total Invoices: ${invoices.length}`,
        exportedBy: options.exportedBy,
        columns: feeCols,
        rows: invoices,
        orientation: 'landscape',
        summaryRow: {
          labelColIndex: 2,
          label: 'TOTAL COLLECTION',
          formulas: { totalAmount: 'SUM', paidAmount: 'SUM', dueAmount: 'SUM' },
        },
      });
    }

    // Sheet 2: Due Defaulters List
    if (ledgerType === 'ALL' || ledgerType === 'DEFAULTERS') {
      const defaulters = invoices.filter((i) => i.status !== 'PAID');
      this.addStyledWorksheet(wb, {
        sheetName: 'Due Defaulters',
        tenant,
        reportTitle: 'Student-Wise Due Defaulter List (Follow-Up)',
        filterSummary: `Unpaid/Overdue Invoices: ${defaulters.length}`,
        exportedBy: options.exportedBy,
        columns: feeCols,
        rows: defaulters,
        orientation: 'landscape',
        summaryRow: {
          labelColIndex: 2,
          label: 'TOTAL OUTSTANDING DUE',
          formulas: { totalAmount: 'SUM', paidAmount: 'SUM', dueAmount: 'SUM' },
        },
      });
    }

    // Sheet 3: Income vs Expense Statement
    if (ledgerType === 'ALL' || ledgerType === 'EXPENSES') {
      const expCols = [
        { key: 'voucherNumber', header: 'Voucher No', width: 16, align: 'center' },
        { key: 'date', header: 'Date', width: 14, align: 'center', value: (r) => r.date ? new Date(r.date).toISOString().split('T')[0] : '—' },
        { key: 'categoryName', header: 'Category', width: 22, value: (r) => r.categoryName || r.category || 'General' },
        { key: 'title', header: 'Description', width: 32, value: (r) => r.title || r.description || '' },
        { key: 'amount', header: 'Expense (৳)', width: 16, align: 'right', numFmt: '#,##0', value: (r) => Number(r.amount || 0) },
        { key: 'paymentMethod', header: 'Method', width: 14, align: 'center' },
      ];
      this.addStyledWorksheet(wb, {
        sheetName: 'Expenses & Statement',
        tenant,
        reportTitle: 'Daily Expense Ledger & Income Summary',
        filterSummary: `Income: ৳${Number(balanceSummary.totalIncome || 0).toLocaleString()} | Expense: ৳${Number(balanceSummary.totalExpense || 0).toLocaleString()}`,
        exportedBy: options.exportedBy,
        columns: expCols,
        rows: expenses,
        orientation: 'auto',
        summaryRow: { labelColIndex: 3, label: 'TOTAL EXPENSES', formulas: { amount: 'SUM' } },
      });
    }

    // Sheet 4: Staff Payroll Sheet
    if (ledgerType === 'ALL' || ledgerType === 'PAYROLL') {
      const payCols = [
        { key: 'employeeId', header: 'Employee ID', width: 16, align: 'center' },
        { key: 'staffName', header: 'Staff Name', width: 24 },
        { key: 'designation', header: 'Designation', width: 20 },
        { key: 'monthYear', header: 'Month', width: 14, align: 'center', value: (r) => `${r.month || ''} ${r.year || ''}`.trim() },
        { key: 'basicSalary', header: 'Basic (৳)', width: 13, align: 'right', numFmt: '#,##0', value: (r) => Number(r.basicSalary || 0) },
        { key: 'allowances', header: 'Allowances (৳)', width: 14, align: 'right', numFmt: '#,##0', value: (r) => Number(r.houseRent || 0) + Number(r.medicalAllowance || 0) + Number(r.transportAllowance || 0) },
        { key: 'deductions', header: 'Deductions (৳)', width: 14, align: 'right', numFmt: '#,##0', value: (r) => Number(r.deductions || 0) + Number(r.absentDeduction || 0) },
        { key: 'netPayable', header: 'Net Payable (৳)', width: 16, align: 'right', numFmt: '#,##0', value: (r, rowNum) => ({ formula: `E${rowNum}+F${rowNum}-G${rowNum}`, result: Number(r.netPayable || r.netSalary || 0) }) },
        { key: 'status', header: 'Status', width: 13, align: 'center' },
      ];
      this.addStyledWorksheet(wb, {
        sheetName: 'Staff Payroll',
        tenant,
        reportTitle: 'Monthly Staff Payroll Sheet',
        filterSummary: `Staff Count: ${payroll.length}`,
        exportedBy: options.exportedBy,
        columns: payCols,
        rows: payroll,
        orientation: 'landscape',
        summaryRow: {
          labelColIndex: 1,
          label: 'TOTAL PAYROLL',
          formulas: { basicSalary: 'SUM', allowances: 'SUM', deductions: 'SUM', netPayable: 'SUM' },
        },
      });
    }

    return wb.xlsx.writeBuffer();
  }

  /**
   * 5. HR & Staff Directory Workbook
   */
  async buildHrStaffWorkbook(tenant, staffList = [], options = {}) {
    const cols = [
      { key: 'employeeId', header: 'Employee ID', width: 17, align: 'center' },
      { key: 'fullName', header: 'Full Name (EN)', width: 24 },
      { key: 'fullNameBn', header: 'Full Name (BN)', width: 24, value: (s) => s.fullNameBn || s.fullName },
      { key: 'category', header: 'Category', width: 15, align: 'center' },
      { key: 'designation', header: 'Designation', width: 22 },
      { key: 'department', header: 'Department', width: 16 },
      { key: 'phone', header: 'Phone', width: 16 },
      { key: 'systemRole', header: 'Software Role', width: 16, align: 'center', value: (s) => s.hasSystemAccess ? (s.systemRole || 'STAFF') : 'HR_ONLY' },
      { key: 'basicSalary', header: 'Basic Salary (৳)', width: 16, align: 'right', numFmt: '#,##0', value: (s) => Number(s.basicSalary || 0) },
      { key: 'grossSalary', header: 'Gross Salary (৳)', width: 16, align: 'right', numFmt: '#,##0', value: (s) => Number(s.grossSalary || s.basicSalary || 0) },
      { key: 'status', header: 'Status', width: 12, align: 'center' },
    ];

    if (options.format === 'csv') {
      return this.buildCsvBuffer({ columns: cols, rows: staffList });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';

    this.addStyledWorksheet(wb, {
      sheetName: 'Staff Directory',
      tenant,
      reportTitle: 'HR & Staff Directory + Salary Register',
      filterSummary: `Total Staff: ${staffList.length}`,
      exportedBy: options.exportedBy,
      columns: cols,
      rows: staffList,
      orientation: 'landscape',
      summaryRow: {
        labelColIndex: 1,
        label: 'TOTAL MONTHLY SALARY',
        formulas: { basicSalary: 'SUM', grossSalary: 'SUM' },
      },
    });

    return wb.xlsx.writeBuffer();
  }

  /**
   * 6. Super Admin SaaS Revenue & Tenant Report
   */
  async buildSuperAdminTenantsWorkbook(tenants = [], revenue = {}, options = {}) {
    const cols = [
      { key: 'code', header: 'Code', width: 11, align: 'center' },
      { key: 'name', header: 'Institution Name', width: 28 },
      { key: 'subdomain', header: 'Subdomain', width: 18 },
      { key: 'instituteType', header: 'Category', width: 20, align: 'center' },
      { key: 'planName', header: 'Subscription Plan', width: 22, value: (t) => t.plan?.name || t.planName || 'Custom SaaS' },
      { key: 'billingModel', header: 'Billing Model', width: 16, align: 'center', value: (t) => t.billingModel || 'FIXED_MONTHLY' },
      { key: 'activeStudents', header: 'Students', width: 12, align: 'right', value: (t) => Number(t.activeStudentCount || t._count?.students || 0) },
      { key: 'maxStudentsLimit', header: 'Quota Limit', width: 13, align: 'right', value: (t) => Number(t.maxStudentsLimit || 0) },
      { key: 'monthlyRent', header: 'MRR (৳)', width: 14, align: 'right', numFmt: '#,##0', value: (t) => Number(t.fixedMonthlyRate || t.rentAmount || 0) },
      { key: 'arr', header: 'ARR (৳)', width: 15, align: 'right', numFmt: '#,##0', value: (t, rowNum) => ({ formula: `I${rowNum}*12`, result: Number(t.fixedMonthlyRate || t.rentAmount || 0) * 12 }) },
      { key: 'subscriptionStatus', header: 'Status', width: 13, align: 'center' },
      { key: 'expiry', header: 'Expiry Date', width: 14, align: 'center', value: (t) => t.subscriptionExpiryDate ? new Date(t.subscriptionExpiryDate).toISOString().split('T')[0] : 'Lifetime/Active' },
    ];

    if (options.format === 'csv') {
      return this.buildCsvBuffer({ columns: cols, rows: tenants });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud Super Admin';

    this.addStyledWorksheet(wb, {
      sheetName: 'SaaS Tenants & Revenue',
      tenant: { name: 'RizeX EduCloud Platform', nameBn: 'রাইজএক্স এডুক্লাউড SaaS', code: 'SUPERADMIN', addressLine1: 'Central Cloud Console' },
      reportTitle: 'Super Admin SaaS Client Institutions & MRR/ARR Report',
      filterSummary: `Total Clients: ${tenants.length} | Platform MRR: ৳${Number(revenue.totalMRR || 0).toLocaleString()}`,
      exportedBy: options.exportedBy || 'Super Admin',
      columns: cols,
      rows: tenants,
      orientation: 'landscape',
      summaryRow: {
        labelColIndex: 1,
        label: 'TOTAL PLATFORM REVENUE',
        formulas: { activeStudents: 'SUM', monthlyRent: 'SUM', arr: 'SUM' },
      },
    });

    return wb.xlsx.writeBuffer();
  }

  /**
   * 7. Sample Excel Import Templates with Data Validation Dropdowns
   */
  async buildImportSampleTemplate(type = 'STUDENTS', { classes = [], subjects = [] } = {}) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';
    const upperType = String(type || 'STUDENTS').toUpperCase();

    if (upperType === 'MARKS') {
      const ws = wb.addWorksheet('Marks_Import');
      ws.columns = [
        { header: 'studentIdCode', key: 'studentIdCode', width: 20 },
        { header: 'subjectCode', key: 'subjectCode', width: 15 },
        { header: 'cqMarks', key: 'cqMarks', width: 12 },
        { header: 'mcqMarks', key: 'mcqMarks', width: 12 },
        { header: 'practicalMarks', key: 'practicalMarks', width: 15 },
        { header: 'isAbsent', key: 'isAbsent', width: 12 },
      ];
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
      ws.addRow({
        studentIdCode: 'RMSC-2026-0001',
        subjectCode: subjects[0]?.code || '101',
        cqMarks: 58,
        mcqMarks: 26,
        practicalMarks: 0,
        isAbsent: 'NO',
      });
      for (let r = 2; r <= 50; r++) {
        ws.getCell(`F${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"YES,NO"'],
        };
      }
    } else if (upperType === 'STAFF') {
      const ws = wb.addWorksheet('Staff_Import');
      ws.columns = [
        { header: 'employeeId', key: 'employeeId', width: 18 },
        { header: 'fullName', key: 'fullName', width: 24 },
        { header: 'fullNameBn', key: 'fullNameBn', width: 24 },
        { header: 'category', key: 'category', width: 16 },
        { header: 'designation', key: 'designation', width: 22 },
        { header: 'phone', key: 'phone', width: 16 },
        { header: 'email', key: 'email', width: 26 },
        { header: 'basicSalary', key: 'basicSalary', width: 14 },
        { header: 'gender', key: 'gender', width: 12 },
      ];
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
      ws.addRow({
        employeeId: 'STF-2026-101',
        fullName: 'Kamrul Hasan',
        fullNameBn: 'কামরুল হাসান',
        category: 'TEACHING',
        designation: 'Assistant Teacher',
        phone: '01711000101',
        email: 'kamrul.teacher@school.edu.bd',
        basicSalary: 22000,
        gender: 'MALE',
      });
      for (let r = 2; r <= 50; r++) {
        ws.getCell(`D${r}`).dataValidation = { type: 'list', allowBlank: false, formulae: ['"TEACHING,NON_TEACHING"'] };
        ws.getCell(`I${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"MALE,FEMALE"'] };
      }
    } else {
      // STUDENTS sample template
      const ws = wb.addWorksheet('Students_Import');
      ws.columns = [
        { header: 'studentIdCode', key: 'studentIdCode', width: 18 },
        { header: 'fullName', key: 'fullName', width: 24 },
        { header: 'fullNameBn', key: 'fullNameBn', width: 24 },
        { header: 'className', key: 'className', width: 18 },
        { header: 'sectionName', key: 'sectionName', width: 16 },
        { header: 'rollNumber', key: 'rollNumber', width: 12 },
        { header: 'gender', key: 'gender', width: 12 },
        { header: 'fatherName', key: 'fatherName', width: 22 },
        { header: 'guardianPhone', key: 'guardianPhone', width: 16 },
        { header: 'dateOfBirth', key: 'dateOfBirth', width: 14 },
        { header: 'customMonthlyFee', key: 'customMonthlyFee', width: 16 },
      ];
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
      ws.addRow({
        studentIdCode: 'RMSC-2026-0901',
        fullName: 'Nusrat Jahan',
        fullNameBn: 'নুসরাত জাহান',
        className: classes[0]?.name || 'Class 10',
        sectionName: 'Padma (A)',
        rollNumber: 15,
        gender: 'FEMALE',
        fatherName: 'Md. Abdul Karim',
        guardianPhone: '01712345678',
        dateOfBirth: '2011-05-14',
        customMonthlyFee: 1500,
      });
      const classChoices = classes.map((c) => c.name).filter(Boolean).slice(0, 15).join(',') || 'Class 6,Class 7,Class 8,Class 9,Class 10';
      for (let r = 2; r <= 50; r++) {
        ws.getCell(`D${r}`).dataValidation = { type: 'list', allowBlank: false, formulae: [`"${classChoices}"`] };
        ws.getCell(`G${r}`).dataValidation = { type: 'list', allowBlank: false, formulae: ['"MALE,FEMALE"'] };
      }
    }

    const infoWs = wb.addWorksheet('Instructions');
    infoWs.getCell('A1').value = `RizeX EduCloud — Bulk ${upperType} Import Guidelines`;
    infoWs.getCell('A1').font = { bold: true, size: 13 };
    infoWs.getCell('A3').value = '1. Do not rename the column headers in Row 1 of the first sheet.';
    infoWs.getCell('A4').value = '2. Ensure studentIdCode / employeeId values are unique within your institution.';
    infoWs.getCell('A5').value = '3. Upload this .xlsx file in Bulk Excel Import Wizard to preview row validation before committing.';
    infoWs.getColumn(1).width = 85;

    return wb.xlsx.writeBuffer();
  }

  /**
   * 8. Parse & Validate Uploaded .xlsx Buffer for Preview / Commit
   */
  async parseAndValidateImportBuffer(buffer, type = 'STUDENTS', {
    existingStudentCodes = new Set(),
    existingRolls = new Set(),
    existingEmployeeIds = new Set(),
    classes = [],
    subjects = [],
    maxStudentsLimit = 0,
    currentStudentCount = 0,
  } = {}) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const ws = wb.worksheets[0];
    if (!ws) {
      throw new Error('আপলোডকৃত এক্সেল ফাইলে কোনো ওয়ার্কশিট পাওয়া যায়নি।');
    }

    const headerRow = ws.getRow(1);
    const headers = [];
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = String(cell.value || '').trim();
    });

    const upperType = String(type || 'STUDENTS').toUpperCase();
    const parsedRows = [];
    const seenCodes = new Set();
    const seenRolls = new Set();

    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const raw = {};
      let hasAnyValue = false;
      headers.forEach((key, colNum) => {
        if (!key) return;
        let cellVal = row.getCell(colNum).value;
        if (cellVal && typeof cellVal === 'object' && cellVal.text) cellVal = cellVal.text;
        if (cellVal && typeof cellVal === 'object' && cellVal.result !== undefined) cellVal = cellVal.result;
        if (cellVal !== null && cellVal !== undefined && String(cellVal).trim() !== '') {
          hasAnyValue = true;
        }
        raw[key] = cellVal !== null && cellVal !== undefined ? String(cellVal).trim() : '';
      });

      if (!hasAnyValue) return;

      const errors = [];

      if (upperType === 'STUDENTS') {
        if (!raw.fullName) errors.push('নাম (fullName) আবশ্যক');
        if (!raw.className) errors.push('শ্রেণি (className) আবশ্যক');
        const code = raw.studentIdCode || '';
        if (!code) {
          errors.push('studentIdCode আবশ্যক');
        } else if (existingStudentCodes.has(code) || seenCodes.has(code)) {
          errors.push(`ডুপ্লিকেট Student ID (${code})`);
        } else {
          seenCodes.add(code);
        }

        const matchedClass = classes.find(
          (c) => c.name.toLowerCase() === raw.className.toLowerCase() || (c.nameBn && c.nameBn === raw.className) || c.id === raw.className
        );
        if (raw.className && classes.length > 0 && !matchedClass) {
          errors.push(`অকার্যকর শ্রেণি "${raw.className}"`);
        }

        const rollKey = `${matchedClass ? matchedClass.id : raw.className}:${raw.rollNumber || ''}`;
        if (raw.rollNumber && (existingRolls.has(rollKey) || seenRolls.has(rollKey))) {
          errors.push(`ডুপ্লিকেট রোল (${raw.rollNumber})`);
        } else if (raw.rollNumber) {
          seenRolls.add(rollKey);
        }

        parsedRows.push({
          rowNumber,
          valid: errors.length === 0,
          errors,
          data: {
            ...raw,
            classId: matchedClass ? matchedClass.id : (classes[0]?.id || 'c-05'),
            className: matchedClass ? matchedClass.name : raw.className,
            rollNumber: raw.rollNumber ? parseInt(raw.rollNumber, 10) : 1,
            gender: raw.gender?.toUpperCase() === 'FEMALE' ? 'FEMALE' : 'MALE',
            customMonthlyFee: raw.customMonthlyFee ? Number(raw.customMonthlyFee) : 1500,
          },
        });
      } else if (upperType === 'MARKS') {
        if (!raw.studentIdCode) errors.push('studentIdCode আবশ্যক');
        if (!raw.subjectCode) errors.push('subjectCode আবশ্যক');
        const cq = Number(raw.cqMarks || 0);
        const mcq = Number(raw.mcqMarks || 0);
        const prac = Number(raw.practicalMarks || 0);
        if (Number.isNaN(cq) || cq < 0 || Number.isNaN(mcq) || mcq < 0 || Number.isNaN(prac) || prac < 0) {
          errors.push('নম্বর অবশ্যই ০ বা তার বেশি হতে হবে');
        }
        const matchedSub = subjects.find(
          (s) => String(s.code).toLowerCase() === String(raw.subjectCode).toLowerCase() || s.id === raw.subjectCode
        );
        if (raw.subjectCode && subjects.length > 0 && !matchedSub) {
          errors.push(`বিষয় কোড "${raw.subjectCode}" পাওয়া যায়নি`);
        }

        parsedRows.push({
          rowNumber,
          valid: errors.length === 0,
          errors,
          data: {
            ...raw,
            subjectId: matchedSub ? matchedSub.id : raw.subjectCode,
            cqMarks: cq,
            mcqMarks: mcq,
            practicalMarks: prac,
            isAbsent: String(raw.isAbsent || '').toUpperCase() === 'YES',
          },
        });
      } else if (upperType === 'STAFF') {
        if (!raw.fullName) errors.push('fullName আবশ্যক');
        const empId = raw.employeeId || '';
        if (!empId) {
          errors.push('employeeId আবশ্যক');
        } else if (existingEmployeeIds.has(empId) || seenCodes.has(empId)) {
          errors.push(`ডুপ্লিকেট Employee ID (${empId})`);
        } else {
          seenCodes.add(empId);
        }
        parsedRows.push({
          rowNumber,
          valid: errors.length === 0,
          errors,
          data: {
            ...raw,
            category: raw.category?.toUpperCase() === 'NON_TEACHING' ? 'NON_TEACHING' : 'TEACHING',
            gender: raw.gender?.toUpperCase() === 'FEMALE' ? 'FEMALE' : 'MALE',
            basicSalary: Number(raw.basicSalary || 18000),
          },
        });
      }
    });

    const validRows = parsedRows.filter((r) => r.valid);
    const errorRows = parsedRows.filter((r) => !r.valid);

    let quotaRemaining = null;
    let quotaExceeded = false;
    if (upperType === 'STUDENTS' && Number(maxStudentsLimit) > 0) {
      quotaRemaining = Math.max(0, Number(maxStudentsLimit) - Number(currentStudentCount));
      if (validRows.length > quotaRemaining) {
        quotaExceeded = true;
      }
    }

    return {
      type: upperType,
      summary: {
        total: parsedRows.length,
        validCount: validRows.length,
        errorCount: errorRows.length,
        maxStudentsLimit: Number(maxStudentsLimit || 0),
        currentStudentCount: Number(currentStudentCount || 0),
        quotaRemaining,
        quotaExceeded,
      },
      rows: parsedRows,
    };
  }

  /**
   * 8. Expense Heads & Category-Wise Profit & Loss Report (.xlsx)
   */
  async buildExpensePnlWorkbook(tenant, balanceSheet = {}) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'RizeX EduCloud';
    wb.created = new Date();

    const {
      totalIncome = 0,
      totalCustomExpenses = 0,
      totalPayrollExpenses = 0,
      netSurplus = 0,
      categoryBreakdown = [],
      vouchers = [],
    } = balanceSheet;

    this.addStyledWorksheet(wb, {
      sheetName: 'Expense_PnL_Summary',
      tenant,
      reportTitle: 'Category-Wise Expense & Profit/Loss Statement',
      filterSummary: `Period: ${balanceSheet.period || new Date().getFullYear()} | Income: ${totalIncome} | Custom Expense: ${totalCustomExpenses} | Payroll: ${totalPayrollExpenses} | Net: ${netSurplus}`,
      orientation: 'portrait',
      columns: [
        { header: 'SL', key: 'sl', width: 8, align: 'center' },
        { header: 'Account Code', key: 'code', width: 16, align: 'center' },
        { header: 'Expense Head (EN / BN)', key: 'head', width: 38, align: 'left' },
        { header: 'Vouchers', key: 'count', width: 12, align: 'center' },
        { header: 'Total Spent (BDT)', key: 'amount', width: 20, align: 'right', numFmt: '#,##0.00' },
        { header: 'Share (%)', key: 'share', width: 14, align: 'right', numFmt: '0.0' },
      ],
      rows: categoryBreakdown.map((cat, idx) => ({
        sl: idx + 1,
        code: cat.accountCode || '-',
        head: `${cat.nameEn}${cat.nameBn ? ' / ' + cat.nameBn : ''}`,
        count: Number(cat.voucherCount || 0),
        amount: Number(cat.amount || 0),
        share: Number(cat.percentage || 0),
      })),
      summaryRow: {
        labelColIndex: 2,
        label: 'TOTAL CUSTOM EXPENSES',
        formulas: { count: 'SUM', amount: 'SUM' },
      },
    });

    this.addStyledWorksheet(wb, {
      sheetName: 'Expense_Vouchers',
      tenant,
      reportTitle: 'Detailed Expense Vouchers Register',
      filterSummary: `Total Vouchers: ${vouchers.length} | Combined Expense: ${Number(totalCustomExpenses) + Number(totalPayrollExpenses)}`,
      orientation: 'landscape',
      columns: [
        { header: 'Voucher No', key: 'voucherNumber', width: 22, align: 'center' },
        { header: 'Date', key: 'date', width: 14, align: 'center' },
        { header: 'Expense Head', key: 'category', width: 26, align: 'left' },
        { header: 'Particulars', key: 'title', width: 34, align: 'left' },
        { header: 'Payee', key: 'payee', width: 22, align: 'left' },
        { header: 'Method', key: 'method', width: 14, align: 'center' },
        { header: 'Amount (BDT)', key: 'amount', width: 18, align: 'right', numFmt: '#,##0.00' },
      ],
      rows: vouchers.map((v) => ({
        voucherNumber: v.voucherNumber,
        date: new Date(v.voucherDate).toLocaleDateString('en-GB'),
        category: v.categoryNameBn || v.categoryName,
        title: v.titleBn || v.title,
        payee: v.payeeName || '-',
        method: v.paymentMethod,
        amount: Number(v.amount || 0),
      })),
      summaryRow: {
        labelColIndex: 5,
        label: 'TOTAL',
        formulas: { amount: 'SUM' },
      },
    });

    return wb;
  }
}

module.exports = new ExcelService();
module.exports.columnLetter = columnLetter;
