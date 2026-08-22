import { useState, useEffect, useCallback, useRef } from 'react';
import { TokenRecord } from '../types/token';
import { soundFx } from '../utils/sound';

const MAX_STORED_TOKENS = 2500;
const BATCH_FLUSH_INTERVAL_MS = 150;

export function useTokenStream(sessionToken?: string | null, isAuthenticated: boolean = true) {
  const [tokens, setTokens] = useState<TokenRecord[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isLiveWs, setIsLiveWs] = useState(false);
  const [lastHeartbeat, setLastHeartbeat] = useState<number>(Date.now());
  const eventSourceRef = useRef<EventSource | null>(null);

  // Queue to buffer rapid stream events
  const pendingUpdatesRef = useRef<any[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Flush queued stream events in batches to prevent main-thread freezing
  const flushBatchUpdates = useCallback(() => {
    if (pendingUpdatesRef.current.length === 0) return;

    const updates = pendingUpdatesRef.current;
    pendingUpdatesRef.current = [];

    setTokens((prev) => {
      // Build a fast lookup map for O(1) updates
      const tokenMap = new Map<string, TokenRecord>();
      for (const t of prev) {
        tokenMap.set(t.mint, t);
      }

      let orderChanged = false;
      const newlyAddedMints: string[] = [];

      for (const msg of updates) {
        if (!msg || !msg.type) continue;

        switch (msg.type) {
          case 'INIT_STATE': {
            if (msg.data && Array.isArray(msg.data.tokens)) {
              tokenMap.clear();
              for (const t of msg.data.tokens) {
                tokenMap.set(t.mint, t);
              }
              orderChanged = true;
            }
            break;
          }
          case 'NEW_MIGRATION': {
            const newToken: TokenRecord = msg.data;
            if (newToken && newToken.mint) {
              tokenMap.set(newToken.mint, newToken);
              newlyAddedMints.unshift(newToken.mint);
              orderChanged = true;
            }
            break;
          }
          case 'METADATA_UPDATE': {
            const updatedToken: TokenRecord = msg.data;
            if (updatedToken && updatedToken.mint) {
              const existing = tokenMap.get(updatedToken.mint);
              if (existing) {
                tokenMap.set(updatedToken.mint, { ...existing, ...updatedToken });
              } else {
                tokenMap.set(updatedToken.mint, updatedToken);
              }
            }
            break;
          }
          case 'HOLDERS_UPDATE': {
            const updatedToken: TokenRecord = msg.data;
            if (updatedToken && updatedToken.mint) {
              const existing = tokenMap.get(updatedToken.mint);
              if (existing) {
                tokenMap.set(updatedToken.mint, { ...existing, ...updatedToken });
              } else {
                tokenMap.set(updatedToken.mint, updatedToken);
              }
            }
            break;
          }
        }
      }

      let result: TokenRecord[];
      if (orderChanged) {
        // Collect all tokens, ensuring newly added items appear first
        const allTokens = Array.from(tokenMap.values());
        // Sort by migrated_timestamp / migration_detected_at desc
        allTokens.sort((a, b) => {
          const tA = a.migrated_timestamp || a.migration_detected_at || 0;
          const tB = b.migrated_timestamp || b.migration_detected_at || 0;
          return tB - tA;
        });
        result = allTokens;
      } else {
        // Maintain existing array order with updated object references
        result = prev.map((t) => tokenMap.get(t.mint) || t);
      }

      // Cap memory to MAX_STORED_TOKENS to avoid memory exhaustion
      if (result.length > MAX_STORED_TOKENS) {
        return result.slice(0, MAX_STORED_TOKENS);
      }
      return result;
    });
  }, []);

  const scheduleFlush = useCallback(() => {
    if (!flushTimerRef.current) {
      flushTimerRef.current = setTimeout(() => {
        flushTimerRef.current = null;
        flushBatchUpdates();
      }, BATCH_FLUSH_INTERVAL_MS);
    }
  }, [flushBatchUpdates]);

  const handleIncomingMessage = useCallback((msg: any) => {
    if (!msg || !msg.type) return;

    // Play immediate audio effects without waiting for batch flush
    if (msg.type === 'NEW_MIGRATION') {
      soundFx.playZap();
    } else if (msg.type === 'METADATA_UPDATE') {
      soundFx.playNarrativeReady();
    } else if (msg.type === 'HOLDERS_UPDATE') {
      const updatedToken: TokenRecord = msg.data;
      if (
        updatedToken?.clusterMetrics &&
        (updatedToken.clusterMetrics.riskLevel === 'HIGH' ||
          updatedToken.clusterMetrics.riskLevel === 'CRITICAL')
      ) {
        soundFx.playClusterAlert();
      }
    } else if (msg.type === 'INIT_STATE') {
      if (msg.data) {
        setIsLiveWs(!!msg.data.isLiveConnected);
      }
    }

    // Queue update for batched flush
    pendingUpdatesRef.current.push(msg);
    scheduleFlush();
  }, [scheduleFlush]);

  // Initialize and connect to backend stream only when authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    let reconnectTimeout: any = null;

    const connect = () => {
      try {
        const streamUrl = sessionToken
          ? `/api/stream?token=${encodeURIComponent(sessionToken)}`
          : '/api/stream';

        console.log('[TrenchZap] Connecting to authenticated stream:', streamUrl);
        const es = new EventSource(streamUrl);
        eventSourceRef.current = es;

        es.onopen = () => {
          setIsConnected(true);
          setLastHeartbeat(Date.now());
        };

        es.onmessage = (e) => {
          setLastHeartbeat(Date.now());
          try {
            const payload = JSON.parse(e.data);
            handleIncomingMessage(payload);
          } catch (err) {
            console.error('Error parsing SSE payload:', err);
          }
        };

        es.onerror = () => {
          setIsConnected(false);
          es.close();
          clearTimeout(reconnectTimeout);
          reconnectTimeout = setTimeout(connect, 3000);
        };
      } catch (err) {
        console.warn('Failed to start EventSource:', err);
        clearTimeout(reconnectTimeout);
        reconnectTimeout = setTimeout(connect, 3000);
      }
    };

    // Immediately fetch all existing historical tokens via REST
    const fetchInitialTokens = async () => {
      try {
        const headers: Record<string, string> = {};
        if (sessionToken) {
          headers['Authorization'] = `Bearer ${sessionToken}`;
        }
        const res = await fetch('/api/tokens', { headers, credentials: 'include' });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (data && Array.isArray(data.tokens) && data.tokens.length > 0) {
            setTokens(data.tokens.slice(0, MAX_STORED_TOKENS));
          }
        }
      } catch (err) {
        console.warn('[useTokenStream] Initial tokens fetch error:', err);
      }
    };

    fetchInitialTokens();
    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [isAuthenticated, sessionToken, handleIncomingMessage]);

  return {
    tokens,
    isConnected,
    isLiveWs,
    lastHeartbeat
  };
}

