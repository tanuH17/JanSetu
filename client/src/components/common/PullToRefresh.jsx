import React, { useRef, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

export default function PullToRefresh({ onRefresh, children, scrollContainerRef }) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const startYRef = useRef(null);
  const pullingRef = useRef(false);

  React.useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const THRESHOLD = 68;

  const getScrollTop = () => {
    if (scrollContainerRef?.current) return scrollContainerRef.current.scrollTop;
    return window.scrollY || document.documentElement.scrollTop || 0;
  };

  const handleTouchStart = (e) => {
    if (refreshing || e.touches.length !== 1) return;
    if (getScrollTop() <= 2) {
      startYRef.current = e.touches[0].clientY;
      pullingRef.current = true;
    } else {
      pullingRef.current = false;
    }
  };

  const handleTouchMove = (e) => {
    if (!pullingRef.current || startYRef.current === null || refreshing) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0 && getScrollTop() <= 2) {
      setPullDistance(Math.min(delta * 0.45, 96));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = async () => {
    if (!pullingRef.current) return;
    pullingRef.current = false;
    startYRef.current = null;

    if (pullDistance >= THRESHOLD && !refreshing) {
      setRefreshing(true);
      setPullDistance(48);
      try {
        await onRefresh?.();
      } finally {
        setRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative"
    >
      {isOffline && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You appear to be offline. Connect to the internet and pull down to refresh.</span>
        </div>
      )}

      {(pullDistance > 0 || refreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-all duration-150"
          style={{ height: `${pullDistance}px` }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs text-xs font-semibold text-blue-600">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>
              {refreshing
                ? 'Refreshing data...'
                : pullDistance >= THRESHOLD
                  ? 'Release to refresh'
                  : 'Pull down to refresh'}
            </span>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
