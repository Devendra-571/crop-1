import React, { useEffect, useState } from 'react';
import {
  CheckCircle,
  Download,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import type { AnalyticsData, CompatibilityWeights } from '../types';

interface AnalyticsProps {
  analytics: AnalyticsData | null;
}

export const AnalyticsDashboard: React.FC<AnalyticsProps> = ({ analytics }) => {
  if (!analytics) {
    return (
      <div className="p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-500 dark:text-slate-400">
        Loading SQL analytics...
      </div>
    );
  }

  const maxBucket = Math.max(...analytics.scoreBuckets.map((b) => b.count), 1);
  const maxFriction = Math.max(...analytics.domainFriction.map((d) => d.count), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            PostgreSQL Analytics &amp; Power BI Integration
          </p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Platform Compatibility &amp; Market Intelligence
          </h2>
        </div>

        <a
          href="/api/analytics/export.csv"
          download="smartroom_powerbi_lifestyle_dna.csv"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-teal-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <Download className="w-4 h-4" />
          Export Power BI Dataset (CSV)
        </a>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Profiles</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
            {analytics.kpis.totalProfiles}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Listed Properties</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
            {analytics.kpis.totalProperties}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Mean Compatibility</div>
          <div className="text-2xl font-mono font-bold text-teal-700 dark:text-teal-400 mt-1">
            {analytics.kpis.avgCompatibility}%
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Match Acceptance</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
            {analytics.kpis.matchAcceptanceRate}%
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Feedback Accuracy</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
            {analytics.kpis.avgFeedbackRating}/5.0
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pairwise Compatibility Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Across {analytics.kpis.totalPairsAnalyzed} evaluated roommate pairs
            </p>
          </div>
          <div className="space-y-3 pt-2">
            {analytics.scoreBuckets.map((b) => (
              <div key={b.range} className="flex items-center gap-3 text-xs">
                <span className="w-16 font-mono text-slate-600 dark:text-slate-400">{b.range}</span>
                <div className="flex-1 h-5 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                  <div
                    className="h-full bg-teal-700 dark:bg-teal-500 rounded transition-all"
                    style={{ width: `${(b.count / maxBucket) * 100}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {b.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Top Conflict Risk Triggers
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Low: {analytics.riskCounts.Low} · Moderate: {analytics.riskCounts.Moderate} · High: {analytics.riskCounts.High}
              </p>
            </div>
          </div>
          <div className="space-y-3 pt-2">
            {analytics.domainFriction.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400">No moderate/high friction triggers detected.</div>
            ) : (
              analytics.domainFriction.map((d) => (
                <div key={d.domain} className="flex items-center gap-3 text-xs">
                  <span className="w-28 text-slate-700 dark:text-slate-300 truncate">{d.domain}</span>
                  <div className="flex-1 h-5 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-amber-600 dark:bg-amber-500 rounded"
                      style={{ width: `${(d.count / maxFriction) * 100}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {d.count}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* City Supply vs Demand Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            City Demand, Supply &amp; Rent Alignment
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">Live PostgreSQL Aggregation</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left font-medium px-6 py-3">City</th>
                <th className="text-right font-medium px-6 py-3">Active Seekers</th>
                <th className="text-right font-medium px-6 py-3">Properties</th>
                <th className="text-right font-medium px-6 py-3">Avg Max Budget</th>
                <th className="text-right font-medium px-6 py-3">Avg Listed Rent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {analytics.cityMetrics.map((m) => (
                <tr key={m.city} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{m.city}</td>
                  <td className="px-6 py-3 text-right font-mono text-slate-800 dark:text-slate-200">{m.users}</td>
                  <td className="px-6 py-3 text-right font-mono text-slate-800 dark:text-slate-200">{m.properties}</td>
                  <td className="px-6 py-3 text-right font-mono text-slate-800 dark:text-slate-200">
                    {m.avgBudget ? `₹${m.avgBudget.toLocaleString()}` : '—'}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-slate-800 dark:text-slate-200">
                    {m.avgRent ? `₹${m.avgRent.toLocaleString()}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface AdminProps {
  isAdmin: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  getIdToken: () => Promise<string | null>;
  onWeightsUpdated: () => void;
}

export const AdminConsole: React.FC<AdminProps> = ({
  isAdmin,
  isSignedIn,
  onSignIn,
  getIdToken,
  onWeightsUpdated,
}) => {
  const [loading, setLoading] = useState(false);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [weights, setWeights] = useState<CompatibilityWeights>({
    sleep: 0.18,
    cleanliness: 0.2,
    noise: 0.14,
    budget: 0.16,
    lifestyle: 0.12,
    social: 0.08,
    location: 0.06,
    workSchedule: 0.06,
  });
  const [minThreshold, setMinThreshold] = useState(55);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const loadAdmin = async () => {
    if (!isSignedIn || !isAdmin) return;
    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setAdminUsers(data.users || []);
        setReports(data.reports || []);
        if (data.settings?.weights) setWeights(data.settings.weights);
        if (data.settings?.minThreshold) setMinThreshold(data.settings.minThreshold);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, [isSignedIn, isAdmin]);

  const handleSaveWeights = async () => {
    setSaveNotice(null);
    const token = await getIdToken();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ weights, minThreshold, enableAiExplanations: true }),
    });
    if (res.ok) {
      setSaveNotice('Compatibility weights updated in PostgreSQL. Recommendations recalculated.');
      onWeightsUpdated();
    }
  };

  const handleToggleVerify = async (userId: number, current: boolean) => {
    const token = await getIdToken();
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isVerified: !current }),
    });
    if (res.ok) loadAdmin();
  };

  const handleToggleActive = async (userId: number, current: boolean) => {
    const token = await getIdToken();
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isActive: !current }),
    });
    if (res.ok) loadAdmin();
  };

  const handleResolveReport = async (reportId: number, status: 'resolved' | 'dismissed') => {
    const token = await getIdToken();
    const res = await fetch(`/api/admin/reports/${reportId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadAdmin();
  };

  if (!isSignedIn || !isAdmin) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
        <ShieldCheck className="w-8 h-8 text-teal-700 dark:text-teal-400 mx-auto" />
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Administrator Access Required</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Sign in with an administrator account to tune live compatibility weights, verify profiles, and moderate safety reports.
        </p>
        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500"
          >
            Sign in with Google
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Platform Governance &amp; Model Tuning</p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">Admin Control Console</h2>
        </div>
        {loading && <span className="text-xs text-slate-500 dark:text-slate-400">Syncing...</span>}
      </div>

      {saveNotice && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm rounded-lg">
          {saveNotice}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Compatibility Engine Weight Calibration
            </h3>
          </div>
          <button
            type="button"
            onClick={handleSaveWeights}
            className="px-4 py-1.5 text-xs font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500"
          >
            Save Weights
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(weights) as (keyof CompatibilityWeights)[]).map((k) => (
            <div key={k} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="capitalize text-slate-700 dark:text-slate-300 font-medium">{k}</span>
                <span className="font-mono text-teal-700 dark:text-teal-400 font-semibold">
                  {Math.round(weights[k] * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={Math.round(weights[k] * 100)}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) / 100 }))
                }
                className="w-full accent-teal-700 dark:accent-teal-400"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Users className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">User Profiles &amp; Verification</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left font-medium px-6 py-2.5">Name</th>
                <th className="text-left font-medium px-4 py-2.5">Email</th>
                <th className="text-left font-medium px-4 py-2.5">City / Hub</th>
                <th className="text-left font-medium px-4 py-2.5">Role</th>
                <th className="text-left font-medium px-4 py-2.5">Verified</th>
                <th className="text-right font-medium px-6 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {adminUsers.map((u) => (
                <tr key={u.id}>
                  <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{u.fullName}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{u.email}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    {u.city} · {u.preferredLocality}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-800 dark:text-slate-200">{u.role}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {u.isVerified ? 'Verified' : 'Unverified'}
                  </td>
                  <td className="px-6 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => handleToggleVerify(u.id, u.isVerified)}
                      className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {u.isVerified ? 'Unverify' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u.id, u.isActive)}
                      className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {u.isActive ? 'Suspend' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Feedback &amp; Safety Queue</h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {reports.map((r) => (
            <div key={r.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {r.kind === 'report' ? 'Safety Report' : 'Match Feedback'} · {r.outcome}
                </div>
                <div className="text-slate-600 dark:text-slate-400 mt-0.5">{r.comment || 'No comment provided'}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-slate-500 dark:text-slate-400">{r.status}</span>
                {r.status === 'open' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, 'resolved')}
                      className="px-2.5 py-1 bg-teal-700 dark:bg-teal-600 text-white rounded"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, 'dismissed')}
                      className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded"
                    >
                      Dismiss
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
