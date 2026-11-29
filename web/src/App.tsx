import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { ErrorBoundary } from './design/components/ErrorBoundary';
import { Home } from './pages/Home';
import { ElderScreen } from './pages/elder/ElderScreen';
import { FamilyDashboard } from './pages/family/FamilyDashboard';
import { OnboardingFlow } from './pages/family/OnboardingFlow';

export function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/elder/:token" element={<ElderScreen />} />
        <Route path="/family" element={<FamilyDashboard />} />
        <Route path="/family/onboard" element={<OnboardingFlow />} />
      </Routes>
    </ErrorBoundary>
  );
}

export default App;
