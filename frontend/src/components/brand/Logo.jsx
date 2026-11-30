/**
 * SUTech logo slot.
 *
 * Loads the OFFICIAL logo from /assets/sutech-logo.png
 * (file location: frontend/public/assets/sutech-logo.png).
 * Until that file is provided, a clean text wordmark "SUTech" is shown.
 * No logo artwork is generated or invented here.
 */

import { useEffect, useState } from 'react';
import { UNIVERSITY_NAME } from '../../utils/constants';

export const LOGO_SRC = '/assets/sutech-logo.png';

// Probe the file once per page load and share the result between instances.
let logoStatus = 'unknown'; // 'unknown' | 'available' | 'missing'

function useLogoStatus() {
  const [status, setStatus] = useState(logoStatus);

  useEffect(() => {
    if (status !== 'unknown') return undefined;
    let active = true;
    const img = new Image();
    img.onload = () => {
      logoStatus = img.naturalWidth > 0 ? 'available' : 'missing';
      if (active) setStatus(logoStatus);
    };
    img.onerror = () => {
      logoStatus = 'missing';
      if (active) setStatus(logoStatus);
    };
    img.src = LOGO_SRC;
    return () => {
      active = false;
    };
  }, [status]);

  return status;
}

/**
 * @param {'light'|'dark'} [tone]  light = on navy backgrounds, dark = on white
 * @param {'sm'|'md'|'lg'} [size]
 * @param {boolean} [showTitle]    adds "Course Notice Board" next to the mark
 */
export default function Logo({ tone = 'dark', size = 'md', showTitle = false }) {
  const status = useLogoStatus();

  return (
    <span className={`logo logo--${tone} logo--${size}`}>
      {status === 'available' ? (
        <img className="logo__image" src={LOGO_SRC} alt={`${UNIVERSITY_NAME} logo`} />
      ) : (
        <span className="logo__fallback" role="img" aria-label={UNIVERSITY_NAME}>
          <span className="logo__wordmark" aria-hidden="true">
            {UNIVERSITY_NAME}
          </span>
        </span>
      )}
      {showTitle && (
        <span className="logo__title">
          <span className="logo__title-main">Course Notice Board</span>
          <span className="logo__title-sub">Official portal</span>
        </span>
      )}
    </span>
  );
}
