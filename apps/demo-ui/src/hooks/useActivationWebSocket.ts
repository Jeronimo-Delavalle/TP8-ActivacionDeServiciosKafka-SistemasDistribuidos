import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type { ActivationDetail, TimelineEvent } from '../types';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

export function useActivationWebSocket(activationId: string | null) {
  const [activation, setActivation] = useState<ActivationDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const mapEventToTimeline = useCallback((event: any): TimelineEvent => {
    const statusMap: Record<string, TimelineEvent['status']> = {
      ActivationRequested: 'info',
      BillingAccountCreated: 'success',
      BillingFailed: 'error',
      ProvisioningCompleted: 'success',
      ProvisioningFailed: 'error',
      ActivationCompleted: 'success',
      ActivationFailed: 'error',
      BillingAccountCancelled: 'info',
    };

    return {
      id: `${event.eventType}-${event.at}`,
      eventType: event.eventType,
      timestamp: event.at,
      status: statusMap[event.eventType] || 'pending',
      details: event.eventType,
    };
  }, []);

  useEffect(() => {
    if (!activationId) return;

    socketRef.current = io(`${WS_URL}/activations`, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    const socket = socketRef.current;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('subscribeActivation', activationId);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('activationUpdate', (data: ActivationDetail) => {
      setActivation(data);
      const newEvents = data.history.map(mapEventToTimeline);
      setTimeline(newEvents);
    });

    socket.on('subscribed', (data: { activationId: string }) => {
      console.log('Suscrito a:', data.activationId);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [activationId, mapEventToTimeline]);

  return { activation, timeline, connected };
}