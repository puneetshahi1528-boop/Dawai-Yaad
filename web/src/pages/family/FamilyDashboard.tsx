import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost, apiPut } from '../../hooks/useApi';
import { useSSE } from '../../hooks/useSSE';
import { Card } from '../../design/components/Card';
import { StatusBadge } from '../../design/components/StatusBadge';
import { LoadingSpinner } from '../../design/components/LoadingSpinner';
import { EmptyState } from '../../design/components/EmptyState';
import { AdherenceCalendar, type WeekDay } from './AdherenceCalendar';
import { AlertList, type AlertItem } from './AlertList';
import { NotificationLog, type NotificationItem } from './NotificationLog';
import { TranscriptList, type InteractionItem } from './TranscriptList';
import { PrivacySettings } from './PrivacySettings';
import { AlertRules, type AlertRuleItem } from './AlertRules';

interface Elder {
  id: number;
  token: string;
  name: string;
  language: string;
  address_term: string;
}

interface DoseEvent {
  id: number;
  medicine_name: string;
  strength?: string;
  slot: string;
  status: string;
  reason?: string;
}

export const FamilyDashboard: React.FC = () => {
  const [elders, setElders] = useState<Elder[]>([]);
  const [selectedElderId, setSelectedElderId] = useState<number>(1);
  const [doses, setDoses] = useState<DoseEvent[]>([]);
  const [weekDays, setWeekDays] = useState<WeekDay[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [interactions, setInteractions] = useState<InteractionItem[]>([]);
  const [privacyAllowed, setPrivacyAllowed] = useState(true);
  const [alertRules, setAlertRules] = useState<AlertRuleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async (elderId: number) => {
    try {
      const [eldersRes, dosesRes, weekRes, alertsRes, notifRes, interRes, privRes, rulesRes] =
        await Promise.all([
          apiGet<Elder[]>('/api/elders'),
          apiGet<DoseEvent[]>(`/api/elders/${elderId}/doses`),
          apiGet<WeekDay[]>(`/api/elders/${elderId}/doses/week`),
          apiGet<AlertItem[]>(`/api/elders/${elderId}/alerts`),
          apiGet<NotificationItem[]>(`/api/elders/${elderId}/notifications`),
          apiGet<{ allowed: boolean; interactions: InteractionItem[] }>(
            `/api/elders/${elderId}/interactions`
          ),
          apiGet<{ family_can_read_transcripts: number }>(`/api/elders/${elderId}/privacy`),
          apiGet<AlertRuleItem[]>(`/api/elders/${elderId}/alert-rules`),
        ]);

      setElders(eldersRes);
      setDoses(dosesRes);
      setWeekDays(weekRes);
      setAlerts(alertsRes);
      setNotifications(notifRes);
      setInteractions(interRes.interactions);
      setPrivacyAllowed(Boolean(privRes.family_can_read_transcripts));
      setAlertRules(rulesRes);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(selectedElderId);
    const interval = setInterval(() => loadAll(selectedElderId), 5000);
    return () => clearInterval(interval);
  }, [selectedElderId, loadAll]);

  useSSE(selectedElderId, () => {
    loadAll(selectedElderId);
  });

  const handleAckAlert = async (id: number) => {
    await apiPut(`/api/alerts/${id}/ack`, {});
    loadAll(selectedElderId);
  };

  const handlePrivacyToggle = async (val: boolean) => {
    setPrivacyAllowed(val);
    await apiPut(`/api/elders/${selectedElderId}/privacy`, {
      family_can_read_transcripts: val,
    });
    loadAll(selectedElderId);
  };

  const handleSaveRules = async (rules: AlertRuleItem[]) => {
    await apiPut(`/api/elders/${selectedElderId}/alert-rules`, { rules });
    loadAll(selectedElderId);
  };

  const handleDemoTrigger = async () => {
    await apiPost('/api/demo/fast-forward', { elderId: selectedElderId });
    loadAll(selectedElderId);
  };

  const handleDemoReset = async () => {
    await apiPost('/api/demo/reset', {});
    setSelectedElderId(1);
    loadAll(1);
  };

  const currentElder = elders.find((e) => e.id === selectedElderId) || elders[0];
  const unreadCount = alerts.filter((a) => !a.acknowledged).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-50 dark:bg-neutral-900">
        <LoadingSpinner message="Loading dashboard..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-warm-50 dark:bg-neutral-900 text-warm-950 dark:text-warm-100 pb-10">
      <header className="bg-white dark:bg-neutral-800 border-b border-warm-200 dark:border-neutral-700 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link to="/" className="text-xl" aria-label="Home">
              💊
            </Link>
            <div>
              <h1 className="text-lg font-extrabold leading-tight">Dawai Yaad — Family</h1>
              {elders.length > 0 && (
                <select
                  value={selectedElderId}
                  onChange={(e) => setSelectedElderId(Number(e.target.value))}
                  aria-label="Select elder"
                  className="text-xs font-semibold bg-warm-100 dark:bg-neutral-700 rounded-lg px-2 py-0.5 mt-0.5"
                >
                  {elders.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.name} ({el.address_term})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {currentElder && (
              <Link
                to={`/elder/${currentElder.token}`}
                className="px-3 py-1.5 rounded-xl bg-warm-500 text-white text-xs font-bold hover:bg-warm-600"
              >
                Elder Screen ↗
              </Link>
            )}
            <Link
              to="/family/onboard"
              className="px-3 py-1.5 rounded-xl bg-neutral-800 dark:bg-warm-700 text-white text-xs font-bold"
            >
              + Onboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-4 space-y-4">
        {/* Today's Doses */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold">📊 Today&apos;s Doses</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDemoTrigger}
                className="px-2.5 py-1 rounded-lg bg-warm-100 dark:bg-neutral-700 text-xs font-bold hover:bg-warm-200"
              >
                ⚡ Demo Reminder
              </button>
              <button
                type="button"
                onClick={handleDemoReset}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-700 text-xs font-semibold"
              >
                🔄 Reset
              </button>
            </div>
          </div>

          {doses.length === 0 ? (
            <EmptyState icon="💊" message="No doses scheduled for today." />
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {doses.map((d) => (
                <div
                  key={d.id}
                  className="min-w-[140px] p-3 rounded-xl bg-warm-50 dark:bg-neutral-900/60 border border-warm-200 dark:border-neutral-700 flex flex-col gap-1.5 shrink-0"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-warm-700 dark:text-warm-300">⏰ {d.slot}</span>
                    <StatusBadge status={d.status} size="sm" lang="en" />
                  </div>
                  <p className="text-sm font-bold truncate">
                    {d.medicine_name} {d.strength}
                  </p>
                  {d.reason && <p className="text-[11px] text-red-600 truncate">Reason: {d.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 7-Day Adherence */}
        <Card>
          <h2 className="text-base font-bold mb-3">📅 7-Day Adherence</h2>
          <AdherenceCalendar days={weekDays} />
        </Card>

        {/* Alerts & Notification Log */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <h2 className="text-base font-bold mb-3">
              🚨 Alerts {unreadCount > 0 && <span className="text-red-600">({unreadCount} unread)</span>}
            </h2>
            <AlertList alerts={alerts} onAcknowledge={handleAckAlert} />
          </Card>

          <Card>
            <h2 className="text-base font-bold mb-3">📱 Notification Log (Simulated WhatsApp/SMS)</h2>
            <NotificationLog notifications={notifications} />
          </Card>
        </div>

        {/* Voice Transcripts */}
        <Card>
          <h2 className="text-base font-bold mb-3">🗣️ Latest Voice Transcripts</h2>
          <TranscriptList interactions={interactions} privacyAllowed={privacyAllowed} />
        </Card>

        {/* Settings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <h2 className="text-base font-bold mb-3">🔒 Privacy Settings</h2>
            <PrivacySettings canReadTranscripts={privacyAllowed} onToggle={handlePrivacyToggle} />
          </Card>

          <Card>
            <h2 className="text-base font-bold mb-3">⚙️ Alert Rules</h2>
            <AlertRules rules={alertRules} onSave={handleSaveRules} />
          </Card>
        </div>
      </main>
    </div>
  );
};
