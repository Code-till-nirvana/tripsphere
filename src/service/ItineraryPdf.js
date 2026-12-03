const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 42;
const BODY_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLORS = {
  forest: [0.09, 0.22, 0.18],
  green: [0.16, 0.38, 0.29],
  mint: [0.91, 0.95, 0.91],
  paper: [0.98, 0.985, 0.975],
  ink: [0.13, 0.20, 0.17],
  muted: [0.39, 0.46, 0.42],
  line: [0.86, 0.89, 0.86],
  white: [1, 1, 1],
};

function ascii(value = '') {
  return String(value)
    .replace(/[₹]/g, 'INR ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[•·]/g, '|')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdf(value) {
  return ascii(value).replace(/([\\()])/g, '\\$1');
}

function pdfDate(value) {
  if (!value) return '';
  const datePart = String(value).slice(0, 10);
  const date = new Date(`${datePart}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}

function addDays(value, count) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  date.setDate(date.getDate() + count);
  return date.toISOString().slice(0, 10);
}

function wrap(value, maxChars) {
  const words = ascii(value).split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else line = next;
  });
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function createPage() {
  return { commands: [], annotations: [] };
}

function addText(page, text, x, top, size = 10, font = 'F1', color = COLORS.ink) {
  const y = PAGE_HEIGHT - top - size;
  page.commands.push(`${color.join(' ')} rg BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdf(text)}) Tj ET`);
}

function addParagraph(page, text, x, top, width, size = 9, leading = 13, color = COLORS.muted) {
  const lines = wrap(text, Math.max(16, Math.floor(width / (size * 0.51))));
  lines.forEach((line, index) => addText(page, line, x, top + index * leading, size, 'F1', color));
  return top + lines.length * leading;
}

function fillRect(page, x, top, width, height, color) {
  const y = PAGE_HEIGHT - top - height;
  page.commands.push(`${color.join(' ')} rg ${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`);
}

function strokeRect(page, x, top, width, height, color = COLORS.line, lineWidth = 0.8) {
  const y = PAGE_HEIGHT - top - height;
  page.commands.push(`${lineWidth} w ${color.join(' ')} RG ${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re S`);
}

function drawLine(page, x1, top1, x2, top2, color = COLORS.line, lineWidth = 0.8) {
  page.commands.push(`${lineWidth} w ${color.join(' ')} RG ${x1.toFixed(2)} ${(PAGE_HEIGHT - top1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_HEIGHT - top2).toFixed(2)} l S`);
}

function buildPages(trip) {
  const selection = trip?.userSelection || {};
  const itinerary = Array.isArray(trip?.tripData?.itinerary) ? trip.tripData.itinerary : [];
  const destination = selection.location?.label || trip?.tripData?.destination || 'Your destination';
  const origin = selection.origin?.label || selection.origin?.city || selection.startLocation?.label || selection.startingPoint?.label || '';
  const rawTravellers = selection.traveler || selection.travelers || 'Not specified';
  const travellerCount = typeof rawTravellers === 'object' ? rawTravellers?.label || 'Not specified' : rawTravellers;
  const startDate = selection.startDate || '';
  const lastDate = selection.endDate || addDays(startDate, Math.max(0, itinerary.length - 1));
  const dateRange = startDate
    ? `${pdfDate(startDate)}${lastDate && lastDate !== startDate ? ` - ${pdfDate(lastDate)}` : ''}`
    : 'Add travel dates in TripSphere';
  const pages = [createPage()];
  let page = pages[0];
  let cursor = 0;

  const footer = (target, pageNumber) => {
    drawLine(target, MARGIN, PAGE_HEIGHT - 38, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 38, COLORS.line, 0.7);
    addText(target, 'TRIPSPHERE  |  YOUR SAVED TRIP', MARGIN, PAGE_HEIGHT - 31, 7, 'F2', COLORS.muted);
    addText(target, `PAGE ${pageNumber}`, PAGE_WIDTH - MARGIN - 42, PAGE_HEIGHT - 31, 7, 'F2', COLORS.muted);
  };

  fillRect(page, 0, 0, PAGE_WIDTH, 188, COLORS.forest);
  addText(page, 'TRIPSPHERE  /  TRAVEL GUIDE', MARGIN, 36, 9, 'F2', [0.72, 0.88, 0.78]);
  cursor = addParagraph(page, destination, MARGIN, 66, BODY_WIDTH, 27, 31, COLORS.white);
  addText(page, 'Your day-by-day itinerary', MARGIN, Math.max(119, cursor + 7), 12, 'F1', [0.84, 0.92, 0.86]);
  fillRect(page, MARGIN, 207, BODY_WIDTH, 82, COLORS.paper);
  strokeRect(page, MARGIN, 207, BODY_WIDTH, 82, COLORS.line);
  addText(page, 'TRIP DATES', MARGIN + 15, 220, 7, 'F2', COLORS.muted);
  addText(page, dateRange, MARGIN + 15, 234, 11, 'F2', COLORS.ink);
  addText(page, 'TRAVELLERS', MARGIN + 15, 257, 7, 'F2', COLORS.muted);
  addText(page, `${travellerCount}`, MARGIN + 15, 270, 10, 'F2', COLORS.ink);
  addText(page, 'ROUTE', MARGIN + 278, 220, 7, 'F2', COLORS.muted);
  addText(page, origin ? `${origin}  ->  ${destination}` : destination, MARGIN + 278, 235, 9, 'F2', COLORS.ink);
  addText(page, 'TRIP LENGTH', MARGIN + 278, 257, 7, 'F2', COLORS.muted);
  addText(page, `${itinerary.length || selection.noOfDays || 0} day(s) planned`, MARGIN + 278, 270, 9, 'F2', COLORS.ink);
  cursor = 315;

  fillRect(page, MARGIN, cursor, BODY_WIDTH, 98, COLORS.mint);
  addText(page, 'HOW TO USE THIS GUIDE', MARGIN + 14, cursor + 12, 8, 'F2', COLORS.green);
  addText(page, '1. Start with the first time block listed for each day.', MARGIN + 14, cursor + 31, 9, 'F1', COLORS.ink);
  addText(page, '2. Follow the stops in order; check opening hours before you leave.', MARGIN + 14, cursor + 49, 9, 'F1', COLORS.ink);
  addText(page, '3. Open the trip in TripSphere and tap a stop to get map directions.', MARGIN + 14, cursor + 67, 9, 'F1', COLORS.ink);
  cursor += 120;

  const startNextPage = () => {
    footer(page, pages.length);
    page = createPage();
    pages.push(page);
    fillRect(page, 0, 0, PAGE_WIDTH, 66, COLORS.forest);
    addText(page, 'TRIPSPHERE  /  DAY-BY-DAY GUIDE', MARGIN, 22, 9, 'F2', COLORS.white);
    addText(page, destination, MARGIN, 39, 11, 'F2', [0.84, 0.92, 0.86]);
    cursor = 87;
  };
  const ensure = (height) => {
    if (cursor + height > PAGE_HEIGHT - 57) startNextPage();
  };

  if (!itinerary.length) {
    fillRect(page, MARGIN, cursor, BODY_WIDTH, 68, COLORS.paper);
    strokeRect(page, MARGIN, cursor, BODY_WIDTH, 68);
    addText(page, 'No daily stops are saved yet.', MARGIN + 15, cursor + 14, 11, 'F2', COLORS.ink);
    addParagraph(page, 'Add an itinerary in TripSphere and download this guide again to include each day and stop.', MARGIN + 15, cursor + 34, BODY_WIDTH - 30, 9, 13);
    cursor += 80;
  }

  itinerary.forEach((day, dayIndex) => {
    const dayDate = addDays(startDate, dayIndex);
    const dayLabel = day?.day || `Day ${dayIndex + 1}`;
    const heading = `${dayLabel}${dayDate ? `  |  ${pdfDate(dayDate)}` : ''}`;
    const stops = Array.isArray(day?.plan) ? day.plan : [];
    ensure(93);
    fillRect(page, MARGIN, cursor, BODY_WIDTH, 39, COLORS.forest);
    addText(page, heading, MARGIN + 13, cursor + 12, 12, 'F2', COLORS.white);
    addText(page, `${stops.length} stop${stops.length === 1 ? '' : 's'}  |  ${day?.destination || destination}`, PAGE_WIDTH - MARGIN - 156, cursor + 15, 7, 'F1', [0.83, 0.9, 0.85]);
    cursor += 50;

    if (!stops.length) {
      ensure(46);
      addText(page, 'No stops have been added to this day yet.', MARGIN + 8, cursor + 4, 9, 'F1', COLORS.muted);
      cursor += 25;
    }

    stops.forEach((stop, stopIndex) => {
      const time = stop?.time || `Stop ${stopIndex + 1}`;
      const title = stop?.place || `Stop ${stopIndex + 1}`;
      const category = stop?.category ? `  |  ${stop.category}` : '';
      const description = stop?.details || 'Open the stop in TripSphere for its map, address and directions.';
      const address = stop?.address || stop?.vicinity || '';
      const descriptionLines = wrap(description, Math.floor((BODY_WIDTH - 42) / 5.2)).length;
      const addressLines = address ? wrap(address, Math.floor((BODY_WIDTH - 42) / 4.7)).length : 0;
      const cardHeight = 67 + descriptionLines * 12 + addressLines * 11;
      ensure(cardHeight + 8);
      fillRect(page, MARGIN, cursor, BODY_WIDTH, cardHeight, COLORS.white);
      strokeRect(page, MARGIN, cursor, BODY_WIDTH, cardHeight, COLORS.line);
      fillRect(page, MARGIN, cursor, 4, cardHeight, COLORS.green);
      addText(page, `${String(stopIndex + 1).padStart(2, '0')}  ${time.toUpperCase()}`, MARGIN + 15, cursor + 10, 7, 'F2', COLORS.green);
      const titleTop = cursor + 24;
      const titleEnd = addParagraph(page, title, MARGIN + 15, titleTop, BODY_WIDTH - 30, 11, 14, COLORS.ink);
      let detailTop = titleEnd + 4;
      if (category) {
        detailTop = addParagraph(page, category.trim(), MARGIN + 15, detailTop, BODY_WIDTH - 30, 8, 11, COLORS.green) + 1;
      }
      detailTop = addParagraph(page, description, MARGIN + 15, detailTop, BODY_WIDTH - 30, 8.5, 12, COLORS.muted) + 1;
      if (address) detailTop = addParagraph(page, `Address: ${address}`, MARGIN + 15, detailTop, BODY_WIDTH - 30, 7.5, 10, COLORS.muted) + 1;
      addText(page, stopIndex < stops.length - 1 ? 'NEXT: Continue to the following stop in this day.' : 'NEXT: Review tomorrow\'s plan, route and opening hours.', MARGIN + 15, detailTop, 7, 'F2', COLORS.green);
      cursor += cardHeight + 9;
    });

    ensure(42);
    fillRect(page, MARGIN, cursor, BODY_WIDTH, 31, COLORS.paper);
    addText(page, 'BEFORE YOU LEAVE', MARGIN + 11, cursor + 7, 7, 'F2', COLORS.muted);
    addText(page, 'Check venue hours, tickets and travel time in TripSphere / Maps.', MARGIN + 126, cursor + 8, 8, 'F1', COLORS.ink);
    cursor += 43;
  });

  ensure(136);
  drawLine(page, MARGIN, cursor, PAGE_WIDTH - MARGIN, cursor, COLORS.line, 0.8);
  cursor += 14;
  addText(page, 'QUICK DEPARTURE CHECKLIST', MARGIN, cursor, 9, 'F2', COLORS.green);
  cursor += 19;
  [
    'Keep travel tickets, accommodation details and identification easy to reach.',
    'Check current venue hours, booking rules and route conditions before setting out.',
    'Save the TripSphere page for map links and the latest version of your plan.',
  ].forEach((item) => {
    addText(page, '[ ]', MARGIN + 2, cursor, 9, 'F2', COLORS.green);
    cursor = addParagraph(page, item, MARGIN + 22, cursor, BODY_WIDTH - 22, 8.5, 12, COLORS.ink) + 4;
  });

  pages.forEach((target, index) => footer(target, index + 1));
  return pages;
}

function toPdfBlob(pages) {
  const encoder = new TextEncoder();
  const objects = [];
  const pageObjectIds = pages.map((_, index) => 5 + index * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  pages.forEach((page, index) => {
    const pageId = pageObjectIds[index];
    const streamId = pageId + 1;
    const stream = page.commands.join('\n');
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamId} 0 R >>`;
    objects[streamId] = `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`;
  });

  let document = '%PDF-1.4\n%TripSphere\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = encoder.encode(document).length;
    document += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = encoder.encode(document).length;
  document += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) document += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  document += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([encoder.encode(document)], { type: 'application/pdf' });
}

export function buildItineraryPdf(trip) {
  return toPdfBlob(buildPages(trip));
}

export function itineraryPdfFilename(trip) {
  const name = trip?.userSelection?.location?.label || 'trip';
  const safeName = ascii(name.split(',')[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip';
  return `tripsphere-${safeName}-itinerary.pdf`;
}

