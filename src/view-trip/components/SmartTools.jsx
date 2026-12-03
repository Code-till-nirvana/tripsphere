import { useState } from 'react';
import { Bell, CheckCircle2, Download, FileText, Minus, Plus, Users, X } from 'lucide-react';
import { buildItineraryText } from '@/service/TripPlanning';
import { buildItineraryPdf, itineraryPdfFilename } from '@/service/ItineraryPdf';
import './SmartTools.css';

export default function SmartTools({ trip }) {
  const [alert, setAlert] = useState(false);
  const [people, setPeople] = useState(2);
  const [expense, setExpense] = useState('');
  const [downloadOpen, setDownloadOpen] = useState(false);

  const download = (format = 'pdf') => {
    const isPdf = format === 'pdf';
    const payload = isPdf
      ? buildItineraryPdf(trip)
      : format === 'json'
        ? new Blob([JSON.stringify(trip, null, 2)], { type: 'application/json' })
        : new Blob([buildItineraryText(trip)], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(payload);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = isPdf ? itineraryPdfFilename(trip) : `tripsphere-itinerary.${format}`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    setDownloadOpen(false);
  };

  return (
    <section className="section-block smart-tools-section">
      <div className="section-title"><div><div className="section-kicker">TRIP MANAGEMENT</div><h2>Smart trip tools</h2><span>Keep the plan useful after the itinerary is generated.</span></div></div>
      <div className="smart-tools-grid">
        <article className="tool-card"><div className="tool-icon"><Bell /></div><div><h3>Price alerts</h3><p>Save a reminder for selected transport or stay prices.</p></div><button type="button" className={`tool-action ${alert ? 'success' : ''}`} onClick={() => setAlert(!alert)}>{alert ? <><CheckCircle2 size={15} /> Alert active</> : 'Notify me'}</button></article>
        <article className="tool-card"><div className="tool-icon"><Users /></div><div><h3>Group planning</h3><p>Keep track of everyone travelling with you.</p></div><div className="stepper"><button type="button" aria-label="Remove one traveller" onClick={() => setPeople(Math.max(1, people - 1))}><Minus size={15} /></button><b>{people}</b><button type="button" aria-label="Add one traveller" onClick={() => setPeople(people + 1)}><Plus size={15} /></button></div></article>
        <article className="tool-card"><div className="tool-icon"><Users /></div><div><h3>Expense splitter</h3><p>Enter a shared expense and see the equal split instantly.</p></div><div className="expense-control"><input inputMode="decimal" value={expense} onChange={(event) => setExpense(event.target.value)} placeholder="INR amount" aria-label="Shared expense amount" /><span>{people} × INR {((Number(expense) || 0) / people).toFixed(0)}</span></div></article>
        <article className="tool-card"><div className="tool-icon"><Download /></div><div><h3>Download itinerary</h3><p>Get a step-by-step PDF for every day, with your saved stops and practical travel guidance.</p></div><button type="button" className="tool-action" onClick={() => setDownloadOpen(true)}>Download PDF</button></article>
      </div>

      {downloadOpen && <div className="download-popover" onMouseDown={(event) => { if (event.target === event.currentTarget) setDownloadOpen(false); }}>
        <div className="download-card" role="dialog" aria-modal="true" aria-labelledby="itinerary-download-title">
          <button type="button" className="close-btn" aria-label="Close download options" onClick={() => setDownloadOpen(false)}><X size={16} /></button>
          <div className="tool-icon"><FileText /></div>
          <h3 id="itinerary-download-title">Your trip, ready to take along</h3>
          <p>The PDF is arranged by day and stop. It includes dates, saved details, a simple guide for following the plan, and a departure checklist.</p>
          <div className="download-pdf-highlight"><CheckCircle2 size={15} /><span>Best for printing, sharing or saving offline</span></div>
          <div className="download-actions download-actions-formats">
            <button type="button" className="primary-btn" onClick={() => download('pdf')}><Download size={14} /> Download PDF</button>
            <button type="button" className="small-btn" onClick={() => download('txt')}>Text copy</button>
            <button type="button" className="small-btn" onClick={() => download('json')}>JSON backup</button>
          </div>
        </div>
      </div>}
    </section>
  );
}

