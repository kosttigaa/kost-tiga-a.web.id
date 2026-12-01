import { LOGO_3A_BASE64 } from './constants/logo.js';
import { openPdfBlob } from './utils/pdfDelivery.js';

export const downloadReceiptPdf = async ({ id, rows, amount, openInBrowser = false, previewWindow }) => {
  // jsPDF dimuat saat dibutuhkan agar bundel awal tetap kecil.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: [110, 150] });
  const left = 10;
  const right = 100;
  let y = 28;

  const dashedLine = () => {
    doc.setDrawColor(216, 203, 169);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(left, y, right, y);
    doc.setLineDashPattern([], 0);
  };

  // Logo Standar 3A resmi (PNG Base64 seragam dengan aplikasi)
  doc.addImage(LOGO_3A_BASE64, 'PNG', 47, 6, 16, 16);

  doc.setTextColor(36, 45, 41);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('KOST TIGA A', 55, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(109, 113, 106);
  doc.text('Jatimakmur, Pondok Gede, Bekasi', 55, y, { align: 'center' });
  y += 4;
  doc.text('08990004926', 55, y, { align: 'center' });
  y += 5;
  dashedLine();
  y += 7;

  doc.setFontSize(8.5);
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(109, 113, 106);
    doc.text(label, left, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(36, 45, 41);
    const lines = doc.splitTextToSize(String(value), 55);
    doc.text(lines, right, y, { align: 'right' });
    y += Math.max(lines.length, 1) * 4.2 + 2.5;
  }

  y += 1;
  dashedLine();
  y += 8;
  doc.setFillColor(238, 234, 223);
  doc.roundedRect(left, y - 5, right - left, 12, 2, 2, 'F');
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 45, 41);
  doc.text('JUMLAH BAYAR:', left + 3, y + 2);
  doc.setFontSize(12);
  doc.setTextColor(31, 48, 40);
  doc.text(amount, right - 3, y + 2, { align: 'right' });
  y += 10;
  dashedLine();
  y += 7;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(53, 76, 63);
  doc.text('Status: LUNAS SAH', left, y);
  doc.setFont('helvetica', 'normal');
  doc.text('Pengelola Kost,', right, y, { align: 'right' });

  // Stempel LUNAS tinta merah (tepat di tengah kotak miring)
  const stampX = 32;
  const stampY = y + 10;
  const stampDeg = 12;
  const rad = (stampDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const drawRotatedBox = (cx, cy, w, h) => {
    const hw = w / 2;
    const hh = h / 2;
    const pt = (dx, dy) => [cx + dx * cos + dy * sin, cy - dx * sin + dy * cos];
    const p1 = pt(-hw, -hh);
    const p2 = pt(hw, -hh);
    const p3 = pt(hw, hh);
    const p4 = pt(-hw, hh);
    doc.line(p1[0], p1[1], p2[0], p2[1]);
    doc.line(p2[0], p2[1], p3[0], p3[1]);
    doc.line(p3[0], p3[1], p4[0], p4[1]);
    doc.line(p4[0], p4[1], p1[0], p1[1]);
  };

  doc.setDrawColor(215, 38, 38);
  doc.setLineWidth(0.55);
  drawRotatedBox(stampX, stampY, 27, 9);
  doc.setLineWidth(0.2);
  drawRotatedBox(stampX, stampY, 25, 7);

  const stampLabel = 'L U N A S';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(215, 38, 38);
  const tw = doc.getTextWidth(stampLabel);
  const baselineOffset = 1.25;
  const textX = stampX + (-tw / 2) * cos + baselineOffset * sin;
  const textY = stampY - (-tw / 2) * sin + baselineOffset * cos;
  doc.text(stampLabel, textX, textY, { angle: stampDeg });
  doc.setLineWidth(0.2);

  y += 17;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 45, 41);
  doc.setDrawColor(180, 170, 150);
  doc.line(75, y - 4, right, y - 4);
  doc.text('Kost Tiga A', right, y, { align: 'right' });

  if (openInBrowser) {
    openPdfBlob(doc.output('blob'), previewWindow);
    return;
  }

  doc.save(`kuitansi-${id}.pdf`);
};
