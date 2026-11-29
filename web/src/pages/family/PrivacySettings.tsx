import React from 'react';

interface PrivacySettingsProps {
  canReadTranscripts: boolean;
  onToggle: (val: boolean) => void;
}

export const PrivacySettings: React.FC<PrivacySettingsProps> = ({ canReadTranscripts, onToggle }) => {
  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-600 dark:text-neutral-400">
        Plain summary of who can see what:
      </p>
      <ul className="text-xs space-y-1 text-warm-900 dark:text-warm-200 list-disc pl-4">
        <li>Family caregivers can see dose adherence (taken/missed/pending) &amp; safety alerts.</li>
        <li>Voice transcripts are only visible if enabled below.</li>
        <li>No data leaves this local device when running in default offline mode.</li>
      </ul>

      <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-warm-50 dark:bg-neutral-900/50 border border-warm-200 dark:border-neutral-700 cursor-pointer">
        <span className="text-sm font-semibold">Family can read voice transcripts</span>
        <input
          type="checkbox"
          checked={canReadTranscripts}
          onChange={(e) => onToggle(e.target.checked)}
          className="w-5 h-5 accent-warm-500"
        />
      </label>
    </div>
  );
};
