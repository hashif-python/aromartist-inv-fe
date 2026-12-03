import React, {useEffect, useState, useSyncExternalStore} from 'react';
import {pendingRequests, subscribeRequests} from '../../api/navigationRequests';
import './NavigationLoader.css';

export function NavigationLoader({route}) {
  const count = useSyncExternalStore(subscribeRequests, () => pendingRequests(route), () => 0);
  const busy = count > 0;
  const [visibleRoute, setVisibleRoute] = useState(null);
  useEffect(() => {
    setVisibleRoute(null);
    if (!busy) return;
    const timer = setTimeout(() => setVisibleRoute(route), 200);
    return () => clearTimeout(timer);
  }, [route, busy]);
  if (!busy || visibleRoute !== route) return null;
  return <div className="erp-navigation-loader" role="status" aria-live="polite">
    <span className="erp-navigation-loader__track" aria-hidden="true"><span/></span>
    <span className="erp-navigation-loader__pill"><span className="erp-navigation-loader__spinner" aria-hidden="true"/>Loading page data…</span>
  </div>;
}
