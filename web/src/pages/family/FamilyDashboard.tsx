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

interface MedicineItem {
  id: number;
  name: string;
  strength?: string;
  dose?: string;
  slots: string;
  food_rule?: string;
  status: string;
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
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showAddMed, setShowAddMed] = useState(false);
  const [newMed, setNewMed] = useState({ name: '', strength: '', dose: '1 tablet', slots: ['08:00'], food_rule: 'after_food' });
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async (elderId: number) => {
    try {
      const [eldersRes, dosesRes, weekRes, alertsRes, notifRes, interRes, privRes, rulesRes, medsRes] =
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
          apiGet<MedicineItem[]>(`/api/elders/${elderId}/medicines`),
        ]);

      setElders(eldersRes);
      setDoses(dosesRes);
      setWeekDays(weekRes);
      setAlerts(alertsRes);
      setNotifications(notifRes);
      setInteractions(interRes.interactions);
      setPrivacyAllowed(Boolean(privRes.family_can_read_transcripts));
      setAlertRules(rulesRes);
      setMedicines(medsRes);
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

  const handleCopyElderLink = () => {
    if (!currentElder) return;
    const url = `${window.location.origin}/elder/${currentElder.token}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleQuickAddMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMed.name.trim()) return;
    const created = await apiPost<{ id: number }>(`/api/elders/${selectedElderId}/medicines`, {
      ...newMed,
      status: 'draft',
    });
    await apiPut(`/api/medicines/${created.id}/activate`, {});
    setNewMed({ name: '', strength: '', dose: '1 tablet', slots: ['08:00'], food_rule: 'after_food' });
    setShowAddMed(false);
    loadAll(selectedElderId);
  };

  const currentElder = elders.find((e) => e.id === selectedElderId) || elders[0];
  const unreadCount = alerts.filter((a) => !a.acknowledged).length;
  const takenCount = doses.filter((d) => d.status === 'taken').length;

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
              <>
                <button
                  type="button"
                  onClick={handleCopyElderLink}
                  className="px-2.5 py-1.5 rounded-xl bg-warm-100 dark:bg-neutral-700 text-xs font-bold"
                >
                  {copiedLink ? 'Copied ✅' : '📋 Copy Link'}
                </button>
                <Link
                  to={`/elder/${currentElder.token}`}
                  className="px-3 py-1.5 rounded-xl bg-warm-500 text-white text-xs font-bold hover:bg-warm-600"
                >
                  Elder Screen ↗
                </Link>
              </>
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
            <h2 className="text-base font-bold">
              📊 Today&apos;s Doses{' '}
              {doses.length > 0 && (
                <span className="text-xs font-semibold text-warm-700 dark:text-warm-300">
                  ({takenCount}/{doses.length} taken)
                </span>
              )}
            </h2>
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

        {/* Active Medicines + Quick Add */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold">💊 Active Medicines ({medicines.filter((m) => m.status === 'active').length})</h2>
            <button
              type="button"
              onClick={() => setShowAddMed((v) => !v)}
              className="px-3 py-1 rounded-lg bg-warm-500 text-white text-xs font-bold hover:bg-warm-600"
            >
              {showAddMed ? 'Cancel' : '+ Add Medicine'}
            </button>
          </div>

          {showAddMed && (
            <form onSubmit={handleQuickAddMed} className="mb-3 p-3 rounded-xl bg-warm-50 dark:bg-neutral-900/60 border border-warm-200 dark:border-neutral-700 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Medicine name"
                  value={newMed.name}
                  onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border text-sm bg-white dark:bg-neutral-800"
                />
                <input
                  type="text"
                  placeholder="Strength (e.g. 500mg)"
                  value={newMed.strength}
                  onChange={(e) => setNewMed({ ...newMed, strength: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border text-sm bg-white dark:bg-neutral-800"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {[
                  { label: '🌅 08:00', slot: '08:00' },
                  { label: '☀️ 14:00', slot: '14:00' },
                  { label: '🌙 20:00', slot: '20:00' },
                ].map((preset) => {
                  const active = newMed.slots.includes(preset.slot);
                  return (
                    <button
                      key={preset.slot}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? newMed.slots.filter((s) => s !== preset.slot)
                          : [...newMed.slots, preset.slot].sort();
                        setNewMed({ ...newMed, slots: next.length ? next : ['08:00'] });
                      }}
                      className={`px-2 py-1 rounded-lg text-xs font-bold border ${
                        active ? 'bg-warm-500 text-white border-warm-600' : 'bg-white dark:bg-neutral-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <button type="submit" className="ml-auto px-3 py-1 rounded-lg bg-green-600 text-white text-xs font-bold">
                  Save &amp; Activate
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {medicines
              .filter((m) => m.status === 'active')
              .map((m) => (
                <div key={m.id} className="p-2.5 rounded-xl bg-warm-50 dark:bg-neutral-900/50 border border-warm-200 dark:border-neutral-700 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">
                      {m.name} {m.strength}
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      {m.dose} • {(JSON.parse(m.slots || '[]') as string[]).join(', ')}
                    </p>
                  </div>
                </div>
              ))}
          </div>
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
