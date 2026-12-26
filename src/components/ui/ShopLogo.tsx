import React, { useEffect, useState } from 'react';
import { BrandLogo } from './Primitives';
import { useAssetUrl } from '../../hooks/useAssetUrl';

/**
 * Displays the user's uploaded shop/business logo when available,
 * gracefully falling back to the default OTSBD BrandLogo if missing or broken.
 */
export const ShopLogo: React.FC<{
  hasLogo: boolean;
  logoVersion?: number;
  size?: number;
  alt?: string;
  className?: string;
}> = ({ hasLogo, logoVersion = 0, size = 32, alt = 'Business Logo', className = '' }) => {
  const [errored, setErrored] = useState(false);
  const logoSrc = useAssetUrl(hasLogo ? `/api/settings/business/logo?v=${logoVersion}` : null);

  useEffect(() => {
    setErrored(false);
  }, [hasLogo, logoVersion]);

  if (!hasLogo || errored || !logoSrc) {
    return <BrandLogo size={size} />;
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={logoSrc}
        alt={alt}
        onError={() => setErrored(true)}
        className="h-full w-full object-contain p-0.5"
      />
    </span>
  );
};
