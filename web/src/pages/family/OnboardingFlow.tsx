import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiPost, apiPut } from '../../hooks/useApi';
import { Card } from '../../design/components/Card';

interface DraftMedicine {
  id?: number;
  name: string;
  strength: string;
  dose: string;
  slots: string[];
  food_rule: string;
  pill_look_hi: string;
  pill_look_en: string;
}

export const OnboardingFlow: React.FC = () => {
  const [step, setStep] = useState(1);
  const [elderName, setElderName] = useState('');
  const [language, setLanguage] = useState<'hi' | 'en'>('hi');
  const [addressTerm, setAddressTerm] = useState('Dadaji');
  const [elderId, setElderId] = useState<number | null>(null);
  const [elderToken, setElderToken] = useState<string>('');

  const [draftMeds, setDraftMeds] = useState<DraftMedicine[]>([]);
  const [manualMed, setManualMed] = useState<DraftMedicine>({
    name: '',
    strength: '',
    dose: '1 tablet',
    slots: ['08:00'],
    food_rule: 'after_food',
    pill_look_hi: '',
    pill_look_en: '',
  });

  const [familyName, setFamilyName] = useState('');
  const [familyPhone, setFamilyPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreateElder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!elderName.trim()) return;
    setLoading(true);
    try {
      const created = await apiPost<{ id: number; token: string }>('/api/elders', {
        name: elderName.trim(),
        language,
        address_term: addressTerm.trim() || 'Dadaji',
      });
      setElderId(created.id);
      setElderToken(created.token);
      setStep(2);
    } finally {
      setLoading(false);
    }
  };

  const handleExtractPrescription = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !elderId) return;
    setLoading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const res = await apiPost<{ medicines: DraftMedicine[] }>('/api/prescriptions/extract', {
        imageBase64: dataUrl,
        mimeType: file.type || 'image/jpeg',
      });
      const savedDrafts: DraftMedicine[] = [];
      for (const m of res.medicines) {
        const saved = await apiPost<any>(`/api/elders/${elderId}/medicines`, {
          ...m,
          status: 'draft',
        });
        savedDrafts.push({ ...m, id: saved.id });
      }
      setDraftMeds((prev) => [...prev, ...savedDrafts]);
      setStep(3);
    } finally {
      setLoading(false);
    }
  };

  const handleAddManualMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualMed.name.trim() || !elderId) return;
    setLoading(true);
    try {
      const saved = await apiPost<any>(`/api/elders/${elderId}/medicines`, {
        ...manualMed,
        status: 'draft',
      });
      setDraftMeds((prev) => [...prev, { ...manualMed, id: saved.id }]);
      setManualMed({
        name: '',
        strength: '',
        dose: '1 tablet',
        slots: ['08:00'],
        food_rule: 'after_food',
        pill_look_hi: '',
        pill_look_en: '',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmMedicines = async () => {
    setLoading(true);
    try {
      for (const m of draftMeds) {
        if (m.id) {
          await apiPut(`/api/medicines/${m.id}`, {
            name: m.name,
            strength: m.strength,
            dose: m.dose,
            slots: m.slots,
            food_rule: m.food_rule,
            pill_look_hi: m.pill_look_hi,
            pill_look_en: m.pill_look_en,
          });
          await apiPut(`/api/medicines/${m.id}/activate`, {});
        }
      }
      setStep(4);
    } finally {
      setLoading(false);
    }
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!elderId) return;
    if (familyName.trim()) {
      await apiPost(`/api/elders/${elderId}/family`, {
        name: familyName.trim(),
        phone: familyPhone.trim(),
        role: 'caregiver',
      });
    }
    setStep(5);
  };

  return (
    <div className="min-h-screen bg-warm-50 dark:bg-neutral-900 text-warm-950 dark:text-warm-100 px-4 py-6">
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Onboarding Wizard</h1>
          <Link to="/family" className="text-sm font-semibold text-warm-600 hover:underline">
            ← Back to Dashboard
          </Link>
        </div>

        {/* Stepper */}
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((s) => (
            <div
              key={s}
              className={`h-2 flex-1 rounded-full ${s <= step ? 'bg-warm-500' : 'bg-warm-200 dark:bg-neutral-700'}`}
            />
          ))}
        </div>

        {step === 1 && (
          <Card>
            <h2 className="text-lg font-bold mb-3">Step 1: Add Elder</h2>
            <form onSubmit={handleCreateElder} className="space-y-3">
              <div>
                <label className="block text-sm font-semibold mb-1">Elder Name</label>
                <input
                  type="text"
                  required
                  value={elderName}
                  onChange={(e) => setElderName(e.target.value)}
                  placeholder="e.g., Ramesh Verma"
                  className="w-full px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'hi' | 'en')}
                    className="w-full px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900"
                  >
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Address Term</label>
                  <input
                    type="text"
                    value={addressTerm}
                    onChange={(e) => setAddressTerm(e.target.value)}
                    placeholder="Dadaji / Naniji"
                    className="w-full px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-warm-500 hover:bg-warm-600 text-white font-bold rounded-xl"
              >
                {loading ? 'Saving...' : 'Next: Add Medicines →'}
              </button>
            </form>
          </Card>
        )}

        {step === 2 && (
          <Card className="space-y-4">
            <h2 className="text-lg font-bold">Step 2: Add Medicines (Draft)</h2>

            <div className="p-4 rounded-xl bg-warm-100 dark:bg-neutral-900 border border-dashed border-warm-400 text-center space-y-2">
              <p className="text-sm font-bold">📷 Upload Prescription Photo (AI Extraction)</p>
              <input
                type="file"
                accept="image/*"
                onChange={handleExtractPrescription}
                className="text-sm"
              />
            </div>

            <div className="text-center text-xs font-bold text-neutral-500">— OR ADD MANUALLY —</div>

            <form onSubmit={handleAddManualMed} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Medicine name"
                  value={manualMed.name}
                  onChange={(e) => setManualMed({ ...manualMed, name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm"
                />
                <input
                  type="text"
                  placeholder="Strength (500mg)"
                  value={manualMed.strength}
                  onChange={(e) => setManualMed({ ...manualMed, strength: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Dose (1 tablet)"
                  value={manualMed.dose}
                  onChange={(e) => setManualMed({ ...manualMed, dose: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm"
                />
                <select
                  value={manualMed.food_rule}
                  onChange={(e) => setManualMed({ ...manualMed, food_rule: e.target.value })}
                  aria-label="Food rule"
                  className="px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm"
                >
                  <option value="after_food">After food</option>
                  <option value="before_food">Before food</option>
                  <option value="with_food">With food</option>
                  <option value="any">Anytime</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-xs font-semibold text-neutral-500 mr-1">Quick slots:</span>
                {[
                  { label: '🌅 08:00', slot: '08:00' },
                  { label: '☀️ 14:00', slot: '14:00' },
                  { label: '🌙 20:00', slot: '20:00' },
                ].map((preset) => {
                  const active = manualMed.slots.includes(preset.slot);
                  return (
                    <button
                      key={preset.slot}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? manualMed.slots.filter((s) => s !== preset.slot)
                          : [...manualMed.slots, preset.slot].sort();
                        setManualMed({ ...manualMed, slots: next.length ? next : ['08:00'] });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        active
                          ? 'bg-warm-500 text-white border-warm-600'
                          : 'bg-white dark:bg-neutral-800 border-warm-300 dark:border-neutral-600'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-neutral-800 text-white font-semibold rounded-xl text-sm"
              >
                + Add to Draft List ({draftMeds.length})
              </button>
            </form>

            {draftMeds.length > 0 && (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full py-2.5 bg-warm-500 text-white font-bold rounded-xl"
              >
                Review &amp; Confirm ({draftMeds.length} medicines) →
              </button>
            )}
          </Card>
        )}

        {step === 3 && (
          <Card className="space-y-4">
            <h2 className="text-lg font-bold">Step 3: Review &amp; Confirm</h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Nothing goes live until you confirm below. Edit any extracted fields if needed:
            </p>
            <div className="space-y-2.5">
              {draftMeds.map((m, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-warm-50 dark:bg-neutral-900 border border-warm-200 dark:border-neutral-700 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => {
                        const copy = [...draftMeds];
                        copy[idx].name = e.target.value;
                        setDraftMeds(copy);
                      }}
                      className="px-2 py-1 rounded-lg border text-sm font-bold bg-white dark:bg-neutral-800"
                    />
                    <input
                      type="text"
                      value={m.strength}
                      onChange={(e) => {
                        const copy = [...draftMeds];
                        copy[idx].strength = e.target.value;
                        setDraftMeds(copy);
                      }}
                      className="px-2 py-1 rounded-lg border text-sm bg-white dark:bg-neutral-800"
                    />
                  </div>
                  <div className="text-xs text-neutral-600 dark:text-neutral-400">
                    Dose: {m.dose} | Slots: {m.slots.join(', ')} | Food: {m.food_rule}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleConfirmMedicines}
              disabled={loading}
              className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl"
            >
              {loading ? 'Activating...' : '✅ Confirm & Activate Schedule'}
            </button>
          </Card>
        )}

        {step === 4 && (
          <Card>
            <h2 className="text-lg font-bold mb-3">Step 4: Add Family Caregiver</h2>
            <form onSubmit={handleAddFamily} className="space-y-3">
              <input
                type="text"
                placeholder="Caregiver name"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900"
              />
              <input
                type="text"
                placeholder="Phone (+91...)"
                value={familyPhone}
                onChange={(e) => setFamilyPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-warm-300 dark:border-neutral-600 bg-white dark:bg-neutral-900"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-warm-500 text-white font-bold rounded-xl"
              >
                Finish Setup →
              </button>
            </form>
          </Card>
        )}

        {step === 5 && (
          <Card className="text-center space-y-4">
            <div className="text-5xl">🎉</div>
            <h2 className="text-xl font-bold">Elder Schedule is Live!</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Share this no-login link with {elderName}:
            </p>
            <div className="p-3 rounded-xl bg-warm-100 dark:bg-neutral-900 font-mono text-sm break-all">
              /elder/{elderToken}
            </div>
            <div className="flex gap-2 justify-center">
              <Link
                to={`/elder/${elderToken}`}
                className="px-4 py-2 bg-warm-500 text-white font-bold rounded-xl"
              >
                Open Elder Screen →
              </Link>
              <Link
                to="/family"
                className="px-4 py-2 bg-neutral-800 text-white font-bold rounded-xl"
              >
                Go to Dashboard
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};
