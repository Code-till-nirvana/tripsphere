import { useState } from 'react';
import { ArrowDownToLine, CalendarDays, Check, FileText, MapPin } from 'lucide-react';
import { buildItineraryPdf, itineraryPdfFilename } from '@/service/ItineraryPdf';
import './SmartTools.css';

export default function SmartTools({ trip }) {
  const [error, setError] = useState('');

  const download = () => {
    try {
      const pdf = buildItineraryPdf(trip);
      const objectUrl = URL.createObjectURL(pdf);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = itineraryPdfFilename(trip);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setError('');
    } catch (downloadError) {
      console.error('Could not create the itinerary PDF:', downloadError);
      setError('The PDF could not be created. Please refresh the trip and try again.');
    }
  };

  const days = trip?.tripData?.itinerary?.length ?? trip?.itinerary?.length ?? 0;

  return (
    <section className="section-block itinerary-download-section" aria-labelledby="itinerary-download-heading">
      <div className="itinerary-download-copy">
        <span className="itinerary-download-eyebrow"><FileText size={14} /> YOUR TRIP, READY TO GO</span>
        <h2 id="itinerary-download-heading">Take the plan with you</h2>
        <p>A clear, day-by-day PDF with your saved stops and simple next-step guidance. Keep it on your phone or print a copy for the journey.</p>
        <div className="itinerary-download-facts">
          {days > 0 && <span><CalendarDays size={15} /> {days} {days === 1 ? 'day' : 'days'} planned</span>}
          <span><MapPin size={15} /> Your saved itinerary</span>
          <span><Check size={15} /> Works offline after download</span>
        </div>
        {error && <p className="itinerary-download-error" role="alert">{error}</p>}
      </div>
      <div className="itinerary-download-action">
        <div className="itinerary-pdf-art" aria-hidden="true"><FileText size={38} /><span>PDF</span></div>
        <div className="itinerary-download-action-copy"><strong>Travel itinerary</strong><span>Print-ready · organized by day</span></div>
        <button type="button" className="itinerary-download-button" onClick={download}>
          <ArrowDownToLine size={17} /> Download itinerary
        </button>
      </div>
    </section>
  );
}
