import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Scale,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { LifestyleDnaRadar } from './LifestyleDnaRadar';
import type {
  AiExplanation,
  RecommendationItem,
  UserWithProfile,
} from '../types';

interface Props {
  activeUser: UserWithProfile;
  recommendations: RecommendationItem[];
  selectedCandidateId: number | null;
  onSelectCandidate: (id: number) => void;
  getIdToken: () => Promise<string | null>;
  initialSubTab?: 'compare' | 'assistant' | 'agreement';
}

const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-500';

export const CompareAndAiLab: React.FC<Props> = ({
  activeUser,
  recommendations,
  selectedCandidateId,
  onSelectCandidate,
  getIdToken,
  initialSubTab = 'compare',
}) => {
  const [subTab, setSubTab] = useState<'compare' | 'assistant' | 'agreement'>(initialSubTab);

  const selectedItem =
    recommendations.find((r) => r.candidate.id === selectedCandidateId) ||
    recommendations[0] ||
    null;

  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState<AiExplanation | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);

  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<
    { role: 'user' | 'assistant'; text: string }[]
  >([
    {
      role: 'assistant',
      text: 'Ask me about your top roommate matches, potential sleep or cleanliness trade-offs, fair rent splitting, or which neighborhood aligns best with your Lifestyle DNA.',
    },
  ]);
  const [askingAi, setAskingAi] = useState(false);

  const [rentTotal, setRentTotal] = useState(38000);
  const [rentSplit, setRentSplit] = useState('50/50 Equal Split');
  const [quietHours, setQuietHours] = useState(activeUser.profile.quietHours || '22:30 - 07:00');
  const [guestPolicy, setGuestPolicy] = useState('24-hour advance notice; max 2 consecutive nights');
  const [cleaningRotation, setCleaningRotation] = useState('Weekly kitchen & bath rotation + bi-weekly deep clean');
  const [specialClauses, setSpecialClauses] = useState('No indoor smoking; shared utility bills settled by 5th of each month.');
  const [generatingAgreement, setGeneratingAgreement] = useState(false);
  const [agreementMd, setAgreementMd] = useState<string | null>(null);
  const [agreementTitle, setAgreementTitle] = useState<string>('');
  const [agreementError, setAgreementError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleExplain = async () => {
    if (!selectedItem) return;
    setExplaining(true);
    setExplainError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/explain-match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          candidateId: selectedItem.candidate.id,
          referenceUid: activeUser.uid,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to explain match');
      setExplanation(data.explanation);
    } catch (err: any) {
      setExplainError(err.message || 'Unable to generate AI explanation.');
    } finally {
      setExplaining(false);
    }
  };

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatInput.trim();
    if (!q || askingAi) return;
    setChatHistory((prev) => [...prev, { role: 'user', text: q }]);
    setChatInput('');
    setAskingAi(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: q,
          referenceUid: activeUser.uid,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant unavailable');
      setChatHistory((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err: any) {
      setChatHistory((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message || 'Could not reach AI Assistant.'}` },
      ]);
    } finally {
      setAskingAi(false);
    }
  };

  const handleGenerateAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingAgreement(true);
    setAgreementError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/agreement', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          partnerUserId: selectedItem?.candidate.id,
          referenceUid: activeUser.uid,
          monthlyRentTotal: rentTotal,
          rentSplitRatio: rentSplit,
          quietHours,
          guestPolicy,
          cleaningRotation,
          specialClauses,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate agreement');
      setAgreementTitle(data.title);
      setAgreementMd(data.contentMarkdown);
    } catch (err: any) {
      setAgreementError(err.message || 'Unable to generate agreement.');
    } finally {
      setGeneratingAgreement(false);
    }
  };

  const copyAgreement = () => {
    if (!agreementMd) return;
    navigator.clipboard.writeText(agreementMd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadAgreement = () => {
    if (!agreementMd) return;
    const blob = new Blob([agreementMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartroom-co-living-agreement.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Explainable AI &amp; Decision Lab
          </p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Compare, Forecast Conflicts &amp; Draft Agreements
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('compare')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'compare'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Roommate Comparison &amp; XAI
          </button>
          <button
            type="button"
            onClick={() => setSubTab('assistant')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'assistant'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            AI Roommate Assistant
          </button>
          <button
            type="button"
            onClick={() => setSubTab('agreement')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'agreement'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Agreement Generator
          </button>
        </div>
      </div>

      {subTab === 'compare' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-sm text-slate-700 dark:text-slate-300">
              Comparing <span className="font-semibold text-slate-900 dark:text-slate-100">{activeUser.fullName}</span> against:
            </div>
            <select
              value={selectedItem?.candidate.id || ''}
              onChange={(e) => {
                onSelectCandidate(Number(e.target.value));
                setExplanation(null);
              }}
              className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg min-w-[260px]"
            >
              {recommendations.map((r) => (
                <option key={r.candidate.id} value={r.candidate.id}>
                  {r.candidate.fullName} · {r.compatibility.overallScore}% Match ({r.candidate.preferredLocality})
                </option>
              ))}
            </select>
          </div>

          {selectedItem ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Lifestyle DNA Overlay
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Overall Score:{' '}
                      <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                        {selectedItem.compatibility.overallScore}%
                      </span>{' '}
                      · Risk:{' '}
                      <span
                        className={`font-mono font-semibold ${
                          selectedItem.compatibility.conflictRiskLevel === 'High'
                            ? 'text-red-700 dark:text-red-400'
                            : selectedItem.compatibility.conflictRiskLevel === 'Moderate'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {selectedItem.compatibility.conflictRiskLevel}
                      </span>
                    </p>
                  </div>
                </div>

                <LifestyleDnaRadar
                  primaryDna={activeUser.profile}
                  primaryLabel={activeUser.fullName}
                  secondaryDna={selectedItem.candidate.profile}
                  secondaryLabel={selectedItem.candidate.fullName}
                  size={280}
                />

                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {Object.entries(selectedItem.compatibility.breakdown).map(([k, val]) => (
                    <div key={k} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="capitalize text-slate-600 dark:text-slate-400">
                          {k === 'workSchedule' ? 'Work Schedule' : k}
                        </span>
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{val}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            val >= 80
                              ? 'bg-teal-700 dark:bg-teal-500'
                              : val >= 60
                              ? 'bg-amber-500'
                              : 'bg-red-600'
                          }`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Scale className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Side-by-Side Habit Matrix
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={handleExplain}
                      disabled={explaining}
                      className="px-3.5 py-1.5 text-xs font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      {explaining ? 'Analyzing with AI...' : 'Explain Match with AI'}
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="text-left font-medium px-5 py-2.5">Dimension</th>
                          <th className="text-left font-medium px-4 py-2.5">{activeUser.fullName}</th>
                          <th className="text-left font-medium px-4 py-2.5">{selectedItem.candidate.fullName}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Sleep / Wake</td>
                          <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">
                            {activeUser.profile.sleepTime} – {activeUser.profile.wakeTime} ({activeUser.profile.chronotype})
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">
                            {selectedItem.candidate.profile.sleepTime} – {selectedItem.candidate.profile.wakeTime} ({selectedItem.candidate.profile.chronotype})
                          </td>
                        </tr>
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Budget Range</td>
                          <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">
                            ₹{activeUser.profile.minBudget.toLocaleString()}–₹{activeUser.profile.maxBudget.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">
                            ₹{selectedItem.candidate.profile.minBudget.toLocaleString()}–₹{selectedItem.candidate.profile.maxBudget.toLocaleString()}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Cleanliness (Bed/Bath/Kitchen)</td>
                          <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">
                            {activeUser.profile.bedroomCleanliness}/{activeUser.profile.bathroomCleanliness}/{activeUser.profile.kitchenCleanliness} out of 5
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">
                            {selectedItem.candidate.profile.bedroomCleanliness}/{selectedItem.candidate.profile.bathroomCleanliness}/{selectedItem.candidate.profile.kitchenCleanliness} out of 5
                          </td>
                        </tr>
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Noise &amp; WFH</td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {activeUser.profile.noiseTolerance} · {activeUser.profile.workFromHome}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {selectedItem.candidate.profile.noiseTolerance} · {selectedItem.candidate.profile.workFromHome}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Smoking / Pets</td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {activeUser.profile.smoking} · {activeUser.profile.pets}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {selectedItem.candidate.profile.smoking} · {selectedItem.candidate.profile.pets}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Guests &amp; Social</td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {activeUser.profile.guestFrequency} · {activeUser.profile.socialType}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {selectedItem.candidate.profile.guestFrequency} · {selectedItem.candidate.profile.socialType}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">Food &amp; Kitchen</td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {activeUser.profile.foodPreference} · {activeUser.profile.cookingFrequency}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                            {selectedItem.candidate.profile.foodPreference} · {selectedItem.candidate.profile.cookingFrequency}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Conflict Risk Predictor */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Conflict Risk Prediction
                      </h3>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Risk Index: {selectedItem.compatibility.conflictRiskScore}/100 ({selectedItem.compatibility.conflictRiskLevel})
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedItem.compatibility.riskFactors.map((rf, i) => (
                      <div key={i} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{rf.title}</span>
                          <span
                            className={`font-mono font-medium ${
                              rf.severity === 'High'
                                ? 'text-red-700 dark:text-red-400'
                                : rf.severity === 'Moderate'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {rf.severity} Severity · {rf.domain}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">{rf.detail}</p>
                        <p className="text-xs text-teal-800 dark:text-teal-400">
                          Mitigation: {rf.mitigation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {explainError && (
                  <div className="p-4 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-800 dark:text-red-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {explainError}
                  </div>
                )}

                {explanation && (
                  <div className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 rounded-xl p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Explainable AI Assessment
                      </h3>
                      <span className="text-xs font-mono text-teal-700 dark:text-teal-400">
                        {explanation.first30DaysVerdict}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {explanation.executiveSummary}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Why Recommended</div>
                        <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 list-disc pl-4">
                          {explanation.whyRecommended.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Potential Friction</div>
                        <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 list-disc pl-4">
                          {explanation.potentialFrictionScenarios.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 mb-2">House Rules</div>
                        <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 list-disc pl-4">
                          {explanation.recommendedHouseRules.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-center text-sm text-slate-500 dark:text-slate-400">
              No candidates available to compare.
            </div>
          )}
        </div>
      )}

      {subTab === 'assistant' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col h-[540px]">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                SmartRoom AI Advisor
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Context: {activeUser.fullName} · {activeUser.preferredLocality}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {chatHistory.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[78%] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {askingAi && (
              <div className="text-xs text-slate-500 dark:text-slate-400 italic">Thinking...</div>
            )}
          </div>

          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap gap-2">
            {[
              'Who is my lowest-conflict match and why?',
              'Compare Ananya vs Aarav for quiet weekday WFH',
              'How should we split rent if one room has an attached bath?',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setChatInput(preset)}
                className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-2"
              >
                {preset}
              </button>
            ))}
          </div>

          <form onSubmit={handleAskAssistant} className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about roommate compatibility, conflict mitigation, or neighborhoods..."
              className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-500"
            />
            <button
              type="submit"
              disabled={askingAi || !chatInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      )}

      {subTab === 'agreement' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGenerateAgreement}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Roommate Agreement Terms
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Partner Roommate</label>
              <select
                value={selectedItem?.candidate.id || ''}
                onChange={(e) => onSelectCandidate(Number(e.target.value))}
                className={INPUT_CLS}
              >
                {recommendations.map((r) => (
                  <option key={r.candidate.id} value={r.candidate.id}>
                    {r.candidate.fullName} ({r.compatibility.overallScore}% Match)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Total Monthly Apartment Rent (₹)
              </label>
              <input
                type="number"
                value={rentTotal}
                onChange={(e) => setRentTotal(Number(e.target.value))}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Rent &amp; Utilities Split</label>
              <select
                value={rentSplit}
                onChange={(e) => setRentSplit(e.target.value)}
                className={INPUT_CLS}
              >
                <option>50/50 Equal Split</option>
                <option>55/45 Master Bedroom Split</option>
                <option>Proportional by Square Footage</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Quiet Hours</label>
              <input
                type="text"
                value={quietHours}
                onChange={(e) => setQuietHours(e.target.value)}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Guest Policy</label>
              <input
                type="text"
                value={guestPolicy}
                onChange={(e) => setGuestPolicy(e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Cleaning Rotation</label>
              <input
                type="text"
                value={cleaningRotation}
                onChange={(e) => setCleaningRotation(e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Additional Clauses</label>
              <textarea
                rows={2}
                value={specialClauses}
                onChange={(e) => setSpecialClauses(e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            <button
              type="submit"
              disabled={generatingAgreement}
              className="w-full py-2.5 text-sm font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-60"
            >
              {generatingAgreement ? 'Drafting Agreement...' : 'Generate Living Agreement'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 min-h-[460px] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {agreementTitle || 'Generated Co-Living Agreement'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tailored to both roommates’ Lifestyle DNA</p>
              </div>
              {agreementMd && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyAgreement}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={downloadAgreement}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-teal-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export .MD
                  </button>
                </div>
              )}
            </div>

            {agreementError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-sm rounded-lg mb-4">
                {agreementError}
              </div>
            )}

            {agreementMd ? (
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex-1">
                {agreementMd}
              </pre>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400 text-sm px-6">
                <FileText className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
                Configure rent split, quiet hours, and guest rules on the left, then click Generate Living Agreement.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
