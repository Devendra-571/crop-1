import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  LogOut,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  UserPlus,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import { SmartProfileWizard } from './components/SmartProfileWizard';
import { CompareAndAiLab } from './components/CompareAndAiLab';
import { PropertiesLocationView } from './components/PropertiesLocationView';
import { ConnectionsAndChat } from './components/ConnectionsAndChat';
import { AdminConsole, AnalyticsDashboard } from './components/AnalyticsAndAdmin';
import type {
  AnalyticsData,
  ConnectionItem,
  EnrichedProperty,
  RecommendationItem,
  UserWithProfile,
} from './types';

type ActiveTab =
  | 'discover'
  | 'properties'
  | 'compare'
  | 'connections'
  | 'analytics'
  | 'profile'
  | 'admin';

const AvatarImage: React.FC<{ src?: string | null; name: string }> = ({ src, name }) => {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (!src || failed) {
    return (
      <div className="w-12 h-12 rounded-full bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center text-sm font-semibold shrink-0">
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
    />
  );
};

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [tab, setTab] = useState<ActiveTab>('discover');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [dbRole, setDbRole] = useState<'user' | 'admin'>('user');

  const [activeUser, setActiveUser] = useState<UserWithProfile | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [properties, setProperties] = useState<EnrichedProperty[]>([]);
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(null);
  const [compareSubTab, setCompareSubTab] = useState<'compare' | 'assistant' | 'agreement'>('compare');
  const [referenceUid, setReferenceUid] = useState<string>('seed_aarav');

  const [cityFilter, setCityFilter] = useState('all');
  const [chronotypeFilter, setChronotypeFilter] = useState('all');
  const [smokingFilter, setSmokingFilter] = useState('all');
  const [maxBudgetFilter, setMaxBudgetFilter] = useState<number>(0);

  const [nlQuery, setNlQuery] = useState('');
  const [nlSearching, setNlSearching] = useState(false);
  const [nlSummary, setNlSummary] = useState<string | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);
  const [connectNotice, setConnectNotice] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      if (token) {
        const meRes = await fetch('/api/auth/me', { headers });
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData.user?.role === 'admin') setDbRole('admin');
          else setDbRole('user');
        }
      } else {
        setDbRole('user');
      }

      const params = new URLSearchParams();
      if (!token && referenceUid) params.set('ref', referenceUid);
      if (cityFilter !== 'all') params.set('city', cityFilter);
      if (chronotypeFilter !== 'all') params.set('chronotype', chronotypeFilter);
      if (smokingFilter !== 'all') params.set('smoking', smokingFilter);
      if (maxBudgetFilter > 0) params.set('maxBudget', String(maxBudgetFilter));

      const [recRes, propRes, anaRes] = await Promise.all([
        fetch(`/api/recommendations?${params.toString()}`, { headers }),
        fetch(`/api/properties?${!token ? `ref=${encodeURIComponent(referenceUid)}` : ''}`, { headers }),
        fetch('/api/analytics'),
      ]);

      if (recRes.ok) {
        const recData = await recRes.json();
        setActiveUser(recData.activeUser || null);
        setRecommendations(recData.recommendations || []);
        if (!selectedCandidateId && recData.recommendations?.[0]) {
          setSelectedCandidateId(recData.recommendations[0].candidate.id);
        }
      }
      if (propRes.ok) {
        const propData = await propRes.json();
        setProperties(propData.properties || []);
      }
      if (anaRes.ok) {
        const anaData = await anaRes.json();
        setAnalytics(anaData);
      }

      if (token) {
        const connRes = await fetch('/api/connections', { headers });
        if (connRes.ok) {
          const connData = await connRes.json();
          setConnections(connData.connections || []);
        }
      } else {
        setConnections([]);
      }
    } finally {
      setLoading(false);
    }
  }, [
    getIdToken,
    referenceUid,
    cityFilter,
    chronotypeFilter,
    smokingFilter,
    maxBudgetFilter,
    selectedCandidateId,
  ]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    loadWorkspaceData();
  }, [firebaseUser, loadWorkspaceData]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error('Sign in cancelled or failed:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDbRole('user');
    setConnections([]);
    setTab('discover');
  };

  const handleNlSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = nlQuery.trim();
    if (!q) {
      setNlSummary(null);
      loadWorkspaceData();
      return;
    }
    setNlSearching(true);
    setNlError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/nl-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query: q, referenceUid }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Natural language search failed');
      setRecommendations(data.results || []);
      setNlSummary(
        data.parsedFilters?.interpretation ||
          `Ranked ${data.results?.length || 0} roommates for "${q}"`
      );
    } catch (err: any) {
      setNlError(err.message || 'Unable to run AI search.');
    } finally {
      setNlSearching(false);
    }
  };

  const handleSendConnection = async (candidateId: number, candidateName: string) => {
    if (!firebaseUser) {
      handleSignIn();
      return;
    }
    setConnectNotice(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/connections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          receiverId: candidateId,
          note: 'Interested in exploring shared apartment options based on Lifestyle DNA.',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setConnectNotice(
          data.alreadyExists
            ? `Connection request with ${candidateName} is already active.`
            : `Connection request sent to ${candidateName}.`
        );
        loadWorkspaceData();
      }
    } catch (err) {
      console.error('Connection request error:', err);
    }
  };

  const openCompareFor = (candidateId: number, subTab: 'compare' | 'assistant' | 'agreement' = 'compare') => {
    setSelectedCandidateId(candidateId);
    setCompareSubTab(subTab);
    setTab('compare');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setTab('discover')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap shrink-0 cursor-pointer"
          >
            SmartRoom
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            {(
              [
                ['discover', 'Discover'],
                ['properties', 'Properties'],
                ['compare', 'Compare & AI'],
                ['connections', 'Connections'],
                ['analytics', 'Analytics'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  tab === key
                    ? 'text-slate-900 dark:text-white border-teal-700 dark:border-teal-400'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
            {dbRole === 'admin' && (
              <button
                type="button"
                onClick={() => setTab('admin')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  tab === 'admin'
                    ? 'text-slate-900 dark:text-white border-teal-700 dark:border-teal-400'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {firebaseUser ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-teal-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
                >
                  Lifestyle DNA
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authBusy}
                className="px-4 py-2 text-xs font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
              >
                {authBusy ? 'Signing in...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Secondary Nav */}
        <div className="md:hidden border-t border-slate-100 dark:border-slate-800 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600 dark:text-slate-400">
          {(
            [
              ['discover', 'Discover'],
              ['properties', 'Properties'],
              ['compare', 'Compare & AI'],
              ['connections', 'Connections'],
              ['analytics', 'Analytics'],
              ['profile', 'DNA Profile'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`whitespace-nowrap shrink-0 ${
                tab === key ? 'text-teal-700 dark:text-teal-400 font-semibold' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {tab === 'discover' && (
          <div className="space-y-8">
            {/* Hero 2-Column Split */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      Behavioral Living Intelligence · PostgreSQL &amp; Gemini AI
                    </p>
                    <h1 className="text-3xl lg:text-4xl font-bold text-slate-900 dark:text-white tracking-tight text-balance leading-tight">
                      Find roommates who match how you actually live.
                    </h1>
                    <p className="text-sm lg:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                      SmartRoom converts sleep schedules, cleanliness ratings, acoustic tolerance,
                      budget overlap, and commute radius into a 12-dimension Lifestyle DNA vector
                      with upfront conflict-risk prediction.
                    </p>
                  </div>

                  {/* Natural Language AI Search */}
                  <form onSubmit={handleNlSearch} className="space-y-2.5">
                    <label htmlFor="nl-search" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Natural Language Roommate Search
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="nl-search"
                          type="text"
                          value={nlQuery}
                          onChange={(e) => setNlQuery(e.target.value)}
                          placeholder='Try: "Quiet engineer in Indiranagar under ₹22k who sleeps before 11pm"'
                          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-500"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={nlSearching}
                        className="px-5 py-2.5 text-sm font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {nlSearching ? 'Parsing Intent...' : 'AI Match Search'}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>Examples:</span>
                      {[
                        'Early riser vegetarian in Indiranagar under 24k',
                        'Quiet WFH engineer in Koramangala who never smokes',
                      ].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => setNlQuery(sample)}
                          className="underline decoration-slate-300 dark:decoration-slate-700 underline-offset-2 hover:text-slate-900 dark:hover:text-slate-100 text-left"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                  </form>

                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setTab('profile')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-800 text-white border border-transparent dark:border-slate-700 rounded-lg hover:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      Configure Lifestyle DNA
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('properties')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      <Compass className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      Explore Locality Properties
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 min-h-[260px] bg-slate-100 dark:bg-slate-800">
                  <img
                    src="/src/assets/images/hero_modern_apartment_1795763431586.jpg"
                    alt="Sunlit shared contemporary urban apartment"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Full-width 4-column KPI strip below hero */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Top Match Score</div>
                <div className="text-2xl font-mono font-bold text-teal-700 dark:text-teal-400 mt-1">
                  {recommendations[0] ? `${recommendations[0].compatibility.overallScore}%` : '—'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {recommendations[0]?.candidate.fullName || 'No matches'}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Active Profiles</div>
                <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {analytics?.kpis.totalProfiles ?? recommendations.length + 1}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">12-axis Lifestyle DNA</div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Available Rooms</div>
                <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {properties.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Rent &amp; distance scored</div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Avg Compatibility</div>
                <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {analytics?.kpis.avgCompatibility ?? 78}%
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Across evaluated pairs</div>
              </div>
            </section>

            {/* Filter & Reference Persona Bar */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  Filters:
                </span>

                <select
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All Cities</option>
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Mumbai">Mumbai</option>
                </select>

                <select
                  value={chronotypeFilter}
                  onChange={(e) => setChronotypeFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                >
                  <option value="all">Any Sleep Rhythm</option>
                  <option value="Early Bird">Early Bird</option>
                  <option value="Flexible">Flexible</option>
                  <option value="Night Owl">Night Owl</option>
                </select>

                <select
                  value={smokingFilter}
                  onChange={(e) => setSmokingFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                >
                  <option value="all">Any Smoking Policy</option>
                  <option value="Never">Non-Smoker</option>
                  <option value="Occasional">Occasional</option>
                </select>

                <select
                  value={maxBudgetFilter}
                  onChange={(e) => setMaxBudgetFilter(Number(e.target.value))}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 font-mono"
                >
                  <option value={0}>Any Budget</option>
                  <option value={15000}>Up to ₹15,000</option>
                  <option value={20000}>Up to ₹20,000</option>
                  <option value={25000}>Up to ₹25,000</option>
                </select>
              </div>

              {!firebaseUser && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Matching as:</span>
                  <select
                    value={referenceUid}
                    onChange={(e) => {
                      setReferenceUid(e.target.value);
                      setNlSummary(null);
                    }}
                    className="px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-medium text-slate-800 dark:text-slate-100"
                  >
                    <option value="seed_aarav">Aarav Mehta (Early Bird · Indiranagar)</option>
                    <option value="seed_rohan">Rohan Kulkarni (Night Owl · Koramangala)</option>
                    <option value="seed_meera">Meera Nair (Vegan · HSR Layout)</option>
                  </select>
                </div>
              )}
            </section>

            {nlSummary && (
              <div className="px-4 py-3 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-900 dark:text-teal-200">
                <span>AI Search Interpretation: {nlSummary}</span>
                <button
                  type="button"
                  onClick={() => {
                    setNlQuery('');
                    setNlSummary(null);
                    loadWorkspaceData();
                  }}
                  className="font-medium underline"
                >
                  Reset Search
                </button>
              </div>
            )}

            {nlError && (
              <div className="px-4 py-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-800 dark:text-red-200">
                {nlError}
              </div>
            )}

            {connectNotice && (
              <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200">
                {connectNotice}
              </div>
            )}

            {/* Roommate Recommendations Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Ranked Roommate Matches
                </h2>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {recommendations.length} candidates evaluated
                </span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : recommendations.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    No roommate profiles match your current filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCityFilter('all');
                      setChronotypeFilter('all');
                      setSmokingFilter('all');
                      setMaxBudgetFilter(0);
                      setNlQuery('');
                      setNlSummary(null);
                    }}
                    className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-teal-600 text-white rounded-lg"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recommendations.map(({ candidate, compatibility }) => (
                    <article
                      key={candidate.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <AvatarImage src={candidate.avatarUrl} name={candidate.fullName} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {candidate.fullName}
                                </h3>
                                {candidate.isVerified && (
                                  <CheckCircle2
                                    className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                                    aria-label="Verified profile"
                                  />
                                )}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {candidate.occupation} · {candidate.companyOrCollege}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xl font-mono font-bold text-teal-700 dark:text-teal-400">
                              {compatibility.overallScore}%
                            </div>
                            <div
                              className={`text-[11px] font-mono font-medium ${
                                compatibility.conflictRiskLevel === 'High'
                                  ? 'text-red-700 dark:text-red-400'
                                  : compatibility.conflictRiskLevel === 'Moderate'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {compatibility.conflictRiskLevel} Risk
                            </div>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>
                            {candidate.preferredLocality}, {candidate.city}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            ₹{(candidate.profile.minBudget / 1000).toFixed(0)}k–₹
                            {(candidate.profile.maxBudget / 1000).toFixed(0)}k
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {candidate.profile.chronotype} ({candidate.profile.sleepTime})
                          </span>
                          {compatibility.distanceKm !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{compatibility.distanceKm} km away</span>
                            </>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {candidate.bio}
                        </p>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                          {compatibility.highlights.slice(0, 2).map((h, i) => (
                            <div key={i} className="truncate">
                              • {h}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openCompareFor(candidate.id, 'compare')}
                          className="flex-1 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          Compare &amp; XAI
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendConnection(candidate.id, candidate.fullName)}
                          className="inline-flex items-center justify-center gap-1.5 flex-1 py-2 text-xs font-medium bg-slate-900 dark:bg-teal-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Connect
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'profile' && activeUser && (
          <SmartProfileWizard
            activeUser={activeUser}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            getIdToken={getIdToken}
            onSaved={() => {
              loadWorkspaceData();
            }}
          />
        )}

        {tab === 'compare' && activeUser && (
          <CompareAndAiLab
            activeUser={activeUser}
            recommendations={recommendations}
            selectedCandidateId={selectedCandidateId}
            onSelectCandidate={setSelectedCandidateId}
            getIdToken={getIdToken}
            initialSubTab={compareSubTab}
          />
        )}

        {tab === 'properties' && activeUser && (
          <PropertiesLocationView
            activeUser={activeUser}
            properties={properties}
            roommates={[activeUser, ...recommendations.map((r) => r.candidate)]}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            onPropertyAdded={loadWorkspaceData}
            getIdToken={getIdToken}
          />
        )}

        {tab === 'connections' && activeUser && (
          <ConnectionsAndChat
            activeUser={activeUser}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            connections={connections}
            onRefreshConnections={loadWorkspaceData}
            getIdToken={getIdToken}
          />
        )}

        {tab === 'analytics' && <AnalyticsDashboard analytics={analytics} />}

        {tab === 'admin' && (
          <AdminConsole
            isAdmin={dbRole === 'admin'}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            getIdToken={getIdToken}
            onWeightsUpdated={loadWorkspaceData}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-16">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>SmartRoom · Behavioral Roommate Compatibility &amp; Living Intelligence</span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setTab('discover')} className="hover:text-slate-900 dark:hover:text-slate-100">
              Discover
            </button>
            <button type="button" onClick={() => setTab('properties')} className="hover:text-slate-900 dark:hover:text-slate-100">
              Properties
            </button>
            <button type="button" onClick={() => setTab('analytics')} className="hover:text-slate-900 dark:hover:text-slate-100">
              Analytics &amp; Power BI
            </button>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
              aria-label="Toggle color theme"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
