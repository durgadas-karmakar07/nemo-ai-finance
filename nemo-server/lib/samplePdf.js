// Generates a realistic sample bank statement PDF (no dependencies), dated
// relative to today so the demo always shows "this month".

function pdfEscape(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[^\x20-\x7E]/g, '');
}

function buildPdf(pages) {
  // pages: array of arrays of {x,y,size,text,bold}
  const objs = [];
  const add = (s) => {
    objs.push(s);
    return objs.length;
  };
  const catalogId = add(null);
  const pagesId = add(null);
  const fontR = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontB = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pageIds = [];
  for (const items of pages) {
    let stream = '';
    for (const it of items) {
      if (it.rect) {
        stream += `${it.rect.g} g ${it.x} ${it.y} ${it.rect.w} ${it.rect.h} re f 0 g\n`;
        continue;
      }
      stream += `BT /${it.bold ? 'F2' : 'F1'} ${it.size || 9} Tf ${it.x} ${it.y} Td (${pdfEscape(it.text)}) Tj ET\n`;
    }
    const contentId = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}endstream`);
    pageIds.push(
      add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontR} 0 R /F2 ${fontB} 0 R >> >> /Contents ${contentId} 0 R >>`),
    );
  }
  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

const fmt = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dstr = (d) => `${String(d.getDate()).padStart(2, '0')}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}-${d.getFullYear()}`;

export function sampleStatement() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const rows = [];
  const push = (date, desc, debit, credit) => {
    if (date > now) return;
    rows.push({ date, desc, debit, credit });
  };
  for (let m = 0; m < 2; m++) {
    const d = (day) => new Date(start.getFullYear(), start.getMonth() + m, day);
    push(d(1), 'NEFT CR-ACME TECHNOLOGIES PVT LTD-SALARY', 0, 65000);
    push(d(2), 'UPI/DR/RENT/GREENVIEW HOMES', 16000, 0);
    push(d(3), 'POS NETFLIX.COM', 649, 0);
    push(d(3), 'UPI/DR/SPOTIFY INDIA', 119, 0);
    push(d(4), 'UPI/DR/BLINKIT GROCERY', 1240, 0);
    push(d(5), 'BBPS/TATA POWER ELECTRICITY', 1675, 0);
    push(d(6), 'UPI/DR/SWIGGY', 412, 0);
    push(d(7), 'NACH DR BAJAJ FINANCE EMI', 4200, 0);
    push(d(8), 'UPI/DR/UBER INDIA', 286, 0);
    push(d(9), 'UPI/DR/ZOMATO', 538, 0);
    push(d(10), 'UPI/DR/JIO PREPAID RECHARGE', 349, 0);
    push(d(11), 'UPI/DR/DMART RETAIL', 2310, 0);
    push(d(12), 'POS AMAZON PAY INDIA', 1899, 0);
    push(d(13), 'UPI/DR/SWIGGY INSTAMART', 764, 0);
    push(d(14), 'UPI/DR/RAPIDO', 142, 0);
    push(d(15), 'IMPS CR-UPWORK FREELANCE', 0, 12000);
    push(d(16), 'POS BOOKMYSHOW', 650, 0);
    push(d(17), 'UPI/DR/1MG PHARMACY', 489, 0);
    push(d(18), 'UPI/DR/ZOMATO', 615, 0);
    push(d(19), 'UPI/DR/BLINKIT GROCERY', 980, 0);
    push(d(20), 'ATM WDL SBI KORAMANGALA', 2000, 0);
    push(d(21), 'POS MYNTRA DESIGNS', 2499, 0);
    push(d(22), 'UPI/DR/YOUTUBE PREMIUM', 129, 0);
    push(d(23), 'UPI/DR/OLA CABS', 318, 0);
    push(d(25), 'UPI/DR/SWIGGY', 456, 0);
    push(d(26), 'UPI/DR/STARBUCKS', 590, 0);
    push(d(27), 'UPI/DR/BIG BASKET', 1650, 0);
    push(d(28), 'INT CR SAVINGS INTEREST', 0, 214);
  }
  rows.sort((a, b) => a.date - b.date);

  let bal = 42350.75;
  const opening = bal;
  for (const r of rows) {
    bal = bal - r.debit + r.credit;
    r.bal = bal;
  }

  const header = (page, total) => [
    { rect: { w: 595, h: 70, g: 0.93 }, x: 0, y: 772 },
    { x: 40, y: 812, size: 16, bold: true, text: 'HORIZON BANK' },
    { x: 40, y: 795, size: 9, text: 'Savings Account Statement' },
    { x: 430, y: 812, size: 9, text: `Page ${page} of ${total}` },
    { x: 40, y: 745, size: 10, bold: true, text: 'Account holder: RIYA SHARMA' },
    { x: 40, y: 731, size: 9, text: 'Account no: XXXXXXXX4821   |   IFSC: HRZN0001234   |   Branch: Koramangala, Bengaluru' },
    { x: 40, y: 717, size: 9, text: `Statement period: ${dstr(start)} to ${dstr(now)}   |   Currency: INR` },
    { rect: { w: 515, h: 18, g: 0.85 }, x: 40, y: 688 },
    { x: 46, y: 694, size: 9, bold: true, text: 'Date' },
    { x: 120, y: 694, size: 9, bold: true, text: 'Narration' },
    { x: 360, y: 694, size: 9, bold: true, text: 'Debit' },
    { x: 425, y: 694, size: 9, bold: true, text: 'Credit' },
    { x: 490, y: 694, size: 9, bold: true, text: 'Balance' },
  ];
  const perPage = 34;
  const chunks = [];
  for (let i = 0; i < rows.length; i += perPage) chunks.push(rows.slice(i, i + perPage));
  const pages = chunks.map((chunk, pi) => {
    const items = header(pi + 1, chunks.length);
    let y = 672;
    if (pi === 0) {
      items.push({ x: 46, y, size: 8.5, text: dstr(start) }, { x: 120, y, size: 8.5, text: 'OPENING BALANCE' }, { x: 490, y, size: 8.5, text: fmt(opening) });
      y -= 17;
    }
    for (const r of chunk) {
      items.push(
        { x: 46, y, size: 8.5, text: dstr(r.date) },
        { x: 120, y, size: 8.5, text: r.desc },
        { x: 360, y, size: 8.5, text: r.debit ? fmt(r.debit) : '' },
        { x: 425, y, size: 8.5, text: r.credit ? fmt(r.credit) : '' },
        { x: 490, y, size: 8.5, text: fmt(r.bal) },
      );
      y -= 17;
    }
    if (pi === chunks.length - 1) {
      items.push({ x: 120, y: y - 6, size: 9, bold: true, text: 'CLOSING BALANCE' }, { x: 490, y: y - 6, size: 9, bold: true, text: fmt(bal) });
      items.push({ x: 40, y: 40, size: 7.5, text: 'This is a sample statement generated for the Nemo demo. Not a real bank document.' });
    }
    return items;
  });
  return buildPdf(pages);
}
