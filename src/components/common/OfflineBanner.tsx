import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      id="global-offline-banner"
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-amber-900 text-amber-50 border border-amber-700 shadow-lg flex items-center gap-2.5 text-xs sm:text-sm font-medium max-w-[92vw]"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <span>You appear to be offline. Reconnect to save changes or submit reviews.</span>
    </div>
  );
};
