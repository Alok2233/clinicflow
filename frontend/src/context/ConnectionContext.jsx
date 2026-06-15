import { createContext, useContext, useState, useEffect } from 'react';
import { fetchApi, getLocalBaseUrl, getCloudBaseUrl, getActiveEndpoint, onEndpointChange } from '../services/api';
import { io } from 'socket.io-client';

const ConnectionContext = createContext();

export function ConnectionProvider({ children }) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeEndpoint, setActiveEndpoint] = useState(getActiveEndpoint());
  const [syncTimestamp, setSyncTimestamp] = useState(Date.now());

  useEffect(() => {
    onEndpointChange((newEndpoint) => {
      setActiveEndpoint(newEndpoint);
    });
  }, []);

  const checkPending = async () => {
    if (!localStorage.getItem('token') || getActiveEndpoint() !== 'local') return;
    try {
      const res = await fetchApi('/sync/pending');
      if (res.success) setPendingCount(res.data.count);
    } catch (err) {
      console.error('Failed to check pending count', err);
    }
  };

  const pullDownstreamData = async () => {
    if (!navigator.onLine || !localStorage.getItem('token') || getActiveEndpoint() !== 'local') return;
    try {
      const res = await fetchApi('/sync/downstream', { method: 'POST' });
      console.log('Downstream pull complete:', res.message);
      // Optional: force a UI refresh if needed, usually React Query or state handles it on mount
    } catch (err) {
      console.error('Downstream pull failed:', err);
    }
  };

  const flushSyncQueue = async () => {
    if (!navigator.onLine || !localStorage.getItem('token') || getActiveEndpoint() !== 'local') return;
    setIsSyncing(true);
    try {
      const res = await fetchApi('/sync/flush', { method: 'POST' });
      console.log('Upstream sync complete:', res.message);
      await pullDownstreamData();
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setIsSyncing(false);
      checkPending();
    }
  };

  // Set up WebSocket for real-time synchronization
  useEffect(() => {
    const url = activeEndpoint === 'local' ? getLocalBaseUrl() : getCloudBaseUrl();
    const socket = io(url);
    
    const handleDataChange = () => {
      console.log('⚡ Real-time data change detected! Refreshing UI...');
      setSyncTimestamp(Date.now());
      if (activeEndpoint === 'local') {
        checkPending();
      }
    };

    socket.on('data_changed', handleDataChange);
    socket.on('local_data_changed', handleDataChange);

    return () => {
      socket.disconnect();
    };
  }, [activeEndpoint]);

  // Initial check on mount
  useEffect(() => {
    checkPending();
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      flushSyncQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <ConnectionContext.Provider value={{ isOnline, isSyncing, pendingCount, flushSyncQueue, activeEndpoint, syncTimestamp }}>
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection() {
  return useContext(ConnectionContext);
}
