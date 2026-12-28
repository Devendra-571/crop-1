import React, { useMemo, useState } from 'react';
import { Building2, MapPin, Plus, X } from 'lucide-react';
import type { EnrichedProperty, UserWithProfile } from '../types';

interface Props {
  activeUser: UserWithProfile;
  properties: EnrichedProperty[];
  roommates: UserWithProfile[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onPropertyAdded: () => void;
  getIdToken: () => Promise<string | null>;
}

const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg';

export const PropertiesLocationView: React.FC<Props> = ({
  activeUser,
  properties,
  roommates,
  isSignedIn,
  onSignIn,
  onPropertyAdded,
  getIdToken,
}) => {
  const [cityFilter, setCityFilter] = useState('All');
  const [selectedPropId, setSelectedPropId] = useState<number | null>(properties[0]?.id ?? null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [newProp, setNewProp] = useState({
    title: '',
    city: 'Bengaluru',
    locality: 'Indiranagar',
    address: '',
    monthlyRent: 18500,
    deposit: 50000,
    utilitiesMonthly: 2200,
    roomType: 'Private room',
    furnishing: 'Semi-furnished',
    attachedBathroom: true,
    balcony: true,
    nearbyTechParks: 'Indiranagar Metro · Embassy GolfLinks',
  });

  const filtered = useMemo(
    () =>
      properties.filter((p) =>
        cityFilter === 'All' ? true : p.city.toLowerCase() === cityFilter.toLowerCase()
      ),
    [properties, cityFilter]
  );

  const mapItems = useMemo(() => {
    const cityProps = filtered;
    const cityUsers = roommates.filter((u) =>
      cityFilter === 'All' ? u.city === activeUser.city : u.city === cityFilter
    );
    const lats = [
      ...(activeUser.latitude ? [activeUser.latitude] : []),
      ...cityProps.map((p) => p.latitude),
      ...cityUsers.map((u) => u.latitude || 12.97),
    ];
    const lons = [
      ...(activeUser.longitude ? [activeUser.longitude] : []),
      ...cityProps.map((p) => p.longitude),
      ...cityUsers.map((u) => u.longitude || 77.64),
    ];

    const minLat = Math.min(...lats, 12.90) - 0.015;
    const maxLat = Math.max(...lats, 12.99) + 0.015;
    const minLon = Math.min(...lons, 77.60) - 0.015;
    const maxLon = Math.max(...lons, 77.66) + 0.015;

    const project = (lat: number, lon: number) => ({
      x: 40 + ((lon - minLon) / Math.max(0.01, maxLon - minLon)) * 420,
      y: 260 - ((lat - minLat) / Math.max(0.01, maxLat - minLat)) * 220,
    });

    return { cityProps, cityUsers, project };
  }, [filtered, roommates, activeUser, cityFilter]);

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSubmitting(true);
    setFormErr(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/properties', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newProp),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add listing');
      setShowAddModal(false);
      setNewProp((prev) => ({ ...prev, title: '', address: '' }));
      onPropertyAdded();
    } catch (err: any) {
      setFormErr(err.message || 'Unable to list property');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Property Matching &amp; Location Intelligence
          </p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Apartments &amp; Commute Proximity
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Ranked by rent ceiling (₹{activeUser.profile.maxRent.toLocaleString()}/mo), room type ({activeUser.profile.roomPreference}), and Haversine distance from {activeUser.preferredLocality}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-lg">
            {['All', 'Bengaluru', 'Mumbai'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCityFilter(c)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  cityFilter === c
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => (isSignedIn ? setShowAddModal(true) : onSignIn())}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            List a Room
          </button>
        </div>
      </div>

      {/* Interactive Spatial Map + Selected Property Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Spatial Proximity Map ({cityFilter === 'All' ? activeUser.city : cityFilter})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Teal markers show apartments · Slate dots show verified roommates · Dashed ring shows 5km hub radius
              </p>
            </div>
          </div>

          <div className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <svg viewBox="0 0 500 300" className="w-full h-full min-h-[260px]">
              {[60, 120, 180, 240].map((y) => (
                <line key={`hy-${y}`} x1={0} y1={y} x2={500} y2={y} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth={0.8} />
              ))}
              {[100, 200, 300, 400].map((x) => (
                <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={300} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth={0.8} />
              ))}

              {activeUser.latitude && activeUser.longitude && (
                (() => {
                  const hub = mapItems.project(activeUser.latitude, activeUser.longitude);
                  return (
                    <g>
                      <circle
                        cx={hub.x}
                        cy={hub.y}
                        r={62}
                        className="fill-teal-700/10 dark:fill-teal-400/10 stroke-teal-700 dark:stroke-teal-400"
                        strokeDasharray="4 4"
                        strokeWidth={1}
                      />
                      <circle cx={hub.x} cy={hub.y} r={5} className="fill-slate-900 dark:fill-white" />
                      <text x={hub.x + 8} y={hub.y - 6} className="fill-slate-900 dark:fill-slate-100 text-[10px] font-semibold">
                        You ({activeUser.preferredLocality})
                      </text>
                    </g>
                  );
                })()
              )}

              {mapItems.cityUsers.map((u) => {
                if (!u.latitude || !u.longitude || u.id === activeUser.id) return null;
                const pt = mapItems.project(u.latitude, u.longitude);
                return (
                  <g key={`u-${u.id}`}>
                    <circle cx={pt.x} cy={pt.y} r={4} className="fill-slate-500 dark:fill-slate-400" />
                    <text x={pt.x + 6} y={pt.y + 3} className="fill-slate-600 dark:fill-slate-400 text-[9px]">
                      {u.fullName.split(' ')[0]}
                    </text>
                  </g>
                );
              })}

              {mapItems.cityProps.map((prop) => {
                const pt = mapItems.project(prop.latitude, prop.longitude);
                const isSelected = prop.id === selectedPropId;
                return (
                  <g
                    key={`p-${prop.id}`}
                    className="cursor-pointer"
                    onClick={() => setSelectedPropId(prop.id)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 9 : 7}
                      fill={isSelected ? '#0f766e' : '#14b8a6'}
                      className="stroke-white dark:stroke-slate-950"
                      strokeWidth={2}
                    />
                    <text
                      x={pt.x + 10}
                      y={pt.y + 3}
                      className="fill-slate-900 dark:fill-slate-100 text-[10px] font-mono font-medium"
                    >
                      ₹{(prop.monthlyRent / 1000).toFixed(1)}k · {prop.locality}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          {(() => {
            const activeProp = filtered.find((p) => p.id === selectedPropId) || filtered[0];
            if (!activeProp) {
              return (
                <div className="text-sm text-slate-500 dark:text-slate-400 my-auto text-center">
                  No properties match the selected city filter.
                </div>
              );
            }
            return (
              <>
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span>{activeProp.locality} · {activeProp.city}</span>
                    <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {activeProp.matchScore}% Fit
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activeProp.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{activeProp.address}</p>

                  <div className="mt-4 rounded-lg overflow-hidden aspect-[16/9] bg-slate-100 dark:bg-slate-800">
                    {activeProp.imageUrl ? (
                      <img
                        src={activeProp.imageUrl}
                        alt={activeProp.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Building2 className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Monthly Rent</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      ₹{activeProp.monthlyRent.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Total w/ Utils</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      ₹{activeProp.totalMonthlyCost.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Distance</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      {activeProp.distanceKm !== null ? `${activeProp.distanceKm} km` : 'In City'}
                    </div>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Property Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((prop) => (
          <div
            key={prop.id}
            onClick={() => setSelectedPropId(prop.id)}
            className={`bg-white dark:bg-slate-900 border rounded-xl overflow-hidden cursor-pointer transition-colors ${
              prop.id === selectedPropId
                ? 'border-teal-700 dark:border-teal-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
              {prop.imageUrl ? (
                <img
                  src={prop.imageUrl}
                  alt={prop.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <Building2 className="w-8 h-8" />
                </div>
              )}
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {prop.locality}, {prop.city}
                </span>
                <span
                  className={`font-mono font-medium ${
                    prop.rentAffordabilityStatus === 'Within Budget'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : prop.rentAffordabilityStatus === 'Stretch'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {prop.rentAffordabilityStatus}
                </span>
              </div>

              <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                {prop.title}
              </h4>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {prop.roomType} · {prop.furnishing} · {prop.attachedBathroom ? 'Attached Bath' : 'Shared Bath'}
              </p>

              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">{prop.nearbyTechParks}</p>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                    ₹{prop.monthlyRent.toLocaleString()}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">/mo · Deposit ₹{(prop.deposit / 1000).toFixed(0)}k</span>
                </div>
                <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                  {prop.matchScore}% Match
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Property Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">List a Room or Shared Apartment</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formErr && (
              <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs rounded-lg">
                {formErr}
              </div>
            )}

            <form onSubmit={handleCreateProperty} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Listing Title</label>
                <input
                  required
                  type="text"
                  value={newProp.title}
                  onChange={(e) => setNewProp({ ...newProp, title: e.target.value })}
                  placeholder="e.g. Indiranagar 12th Main Sunny Private Room"
                  className={INPUT_CLS}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">City</label>
                  <select
                    value={newProp.city}
                    onChange={(e) => setNewProp({ ...newProp, city: e.target.value })}
                    className={INPUT_CLS}
                  >
                    <option>Bengaluru</option>
                    <option>Mumbai</option>
                    <option>Pune</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Locality</label>
                  <input
                    required
                    type="text"
                    value={newProp.locality}
                    onChange={(e) => setNewProp({ ...newProp, locality: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Rent (₹/mo)</label>
                  <input
                    required
                    type="number"
                    value={newProp.monthlyRent}
                    onChange={(e) => setNewProp({ ...newProp, monthlyRent: Number(e.target.value) })}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Deposit (₹)</label>
                  <input
                    required
                    type="number"
                    value={newProp.deposit}
                    onChange={(e) => setNewProp({ ...newProp, deposit: Number(e.target.value) })}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Utilities (₹)</label>
                  <input
                    required
                    type="number"
                    value={newProp.utilitiesMonthly}
                    onChange={(e) => setNewProp({ ...newProp, utilitiesMonthly: Number(e.target.value) })}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nearby Transit &amp; Hubs</label>
                <input
                  type="text"
                  value={newProp.nearbyTechParks}
                  onChange={(e) => setNewProp({ ...newProp, nearbyTechParks: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-60"
                >
                  {submitting ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
