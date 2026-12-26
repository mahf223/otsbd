import React from 'react';
import { useAssetUrl } from '../../hooks/useAssetUrl';

interface AssetImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  apiUrl: string;
  fallback?: React.ReactNode;
}

/**
 * Renders an `/api/...` image seamlessly in both Express server mode and
 * in-browser SQLite + IndexedDB mode (without rendering an empty src attribute).
 */
export const AssetImage: React.FC<AssetImageProps> = ({ apiUrl, fallback = null, alt = '', ...rest }) => {
  const src = useAssetUrl(apiUrl);
  if (!src) return <>{fallback}</>;
  return <img src={src} alt={alt} {...rest} />;
};
