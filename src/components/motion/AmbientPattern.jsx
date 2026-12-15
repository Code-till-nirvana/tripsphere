/* eslint-disable react/prop-types */
import { useTheme } from '@/context/ThemeContext';

export default function AmbientPattern({ variant = 'atlas' }) {
  const { motionEnabled } = useTheme();
  return (
    <div
      className={`ts-ambient-pattern ts-ambient-${variant}${motionEnabled ? ' is-animated' : ' is-paused'}`}
      aria-hidden="true"
    />
  );
}
