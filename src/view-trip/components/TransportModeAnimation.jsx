/* eslint-disable react/prop-types */
export default function TransportModeAnimation({ mode, directionLabel }) {
  if (!mode) return null;

  return (
    <div className={`ts-vehicle-stage is-${mode}`} aria-hidden="true">
      <div className="ts-vehicle-scenery">
        <span className="ts-road-line" />
        <span className="ts-speed-streak s1" />
        <span className="ts-speed-streak s2" />
      </div>

      {mode === 'car' && (
        <div className="ts-vehicle-runner is-car-drift">
          <div className="ts-drift-smoke">
            <span className="puff p1" />
            <span className="puff p2" />
            <span className="puff p3" />
          </div>
          <svg width="88" height="36" viewBox="0 0 88 36" fill="none">
            <path
              d="M8 24H78C80.5 24 82 22 81.5 19.5L78 15.5C75.5 13 69 12 63 11.5L51 5.5C47 3.8 41 3.5 34 4L20 11L9 13.5C5.5 14.5 4 17 4.5 20.5L5.5 23C6 23.6 7 24 8 24Z"
              fill="currentColor"
            />
            <path d="M24 11.5L35 6H48L57.5 11.5H24Z" fill="#0B1916" fillOpacity="0.45" />
            <circle cx="22" cy="24.5" r="5.5" fill="#0D1614" stroke="#7AE4D1" strokeWidth="2.2" />
            <circle cx="65" cy="24.5" r="5.5" fill="#0D1614" stroke="#7AE4D1" strokeWidth="2.2" />
            <path d="M77 17H81" stroke="#FFF4B8" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {mode === 'bus' && (
        <div className="ts-vehicle-runner is-bus-cruise">
          <svg width="106" height="40" viewBox="0 0 106 40" fill="none">
            <rect x="6" y="6" width="92" height="23" rx="6" fill="currentColor" />
            <rect x="13" y="10" width="14" height="8" rx="2" fill="#0B1916" fillOpacity="0.45" />
            <rect x="31" y="10" width="14" height="8" rx="2" fill="#0B1916" fillOpacity="0.45" />
            <rect x="49" y="10" width="14" height="8" rx="2" fill="#0B1916" fillOpacity="0.45" />
            <rect x="67" y="10" width="14" height="8" rx="2" fill="#0B1916" fillOpacity="0.45" />
            <path d="M86 10H94L96 19H86V10Z" fill="#0B1916" fillOpacity="0.55" />
            <circle cx="25" cy="30.5" r="5.5" fill="#0D1614" stroke="#7AE4D1" strokeWidth="2.2" />
            <circle cx="79" cy="30.5" r="5.5" fill="#0D1614" stroke="#7AE4D1" strokeWidth="2.2" />
          </svg>
        </div>
      )}

      {mode === 'train' && (
        <div className="ts-vehicle-runner is-train-rail">
          <svg width="136" height="36" viewBox="0 0 136 36" fill="none">
            <rect x="4" y="9" width="44" height="17" rx="3" fill="currentColor" fillOpacity="0.88" />
            <rect x="52" y="9" width="44" height="17" rx="3" fill="currentColor" fillOpacity="0.94" />
            <path
              d="M100 9H118C125 9 131 15 132 23.5C132 25 130.8 26 129 26H100V9Z"
              fill="currentColor"
            />
            <path d="M111 13H121L127 19H111V13Z" fill="#0B1916" fillOpacity="0.52" />
            <rect x="10" y="13" width="32" height="5" rx="1.5" fill="#0B1916" fillOpacity="0.45" />
            <rect x="58" y="13" width="32" height="5" rx="1.5" fill="#0B1916" fillOpacity="0.45" />
            <circle cx="17" cy="27.5" r="3" fill="#7AE4D1" />
            <circle cx="37" cy="27.5" r="3" fill="#7AE4D1" />
            <circle cx="65" cy="27.5" r="3" fill="#7AE4D1" />
            <circle cx="85" cy="27.5" r="3" fill="#7AE4D1" />
            <circle cx="115" cy="27.5" r="3" fill="#7AE4D1" />
          </svg>
        </div>
      )}

      {mode === 'flight' && (
        <div className="ts-vehicle-runner is-flight-climb">
          <span className="ts-jet-contrail" />
          <svg width="82" height="36" viewBox="0 0 80 34" fill="none">
            <path
              d="M6 12L14 19H36L28 5H36L52 19H68C72.5 19 76 20.5 76 22C76 23.5 72.5 24.5 68 24.5H50L38 31H31L38 24.5H13L7 22L6 12Z"
              fill="currentColor"
            />
          </svg>
        </div>
      )}

      <span className="ts-vehicle-caption">
        {mode === 'car'
          ? `Driving dynamics loaded · ${directionLabel}`
          : mode === 'bus'
            ? `Coach schedules ready · ${directionLabel}`
            : mode === 'train'
              ? `Rail corridor active · ${directionLabel}`
              : `Air corridor departing · ${directionLabel}`}
      </span>
    </div>
  );
}
