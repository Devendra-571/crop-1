import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { computeLifestyleDNA } from '../lib/compatibility';
import { LifestyleDnaRadar } from './LifestyleDnaRadar';
import type { UserWithProfile } from '../types';

interface Props {
  activeUser: UserWithProfile;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSaved: (updated: UserWithProfile) => void;
  getIdToken: () => Promise<string | null>;
}

const SECTIONS = [
  'Personal & Location',
  'Financial & Rent',
  'Sleep & Quiet Hours',
  'Cleanliness (1–5)',
  'Noise & Food',
  'Lifestyle & Social',
  'Work & Room Prefs',
] as const;

const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-500';

export const SmartProfileWizard: React.FC<Props> = ({
  activeUser,
  isSignedIn,
  onSignIn,
  onSaved,
  getIdToken,
}) => {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    fullName: activeUser.fullName || '',
    phone: '',
    age: activeUser.age || 25,
    gender: activeUser.gender || 'Male',
    occupation: activeUser.occupation || 'Software Engineer',
    workType: activeUser.workType || 'Working Professional',
    companyOrCollege: activeUser.companyOrCollege || '',
    city: activeUser.city || 'Bengaluru',
    preferredLocality: activeUser.preferredLocality || 'Indiranagar',
    bio: activeUser.bio || '',
    ...activeUser.profile,
  });

  const liveDna = useMemo(() => computeLifestyleDNA(form), [form]);

  const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatusMsg(null);
  };

  const handleSave = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save profile');
      }
      onSaved({
        ...activeUser,
        ...data.user,
        profile: data.profile,
      });
      setStatusMsg({
        type: 'ok',
        text: 'Smart Profile saved and 12-dimension Lifestyle DNA recalculated.',
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'err',
        text: err.message || 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400 tracking-wide">
            Smart Profile &amp; Lifestyle DNA Builder
          </p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Calibrate your living preferences
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Every preference below feeds directly into your 12-axis Lifestyle DNA vector,
            compatibility rankings, and conflict-risk predictions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-sm font-medium text-teal-700 dark:text-teal-400 border border-teal-700 dark:border-teal-500 rounded-lg hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors whitespace-nowrap shrink-0"
            >
              Sign in to Save Profile
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving DNA...' : 'Save & Recalculate DNA'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Stepper tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {SECTIONS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              step === idx
                ? 'bg-slate-900 dark:bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            0{idx + 1}. {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          {step === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setField('fullName', e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Age</label>
                <input
                  type="number"
                  min={18}
                  max={65}
                  value={form.age}
                  onChange={(e) => setField('age', Number(e.target.value))}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Occupation</label>
                <input
                  type="text"
                  value={form.occupation}
                  onChange={(e) => setField('occupation', e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Profile Type</label>
                <select
                  value={form.workType}
                  onChange={(e) => setField('workType', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Working Professional</option>
                  <option>Student</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Company or College</label>
                <input
                  type="text"
                  value={form.companyOrCollege}
                  onChange={(e) => setField('companyOrCollege', e.target.value)}
                  placeholder="e.g. Razorpay, IIIT-B"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">City</label>
                <select
                  value={form.city}
                  onChange={(e) => setField('city', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Bengaluru</option>
                  <option>Mumbai</option>
                  <option>Pune</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Preferred Locality</label>
                <select
                  value={form.preferredLocality}
                  onChange={(e) => setField('preferredLocality', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Indiranagar</option>
                  <option>Koramangala</option>
                  <option>HSR Layout</option>
                  <option>Whitefield</option>
                  <option>Powai</option>
                  <option>Bandra West</option>
                  <option>Kothrud</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Living Bio</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setField('bio', e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Minimum Budget (₹/mo)</label>
                <input
                  type="number"
                  step={500}
                  value={form.minBudget}
                  onChange={(e) => setField('minBudget', Number(e.target.value))}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Maximum Budget (₹/mo)</label>
                <input
                  type="number"
                  step={500}
                  value={form.maxBudget}
                  onChange={(e) => setField('maxBudget', Number(e.target.value))}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Max Rent Ceiling (₹/mo)</label>
                <input
                  type="number"
                  step={500}
                  value={form.maxRent}
                  onChange={(e) => setField('maxRent', Number(e.target.value))}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Deposit Budget (₹)</label>
                <input
                  type="number"
                  step={5000}
                  value={form.depositBudget}
                  onChange={(e) => setField('depositBudget', Number(e.target.value))}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Utilities Budget (₹/mo)</label>
                <input
                  type="number"
                  step={250}
                  value={form.utilitiesBudget}
                  onChange={(e) => setField('utilitiesBudget', Number(e.target.value))}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Rent-Sharing Preference</label>
                <select
                  value={form.rentSharingPref}
                  onChange={(e) => setField('rentSharingPref', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>50/50 Equal Split</option>
                  <option>Proportional by Room Size</option>
                  <option>Proportional with Attached Bath Premium</option>
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Typical Sleep Time</label>
                <input
                  type="time"
                  value={form.sleepTime}
                  onChange={(e) => setField('sleepTime', e.target.value)}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Typical Wake Time</label>
                <input
                  type="time"
                  value={form.wakeTime}
                  onChange={(e) => setField('wakeTime', e.target.value)}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Chronotype</label>
                <select
                  value={form.chronotype}
                  onChange={(e) => setField('chronotype', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Early Bird</option>
                  <option>Flexible</option>
                  <option>Night Owl</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Preferred Quiet Hours</label>
                <input
                  type="text"
                  value={form.quietHours}
                  onChange={(e) => setField('quietHours', e.target.value)}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              {(
                [
                  ['bedroomCleanliness', 'Bedroom Cleanliness'],
                  ['bathroomCleanliness', 'Bathroom Cleanliness'],
                  ['kitchenCleanliness', 'Kitchen Cleanliness'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
                    <span className="font-mono text-teal-700 dark:text-teal-400 font-semibold">{form[key]} / 5</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={form[key]}
                    onChange={(e) => setField(key, Number(e.target.value))}
                    className="w-full accent-teal-700 dark:accent-teal-400"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500">
                    <span>1 · Very untidy</span>
                    <span>3 · Average</span>
                    <span>5 · Extremely clean</span>
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Cleaning Frequency</label>
                  <select
                    value={form.cleaningFrequency}
                    onChange={(e) => setField('cleaningFrequency', e.target.value)}
                    className={INPUT_CLS}
                  >
                    <option>Daily</option>
                    <option>Twice a week</option>
                    <option>Weekly</option>
                    <option>Bi-weekly Maid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Organization Style</label>
                  <select
                    value={form.organizationPref}
                    onChange={(e) => setField('organizationPref', e.target.value)}
                    className={INPUT_CLS}
                  >
                    <option>Minimalist &amp; Structured</option>
                    <option>Structured</option>
                    <option>Moderate</option>
                    <option>Relaxed</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Noise Tolerance</label>
                <select
                  value={form.noiseTolerance}
                  onChange={(e) => setField('noiseTolerance', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Very quiet</option>
                  <option>Quiet</option>
                  <option>Moderate</option>
                  <option>High noise tolerance</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Food Preference</label>
                <select
                  value={form.foodPreference}
                  onChange={(e) => setField('foodPreference', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Vegetarian</option>
                  <option>Non-vegetarian</option>
                  <option>Vegan</option>
                  <option>No preference</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Cooking Frequency</label>
                <select
                  value={form.cookingFrequency}
                  onChange={(e) => setField('cookingFrequency', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Daily</option>
                  <option>Occasional</option>
                  <option>Never</option>
                </select>
              </div>
              <div className="flex items-center gap-3 pt-6">
                <input
                  id="sharedCooking"
                  type="checkbox"
                  checked={form.sharedCooking}
                  onChange={(e) => setField('sharedCooking', e.target.checked)}
                  className="h-4 w-4 accent-teal-700 dark:accent-teal-400"
                />
                <label htmlFor="sharedCooking" className="text-sm text-slate-700 dark:text-slate-300">
                  Open to shared groceries &amp; cooking
                </label>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Smoking</label>
                <select
                  value={form.smoking}
                  onChange={(e) => setField('smoking', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Never</option>
                  <option>Occasional</option>
                  <option>Regular</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Drinking</label>
                <select
                  value={form.drinking}
                  onChange={(e) => setField('drinking', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Never</option>
                  <option>Social</option>
                  <option>Regular</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Pets</label>
                <select
                  value={form.pets}
                  onChange={(e) => setField('pets', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>No Pets / Allergic</option>
                  <option>None</option>
                  <option>Pet Friendly</option>
                  <option>Has Pet</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Social Temperament</label>
                <select
                  value={form.socialType}
                  onChange={(e) => setField('socialType', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Introvert</option>
                  <option>Ambivert</option>
                  <option>Extrovert</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Guest Frequency</label>
                <select
                  value={form.guestFrequency}
                  onChange={(e) => setField('guestFrequency', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Never</option>
                  <option>Rarely</option>
                  <option>Weekends</option>
                  <option>Often</option>
                </select>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Privacy Preference</span>
                  <span className="font-mono text-teal-700 dark:text-teal-400 font-semibold">{form.privacyPreference} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={form.privacyPreference}
                  onChange={(e) => setField('privacyPreference', Number(e.target.value))}
                  className="w-full accent-teal-700 dark:accent-teal-400"
                />
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Work / Study Schedule</label>
                <select
                  value={form.workSchedule}
                  onChange={(e) => setField('workSchedule', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Day Shift (9am-6pm)</option>
                  <option>Day Shift (10am-7pm)</option>
                  <option>Flexible Tech Hours</option>
                  <option>Night Shift</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Work From Home Mode</label>
                <select
                  value={form.workFromHome}
                  onChange={(e) => setField('workFromHome', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>On-site</option>
                  <option>Hybrid</option>
                  <option>Full-time WFH</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Room Preference</label>
                <select
                  value={form.roomPreference}
                  onChange={(e) => setField('roomPreference', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Private room</option>
                  <option>Shared room</option>
                  <option>Either</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Furnishing</label>
                <select
                  value={form.furnishing}
                  onChange={(e) => setField('furnishing', e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Furnished</option>
                  <option>Semi-furnished</option>
                  <option>Unfurnished</option>
                </select>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <input
                  id="attachedBath"
                  type="checkbox"
                  checked={form.attachedBathroom}
                  onChange={(e) => setField('attachedBathroom', e.target.checked)}
                  className="h-4 w-4 accent-teal-700 dark:accent-teal-400"
                />
                <label htmlFor="attachedBath" className="text-sm text-slate-700 dark:text-slate-300">
                  Require attached bathroom
                </label>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <input
                  id="balconyPref"
                  type="checkbox"
                  checked={form.balcony}
                  onChange={(e) => setField('balcony', e.target.checked)}
                  className="h-4 w-4 accent-teal-700 dark:accent-teal-400"
                />
                <label htmlFor="balconyPref" className="text-sm text-slate-700 dark:text-slate-300">
                  Prefer private or shared balcony
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Step {step + 1} of {SECTIONS.length}
            </span>

            {step < SECTIONS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(SECTIONS.length - 1, s + 1))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-slate-800 border border-transparent dark:border-slate-700 rounded-lg hover:bg-slate-800 dark:hover:bg-slate-700"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500"
              >
                <Check className="w-4 h-4" />
                Finish &amp; Save
              </button>
            )}
          </div>
        </div>

        {/* Live Lifestyle DNA Preview */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Live Lifestyle DNA Vector</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Updates in real time as you adjust preferences</p>
            </div>
          </div>

          <LifestyleDnaRadar primaryDna={liveDna} primaryLabel={form.fullName || 'Your DNA'} size={290} />

          <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Sleep Index</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">{liveDna.dnaSleepScore}/100</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Cleanliness</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">{liveDna.dnaCleanlinessScore}/100</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Privacy</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">{liveDna.dnaPrivacyScore}/100</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Noise Tol.</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">{liveDna.dnaNoiseScore}/100</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Guest Load</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">{liveDna.dnaGuestScore}/100</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Budget Tier</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 text-sm">{liveDna.dnaBudgetScore}/100</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
