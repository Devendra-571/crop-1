export interface LifestyleDNA {
  dnaSleepScore: number;
  dnaWakeScore: number;
  dnaCleanlinessScore: number;
  dnaNoiseScore: number;
  dnaSocialScore: number;
  dnaPrivacyScore: number;
  dnaGuestScore: number;
  dnaCookingScore: number;
  dnaSmokingScore: number;
  dnaPetScore: number;
  dnaWorkScheduleScore: number;
  dnaBudgetScore: number;
}

export interface LifestyleProfileInput {
  minBudget: number;
  maxBudget: number;
  maxRent: number;
  depositBudget: number;
  utilitiesBudget: number;
  rentSharingPref: string;
  sleepTime: string;
  wakeTime: string;
  sleepDuration: number;
  chronotype: string;
  quietHours: string;
  bedroomCleanliness: number;
  bathroomCleanliness: number;
  kitchenCleanliness: number;
  cleaningFrequency: string;
  organizationPref: string;
  noiseTolerance: string;
  foodPreference: string;
  cookingFrequency: string;
  sharedCooking: boolean;
  kitchenUsage: string;
  smoking: string;
  drinking: string;
  pets: string;
  gaming: string;
  music: string;
  exercise: string;
  parties: string;
  socialType: string;
  privacyPreference: number;
  guestFrequency: string;
  workSchedule: string;
  workFromHome: string;
  roomPreference: string;
  attachedBathroom: boolean;
  balcony: boolean;
  furnishing: string;
}

export interface CompatibilityWeights {
  sleep: number;
  cleanliness: number;
  noise: number;
  budget: number;
  lifestyle: number;
  social: number;
  location: number;
  workSchedule: number;
}

export const DEFAULT_WEIGHTS: CompatibilityWeights = {
  sleep: 0.18,
  cleanliness: 0.20,
  noise: 0.14,
  budget: 0.16,
  lifestyle: 0.12,
  social: 0.08,
  location: 0.06,
  workSchedule: 0.06,
};

export interface RiskFactor {
  domain: string;
  severity: 'Low' | 'Moderate' | 'High';
  title: string;
  detail: string;
  mitigation: string;
}

export interface CompatibilityReport {
  overallScore: number;
  breakdown: {
    sleep: number;
    cleanliness: number;
    noise: number;
    budget: number;
    lifestyle: number;
    social: number;
    location: number;
    workSchedule: number;
  };
  conflictRiskScore: number;
  conflictRiskLevel: 'Low' | 'Moderate' | 'High';
  riskFactors: RiskFactor[];
  highlights: string[];
  distanceKm: number | null;
}

function parseTimeToHours(timeStr: string): number {
  const [hStr, mStr] = (timeStr || '23:00').split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  // Normalize evening/night times onto a continuous 18:00 - 30:00 scale for sleep
  return h + m / 60;
}

function normalizeSleepHour(timeStr: string): number {
  const h = parseTimeToHours(timeStr);
  return h < 12 ? h + 24 : h; // e.g., 01:30 becomes 25.5
}

export function computeLifestyleDNA(p: Partial<LifestyleProfileInput>): LifestyleDNA {
  const sleepHr = normalizeSleepHour(p.sleepTime || '23:00');
  // Earlier sleep (21:00 -> 100, 03:00 -> 10)
  const dnaSleepScore = Math.round(Math.max(5, Math.min(100, ((28 - sleepHr) / 7) * 100)));

  const wakeHr = parseTimeToHours(p.wakeTime || '07:00');
  // Earlier wake (05:30 -> 100, 11:30 -> 10)
  const dnaWakeScore = Math.round(Math.max(5, Math.min(100, ((12 - wakeHr) / 6.5) * 100)));

  const avgClean =
    ((p.bedroomCleanliness ?? 4) +
      (p.bathroomCleanliness ?? 4) +
      (p.kitchenCleanliness ?? 4)) /
    3;
  const dnaCleanlinessScore = Math.round(Math.max(10, Math.min(100, (avgClean / 5) * 100)));

  const noiseMap: Record<string, number> = {
    'Very quiet': 15,
    Quiet: 35,
    Moderate: 65,
    'High noise tolerance': 90,
  };
  const dnaNoiseScore = noiseMap[p.noiseTolerance || 'Quiet'] ?? 40;

  const socialMap: Record<string, number> = {
    Introvert: 25,
    Ambivert: 55,
    Extrovert: 90,
  };
  const dnaSocialScore = socialMap[p.socialType || 'Ambivert'] ?? 55;

  const dnaPrivacyScore = Math.round(Math.max(15, Math.min(100, ((p.privacyPreference ?? 4) / 5) * 100)));

  const guestMap: Record<string, number> = {
    Never: 10,
    Rarely: 30,
    Weekends: 60,
    Often: 90,
  };
  const dnaGuestScore = guestMap[p.guestFrequency || 'Rarely'] ?? 35;

  const cookMap: Record<string, number> = {
    Never: 15,
    Occasional: 45,
    Daily: 85,
  };
  const dnaCookingScore = cookMap[p.cookingFrequency || 'Daily'] ?? 65;

  const smokeMap: Record<string, number> = {
    Never: 0,
    Occasional: 50,
    Regular: 100,
  };
  const dnaSmokingScore = smokeMap[p.smoking || 'Never'] ?? 0;

  const petMap: Record<string, number> = {
    'No Pets / Allergic': 10,
    None: 35,
    'Pet Friendly': 75,
    'Has Pet': 95,
  };
  const dnaPetScore = petMap[p.pets || 'Pet Friendly'] ?? 65;

  const wfhMap: Record<string, number> = {
    'On-site': 25,
    Hybrid: 60,
    'Full-time WFH': 95,
  };
  const dnaWorkScheduleScore = wfhMap[p.workFromHome || 'Hybrid'] ?? 60;

  const maxB = p.maxBudget ?? 22000;
  const dnaBudgetScore = Math.round(Math.max(15, Math.min(100, (maxB / 40000) * 100)));

  return {
    dnaSleepScore,
    dnaWakeScore,
    dnaCleanlinessScore,
    dnaNoiseScore,
    dnaSocialScore,
    dnaPrivacyScore,
    dnaGuestScore,
    dnaCookingScore,
    dnaSmokingScore,
    dnaPetScore,
    dnaWorkScheduleScore,
    dnaBudgetScore,
  };
}

export function haversineDistanceKm(
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null
): number | null {
  if (
    lat1 === null ||
    lat1 === undefined ||
    lon1 === null ||
    lon1 === undefined ||
    lat2 === null ||
    lat2 === undefined ||
    lon2 === null ||
    lon2 === undefined
  ) {
    return null;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface UserWithProfile {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  age?: number | null;
  gender?: string | null;
  occupation?: string | null;
  workType?: string | null;
  companyOrCollege?: string | null;
  city?: string | null;
  preferredLocality?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  avatarUrl?: string | null;
  bio?: string | null;
  isVerified: boolean;
  profile: LifestyleProfileInput & LifestyleDNA;
}

export function computeCompatibility(
  userA: UserWithProfile,
  userB: UserWithProfile,
  weights: CompatibilityWeights = DEFAULT_WEIGHTS
): CompatibilityReport {
  const pA = userA.profile;
  const pB = userB.profile;

  // 1. Sleep Compatibility
  const sleepDiff = Math.abs(normalizeSleepHour(pA.sleepTime) - normalizeSleepHour(pB.sleepTime));
  const wakeDiff = Math.abs(parseTimeToHours(pA.wakeTime) - parseTimeToHours(pB.wakeTime));
  const sleepScore = Math.max(20, Math.round(100 - (sleepDiff * 14 + wakeDiff * 10)));

  // 2. Cleanliness Compatibility
  const avgCleanA = (pA.bedroomCleanliness + pA.bathroomCleanliness + pA.kitchenCleanliness) / 3;
  const avgCleanB = (pB.bedroomCleanliness + pB.bathroomCleanliness + pB.kitchenCleanliness) / 3;
  const cleanDiff = Math.abs(avgCleanA - avgCleanB);
  const cleanlinessScore = Math.max(15, Math.round(100 - cleanDiff * 24));

  // 3. Noise Compatibility
  const noiseDiff = Math.abs(pA.dnaNoiseScore - pB.dnaNoiseScore);
  const noiseScore = Math.max(20, Math.round(100 - noiseDiff * 0.95));

  // 4. Budget Compatibility (interval overlap)
  const overlapMin = Math.max(pA.minBudget, pB.minBudget);
  const overlapMax = Math.min(pA.maxBudget, pB.maxBudget);
  let budgetScore = 50;
  if (overlapMax >= overlapMin) {
    const unionSpan = Math.max(pA.maxBudget, pB.maxBudget) - Math.min(pA.minBudget, pB.minBudget);
    const overlapRatio = unionSpan > 0 ? (overlapMax - overlapMin) / unionSpan : 1;
    budgetScore = Math.round(68 + overlapRatio * 32);
  } else {
    const gap = overlapMin - overlapMax;
    budgetScore = Math.max(15, Math.round(62 - gap / 300));
  }

  // 5. Lifestyle Compatibility (smoking, drinking, pets, food)
  let lifestyleScore = 100;
  const smokeDiff = Math.abs(pA.dnaSmokingScore - pB.dnaSmokingScore);
  if (smokeDiff >= 80) lifestyleScore -= 45;
  else if (smokeDiff >= 40) lifestyleScore -= 22;

  if (
    (pA.pets === 'No Pets / Allergic' && pB.pets === 'Has Pet') ||
    (pB.pets === 'No Pets / Allergic' && pA.pets === 'Has Pet')
  ) {
    lifestyleScore -= 35;
  } else if (Math.abs(pA.dnaPetScore - pB.dnaPetScore) > 45) {
    lifestyleScore -= 12;
  }

  if (
    (pA.foodPreference === 'Vegetarian' || pA.foodPreference === 'Vegan') &&
    pB.foodPreference === 'Non-vegetarian' &&
    (pA.sharedCooking || pB.sharedCooking)
  ) {
    lifestyleScore -= 10;
  }
  if (pA.drinking !== pB.drinking && (pA.drinking === 'Never' || pB.drinking === 'Never')) {
    lifestyleScore -= 10;
  }
  lifestyleScore = Math.max(15, lifestyleScore);

  // 6. Social & Privacy Compatibility
  const socialDiff = Math.abs(pA.dnaSocialScore - pB.dnaSocialScore);
  const guestDiff = Math.abs(pA.dnaGuestScore - pB.dnaGuestScore);
  const privacyDiff = Math.abs(pA.dnaPrivacyScore - pB.dnaPrivacyScore);
  const socialScore = Math.max(
    20,
    Math.round(100 - (socialDiff * 0.4 + guestDiff * 0.45 + privacyDiff * 0.35))
  );

  // 7. Location Compatibility
  const distanceKm = haversineDistanceKm(
    userA.latitude,
    userA.longitude,
    userB.latitude,
    userB.longitude
  );
  let locationScore = 75;
  if (userA.city && userB.city && userA.city.toLowerCase() !== userB.city.toLowerCase()) {
    locationScore = 20;
  } else if (distanceKm !== null) {
    locationScore = Math.max(30, Math.round(100 - distanceKm * 3.5));
  } else if (
    userA.preferredLocality &&
    userB.preferredLocality &&
    userA.preferredLocality.toLowerCase() === userB.preferredLocality.toLowerCase()
  ) {
    locationScore = 98;
  }

  // 8. Work/Study Schedule Compatibility
  const wfhDiff = Math.abs(pA.dnaWorkScheduleScore - pB.dnaWorkScheduleScore);
  const sameShift = pA.workSchedule === pB.workSchedule ? 15 : 0;
  const workScheduleScore = Math.min(100, Math.max(30, Math.round(88 - wfhDiff * 0.45 + sameShift)));

  const totalWeight =
    weights.sleep +
    weights.cleanliness +
    weights.noise +
    weights.budget +
    weights.lifestyle +
    weights.social +
    weights.location +
    weights.workSchedule || 1;

  const overallScore = Math.round(
    (sleepScore * weights.sleep +
      cleanlinessScore * weights.cleanliness +
      noiseScore * weights.noise +
      budgetScore * weights.budget +
      lifestyleScore * weights.lifestyle +
      socialScore * weights.social +
      locationScore * weights.location +
      workScheduleScore * weights.workSchedule) /
      totalWeight
  );

  // Conflict Risk Prediction
  const riskFactors: RiskFactor[] = [];
  let riskPoints = 0;

  if (cleanDiff >= 1.5) {
    riskPoints += 28;
    riskFactors.push({
      domain: 'Cleanliness',
      severity: cleanDiff >= 2.2 ? 'High' : 'Moderate',
      title: `Cleanliness Standard Gap (${avgCleanA.toFixed(1)} vs ${avgCleanB.toFixed(1)}/5)`,
      detail: 'Differing expectations for shared kitchen and bathroom upkeep often trigger friction within the first 30 days.',
      mitigation: 'Agree on a weekly shared-zone cleaning checklist or split a bi-weekly house help service.',
    });
  }

  if (sleepDiff >= 2.0) {
    riskPoints += 24;
    riskFactors.push({
      domain: 'Sleep Schedule',
      severity: sleepDiff >= 3.0 ? 'High' : 'Moderate',
      title: `Chronotype Divergence (${pA.sleepTime} vs ${pB.sleepTime})`,
      detail: `${sleepDiff.toFixed(1)}-hour difference in bedtime can cause late-night kitchen or hallway noise disturbances.`,
      mitigation: `Establish firm quiet hours (${pA.quietHours}) with soft hallway lighting after 22:30.`,
    });
  }

  if (smokeDiff >= 50) {
    riskPoints += 32;
    riskFactors.push({
      domain: 'Lifestyle',
      severity: 'High',
      title: 'Smoking Policy Mismatch',
      detail: 'Non-smoking vs active smoking preferences carry high sensitivity in shared ventilation spaces.',
      mitigation: 'Enforce a strict balcony-only or outdoor smoking clause in the roommate agreement.',
    });
  }

  if (guestDiff >= 45) {
    riskPoints += 20;
    riskFactors.push({
      domain: 'Guests & Privacy',
      severity: guestDiff >= 60 ? 'High' : 'Moderate',
      title: `Guest Frequency Clash (${pA.guestFrequency} vs ${pB.guestFrequency})`,
      detail: 'Divergent visitor expectations impact shared living room availability and privacy.',
      mitigation: 'Set a 24-hour advance notice rule for overnight guests and cap consecutive stays.',
    });
  }

  if (noiseDiff >= 45) {
    riskPoints += 18;
    riskFactors.push({
      domain: 'Noise & WFH',
      severity: 'Moderate',
      title: `Acoustic Tolerance Delta (${pA.noiseTolerance} vs ${pB.noiseTolerance})`,
      detail: 'Calls, music, or gaming audio may interfere during focus hours or rest periods.',
      mitigation: 'Use headphones in shared spaces during work calls and post-quiet-hours.',
    });
  }

  if (budgetScore < 55) {
    riskPoints += 20;
    riskFactors.push({
      domain: 'Financials',
      severity: 'Moderate',
      title: 'Budget Ceiling Divergence',
      detail: `Budget ranges (₹${pA.maxBudget.toLocaleString()} vs ₹${pB.maxBudget.toLocaleString()}) limit overlapping apartment inventory.`,
      mitigation: 'Consider proportional rent split based on room size or attached bath allocation.',
    });
  }

  if (riskFactors.length === 0) {
    riskFactors.push({
      domain: 'Baseline Alignment',
      severity: 'Low',
      title: 'No Major Behavioral Friction Detected',
      detail: 'Core daily rhythms, hygiene standards, and acoustic preferences align closely.',
      mitigation: 'Confirm deposit split and utility billing cadence before signing the lease.',
    });
  }

  const conflictRiskScore = Math.min(96, Math.max(8, Math.round(riskPoints + (100 - overallScore) * 0.25)));
  const conflictRiskLevel: 'Low' | 'Moderate' | 'High' =
    conflictRiskScore >= 58 ? 'High' : conflictRiskScore >= 32 ? 'Moderate' : 'Low';

  const highlights: string[] = [];
  if (sleepScore >= 85) highlights.push(`Aligned ${pB.chronotype.toLowerCase()} sleep rhythm (${pB.sleepTime}–${pB.wakeTime})`);
  if (cleanlinessScore >= 85) highlights.push(`Matched cleanliness standards (${avgCleanB.toFixed(1)}/5)`);
  if (budgetScore >= 80) highlights.push(`Strong budget overlap up to ₹${Math.min(pA.maxBudget, pB.maxBudget).toLocaleString()}/mo`);
  if (locationScore >= 85 && userB.preferredLocality) highlights.push(`Same target neighborhood (${userB.preferredLocality})`);
  if (lifestyleScore >= 90) highlights.push(`Compatible daily habits (${pB.smoking} smoking · ${pB.pets})`);
  if (highlights.length === 0) highlights.push(`Complementary ${pB.workFromHome} work cadence`);

  return {
    overallScore,
    breakdown: {
      sleep: sleepScore,
      cleanliness: cleanlinessScore,
      noise: noiseScore,
      budget: budgetScore,
      lifestyle: lifestyleScore,
      social: socialScore,
      location: locationScore,
      workSchedule: workScheduleScore,
    },
    conflictRiskScore,
    conflictRiskLevel,
    riskFactors,
    highlights,
    distanceKm,
  };
}

export interface PropertyItem {
  id: number;
  title: string;
  city: string;
  locality: string;
  address: string;
  latitude: number;
  longitude: number;
  monthlyRent: number;
  deposit: number;
  utilitiesMonthly: number;
  roomType: string;
  furnishing: string;
  attachedBathroom: boolean;
  balcony: boolean;
  availableRooms: number;
  imageUrl?: string | null;
  amenities: string;
  nearbyTechParks: string;
  ownerName: string;
}

export function computePropertyMatch(user: UserWithProfile, prop: PropertyItem) {
  const p = user.profile;
  const totalMonthly = prop.monthlyRent + prop.utilitiesMonthly;
  let score = 100;

  if (user.city && prop.city.toLowerCase() !== user.city.toLowerCase()) {
    score -= 40;
  }

  let rentAffordabilityStatus: 'Within Budget' | 'Stretch' | 'Over Budget' = 'Within Budget';
  if (prop.monthlyRent > p.maxRent * 1.15) {
    rentAffordabilityStatus = 'Over Budget';
    score -= 30;
  } else if (prop.monthlyRent > p.maxRent) {
    rentAffordabilityStatus = 'Stretch';
    score -= 12;
  }

  if (p.roomPreference !== 'Either' && p.roomPreference !== prop.roomType) {
    score -= 15;
  }
  if (p.attachedBathroom && !prop.attachedBathroom) {
    score -= 8;
  }
  if (p.balcony && !prop.balcony) {
    score -= 5;
  }
  if (p.furnishing !== prop.furnishing) {
    score -= 6;
  }

  const distanceKm = haversineDistanceKm(user.latitude, user.longitude, prop.latitude, prop.longitude);
  if (distanceKm !== null) {
    score -= Math.min(20, Math.round(distanceKm * 1.4));
  }

  return {
    matchScore: Math.max(20, Math.min(99, Math.round(score))),
    totalMonthlyCost: totalMonthly,
    rentAffordabilityStatus,
    distanceKm,
  };
}
