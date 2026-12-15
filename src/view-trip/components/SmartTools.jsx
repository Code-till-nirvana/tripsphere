/* eslint-disable react/prop-types */
import { useState } from 'react';
import { CalendarDays, Check, Download, FileText, MapPin } from 'lucide-react';
import { buildItineraryPdf, itineraryPdfFilename } from '@/service/ItineraryPdf';
import './SmartTools.css';

function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SmartTools({ trip }) {
  const [error, setError] = useState('');
  const selection = trip?.userSelection || {};
  const destination = selection.location?.label || 'Your destination';
  const days = Number(selection.noOfDays) || trip?.tripData?.itinerary?.length || 0;
  const start = formatDate(selection.startDate);
  const end = selection.endDate ? formatDate(selection.endDate) : (() => {
    if (!selection.startDate || days < 2) return '';
    const date = new Date(`${selection.startDate}T12:00:00`);
    date.setDate(date.getDate() + days - 1);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  })();

  const download = () => {
    try {
      const pdf = buildItineraryPdf(trip);
      const url = URL.createObjectURL(pdf);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = itineraryPdfFilename(trip);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setError('');
    } catch (downloadError) {
      console.error('Could not create the itinerary PDF:', downloadError);
      setError('The PDF could not be created. Please refresh the trip and try again.');
    }
  };

  return (
    <section className="section-block take-plan-section" aria-labelledby="take-plan-title">
      <div className="section-title">
        <div>
          <div className="section-kicker"><FileText size={13} /> YOUR TRIP, READY TO GO</div>
          <h2 id="take-plan-title">Take the plan with you</h2>
          <span>A clear, day-by-day PDF with your saved stops and simple next-step guidance.</span>
        </div>
      </div>

      <div className="take-plan-card">
        <div className="take-plan-summary">
          <h3>Keep it on your phone or print a copy for the journey</h3>
          <p>Includes your day-by-day stops, timing slots, hotel details, and map links formatted cleanly for offline access.</p>
          <div className="take-plan-facts">
            {days > 0 && <span><CalendarDays size={15} /> {days} {days === 1 ? 'day' : 'days'} planned</span>}
            <span><MapPin size={15} /> {destination.split(',')[0]}</span>
            {start && <span><Check size={15} /> {start}{end && end !== start ? ` – ${end}` : ''}</span>}
          </div>
          {error && <p className="take-plan-error" role="alert">{error}</p>}
        </div>

        <div className="take-plan-download-card">
          <div className="take-plan-file-icon" aria-hidden="true"><FileText size={24} /></div>
          <div className="take-plan-file-copy">
            <strong>Travel itinerary</strong>
            <span>Print-ready · organized by day</span>
          </div>
          <button type="button" className="take-plan-download-button" onClick={download}>
            <Download size={16} /> Download itinerary <span>PDF</span>
          </button>
        </div>
      </div>
    </section>
  );
}
