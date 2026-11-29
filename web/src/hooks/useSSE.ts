import { useEffect, useCallback, useRef } from 'react';

export function useSSE(
  elderId: number | undefined,
  onEvent: (event: string, data: any) => void
) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const reconnectTimeout = useRef<ReturnType<typeof setTimeout>>();
  const retryCount = useRef(0);
  const eventSourceRef = useRef<EventSource | null>(null);

  const connect = useCallback(() => {
    if (!elderId) return;

    const url = `/api/elders/${elderId}/events`;
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onopen = () => {
      retryCount.current = 0;
    };

    const eventTypes = ['dose_reminder', 'dose_update', 'alert', 'notification', 'data_reset'];

    eventTypes.forEach((type) => {
      es.addEventListener(type, (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          onEventRef.current(type, data);
        } catch {
          onEventRef.current(type, e.data);
        }
      });
    });

    es.addEventListener('message', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type) {
          onEventRef.current(data.type, data);
        }
      } catch {
        // Ignore parse errors for heartbeats
      }
    });

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;

      // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
      const delay = Math.min(1000 * Math.pow(2, retryCount.current), 30000);
      retryCount.current += 1;

      reconnectTimeout.current = setTimeout(connect, delay);
    };
  }, [elderId]);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [connect]);

  const disconnect = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  return { disconnect };
}
