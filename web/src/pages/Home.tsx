import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../design/components/Card';
import { Disclaimer } from '../design/components/Disclaimer';

export const Home: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-warm-50 dark:bg-neutral-900 text-warm-950 dark:text-warm-100">
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-10 flex flex-col items-center justify-center gap-6">
        <div className="text-center space-y-2">
          <div className="text-6xl">💊</div>
          <h1 className="text-4xl font-extrabold tracking-tight">दवाई याद — Dawai Yaad</h1>
          <p className="text-lg text-warm-800 dark:text-warm-300">
            Voice-first medicine reminder companion for elderly Indians &amp; their families
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
          <Link to="/elder/sharma-ji-demo" className="block group">
            <Card className="h-full hover:border-warm-500 hover:shadow-md transition-all flex flex-col items-center text-center gap-3 p-6">
              <span className="text-5xl">👴</span>
              <h2 className="text-2xl font-bold group-hover:text-warm-600">Elder View (Demo)</h2>
              <p className="text-sm text-warm-800/80 dark:text-warm-300/80">
                Large-text Hindi voice experience for Sharma Ji
              </p>
              <span className="mt-auto inline-block px-4 py-2 bg-warm-500 text-white font-bold rounded-xl">
                Open Elder Screen →
              </span>
            </Card>
          </Link>

          <Link to="/family" className="block group">
            <Card className="h-full hover:border-warm-500 hover:shadow-md transition-all flex flex-col items-center text-center gap-3 p-6">
              <span className="text-5xl">👨‍👩‍👦</span>
              <h2 className="text-2xl font-bold group-hover:text-warm-600">Family Dashboard</h2>
              <p className="text-sm text-warm-800/80 dark:text-warm-300/80">
                Track today&apos;s doses, 7-day adherence, alerts &amp; onboarding
              </p>
              <span className="mt-auto inline-block px-4 py-2 bg-neutral-800 dark:bg-warm-600 text-white font-bold rounded-xl">
                Open Dashboard →
              </span>
            </Card>
          </Link>
        </div>
      </main>
      <Disclaimer lang="hi" />
    </div>
  );
};
