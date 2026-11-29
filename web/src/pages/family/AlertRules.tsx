import React, { useState, useEffect } from 'react';

export interface AlertRuleItem {
  id: number;
  type: string;
  threshold: number;
  enabled: number;
}

interface AlertRulesProps {
  rules: AlertRuleItem[];
  onSave: (rules: AlertRuleItem[]) => Promise<void>;
}

export const AlertRules: React.FC<AlertRulesProps> = ({ rules, onSave }) => {
  const [localRules, setLocalRules] = useState<AlertRuleItem[]>(rules);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLocalRules(rules);
  }, [rules]);

  const updateRule = (id: number, patch: Partial<AlertRuleItem>) => {
    setLocalRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setSaved(false);
  };

  const handleSave = async () => {
    await onSave(localRules);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-3">
      {localRules.map((r) => (
        <div
          key={r.id}
          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-warm-50 dark:bg-neutral-900/50 border border-warm-200 dark:border-neutral-700"
        >
          <div className="text-sm font-medium">
            {r.type === 'consecutive_missed' ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span>Alert after</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={r.threshold}
                  onChange={(e) => updateRule(r.id, { threshold: Number(e.target.value) || 1 })}
                  aria-label="Consecutive missed doses threshold"
                  className="w-14 px-2 py-1 rounded-lg border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-center font-bold"
                />
                <span>consecutive missed doses</span>
              </div>
            ) : (
              <span>Alert on any symptom report</span>
            )}
          </div>
          <input
            type="checkbox"
            checked={Boolean(r.enabled)}
            onChange={(e) => updateRule(r.id, { enabled: e.target.checked ? 1 : 0 })}
            aria-label={`Enable ${r.type} rule`}
            className="w-5 h-5 accent-warm-500"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={handleSave}
        className="px-4 py-2 rounded-xl bg-warm-500 hover:bg-warm-600 text-white text-sm font-bold"
      >
        {saved ? 'Saved ✅' : 'Save Rules'}
      </button>
    </div>
  );
};
