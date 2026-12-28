import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { db } from './src/db/index.ts';
import {
  users,
  lifestyleProfiles,
  properties,
  connections,
  messages,
  feedbackAndReports,
  agreements,
  systemSettings,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  requireAuth,
  optionalAuth,
  requireAdmin,
  AuthRequest,
} from './src/middleware/auth.ts';
import {
  computeLifestyleDNA,
  computeCompatibility,
  computePropertyMatch,
  DEFAULT_WEIGHTS,
  CompatibilityWeights,
  UserWithProfile,
} from './src/lib/compatibility.ts';
import { ai, GEMINI_MODEL, Type } from './src/lib/gemini.ts';
import { and, desc, eq, or, ne } from 'drizzle-orm';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

async function getActiveWeights(): Promise<{
  weights: CompatibilityWeights;
  minThreshold: number;
  enableAiExplanations: boolean;
}> {
  try {
    const rows = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'default_weights'))
      .limit(1);

    if (rows.length === 0) {
      return {
        weights: DEFAULT_WEIGHTS,
        minThreshold: 55,
        enableAiExplanations: true,
      };
    }

    const parsed = JSON.parse(rows[0].weightsJson) as Partial<CompatibilityWeights>;
    return {
      weights: { ...DEFAULT_WEIGHTS, ...parsed },
      minThreshold: rows[0].minCompatibilityThreshold,
      enableAiExplanations: rows[0].enableAiExplanations,
    };
  } catch {
    return {
      weights: DEFAULT_WEIGHTS,
      minThreshold: 55,
      enableAiExplanations: true,
    };
  }
}

async function fetchUsersWithProfiles(): Promise<UserWithProfile[]> {
  const rows = await db
    .select({
      user: users,
      profile: lifestyleProfiles,
    })
    .from(users)
    .innerJoin(lifestyleProfiles, eq(users.id, lifestyleProfiles.userId))
    .where(eq(users.isActive, true));

  return rows.map((r) => ({
    id: r.user.id,
    uid: r.user.uid,
    fullName: r.user.fullName,
    email: r.user.email,
    age: r.user.age,
    gender: r.user.gender,
    occupation: r.user.occupation,
    workType: r.user.workType,
    companyOrCollege: r.user.companyOrCollege,
    city: r.user.city,
    preferredLocality: r.user.preferredLocality,
    latitude: r.user.latitude,
    longitude: r.user.longitude,
    avatarUrl: r.user.avatarUrl,
    bio: r.user.bio,
    isVerified: r.user.isVerified,
    profile: r.profile,
  }));
}

async function resolveActiveUser(req: AuthRequest, referenceUid?: string): Promise<UserWithProfile | null> {
  const all = await fetchUsersWithProfiles();
  if (req.dbUser) {
    const found = all.find((u) => u.id === req.dbUser!.id);
    if (found) return found;
  }
  if (referenceUid) {
    const ref = all.find((u) => u.uid === referenceUid);
    if (ref) return ref;
  }
  return all.find((u) => u.uid === 'seed_aarav') || all[0] || null;
}

// Health
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'smartroom-api' });
});

// Auth / Me
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const all = await fetchUsersWithProfiles();
    const current = all.find((u) => u.id === req.dbUser!.id);
    res.json({
      user: req.dbUser,
      profile: current?.profile || null,
    });
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).json({ error: 'Failed to load authenticated profile' });
  }
});

// Update Smart Profile & Recompute Lifestyle DNA
app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const body = req.body || {};
    const userId = req.dbUser!.id;

    const localityCoords: Record<string, { lat: number; lon: number }> = {
      indiranagar: { lat: 12.9784, lon: 77.6408 },
      koramangala: { lat: 12.9352, lon: 77.6245 },
      'hsr layout': { lat: 12.9121, lon: 77.6446 },
      whitefield: { lat: 12.9698, lon: 77.7500 },
      powai: { lat: 19.1176, lon: 72.9060 },
      'bandra west': { lat: 19.0596, lon: 72.8295 },
      kothrud: { lat: 18.5074, lon: 73.8077 },
      'viman nagar': { lat: 18.5679, lon: 73.9143 },
    };

    const locKey = String(body.preferredLocality || 'Indiranagar').trim().toLowerCase();
    const coords = localityCoords[locKey] || { lat: 12.9716, lon: 77.5946 };

    const updatedUsers = await db
      .update(users)
      .set({
        fullName: String(body.fullName || req.dbUser!.fullName).slice(0, 120),
        phone: body.phone ? String(body.phone).slice(0, 30) : req.dbUser!.phone,
        age: body.age ? Number(body.age) : req.dbUser!.age,
        gender: body.gender ? String(body.gender).slice(0, 30) : req.dbUser!.gender,
        occupation: body.occupation ? String(body.occupation).slice(0, 100) : req.dbUser!.occupation,
        workType: body.workType ? String(body.workType).slice(0, 50) : req.dbUser!.workType,
        companyOrCollege: body.companyOrCollege ? String(body.companyOrCollege).slice(0, 100) : req.dbUser!.companyOrCollege,
        city: body.city ? String(body.city).slice(0, 80) : req.dbUser!.city,
        preferredLocality: body.preferredLocality ? String(body.preferredLocality).slice(0, 80) : req.dbUser!.preferredLocality,
        latitude: coords.lat,
        longitude: coords.lon,
        bio: body.bio ? String(body.bio).slice(0, 500) : req.dbUser!.bio,
        profileCompleted: true,
      })
      .where(eq(users.id, userId))
      .returning();

    const profileFields = {
      minBudget: Number(body.minBudget ?? 12000),
      maxBudget: Number(body.maxBudget ?? 24000),
      maxRent: Number(body.maxRent ?? 22000),
      depositBudget: Number(body.depositBudget ?? 55000),
      utilitiesBudget: Number(body.utilitiesBudget ?? 2500),
      rentSharingPref: String(body.rentSharingPref ?? '50/50 Equal Split'),
      sleepTime: String(body.sleepTime ?? '23:00'),
      wakeTime: String(body.wakeTime ?? '07:00'),
      sleepDuration: Number(body.sleepDuration ?? 8),
      chronotype: String(body.chronotype ?? 'Early Bird'),
      quietHours: String(body.quietHours ?? '22:30 - 07:00'),
      bedroomCleanliness: Math.min(5, Math.max(1, Number(body.bedroomCleanliness ?? 4))),
      bathroomCleanliness: Math.min(5, Math.max(1, Number(body.bathroomCleanliness ?? 4))),
      kitchenCleanliness: Math.min(5, Math.max(1, Number(body.kitchenCleanliness ?? 4))),
      cleaningFrequency: String(body.cleaningFrequency ?? 'Twice a week'),
      organizationPref: String(body.organizationPref ?? 'Structured'),
      noiseTolerance: String(body.noiseTolerance ?? 'Quiet'),
      foodPreference: String(body.foodPreference ?? 'No preference'),
      cookingFrequency: String(body.cookingFrequency ?? 'Daily'),
      sharedCooking: Boolean(body.sharedCooking ?? false),
      kitchenUsage: String(body.kitchenUsage ?? 'Moderate'),
      smoking: String(body.smoking ?? 'Never'),
      drinking: String(body.drinking ?? 'Social'),
      pets: String(body.pets ?? 'Pet Friendly'),
      gaming: String(body.gaming ?? 'Occasional'),
      music: String(body.music ?? 'Headphones'),
      exercise: String(body.exercise ?? 'Morning'),
      parties: String(body.parties ?? 'Rarely'),
      socialType: String(body.socialType ?? 'Ambivert'),
      privacyPreference: Math.min(5, Math.max(1, Number(body.privacyPreference ?? 4))),
      guestFrequency: String(body.guestFrequency ?? 'Rarely'),
      workSchedule: String(body.workSchedule ?? 'Day Shift (9am-6pm)'),
      workFromHome: String(body.workFromHome ?? 'Hybrid'),
      roomPreference: String(body.roomPreference ?? 'Private room'),
      attachedBathroom: Boolean(body.attachedBathroom ?? true),
      balcony: Boolean(body.balcony ?? true),
      furnishing: String(body.furnishing ?? 'Semi-furnished'),
    };

    const dna = computeLifestyleDNA(profileFields);

    const updatedProfile = await db
      .insert(lifestyleProfiles)
      .values({
        userId,
        ...profileFields,
        ...dna,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: lifestyleProfiles.userId,
        set: {
          ...profileFields,
          ...dna,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({
      user: updatedUsers[0],
      profile: updatedProfile[0],
      dna,
    });
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ error: 'Failed to update Smart Profile' });
  }
});

// Roommate Recommendations
app.get('/api/recommendations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const referenceUid = typeof req.query.ref === 'string' ? req.query.ref : undefined;
    const activeUser = await resolveActiveUser(req, referenceUid);
    if (!activeUser) {
      return res.json({ activeUser: null, recommendations: [], weights: DEFAULT_WEIGHTS });
    }

    const { weights } = await getActiveWeights();
    const all = await fetchUsersWithProfiles();

    const cityFilter = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
    const localityFilter = typeof req.query.locality === 'string' ? req.query.locality.trim().toLowerCase() : '';
    const chronotypeFilter = typeof req.query.chronotype === 'string' ? req.query.chronotype.trim().toLowerCase() : '';
    const smokingFilter = typeof req.query.smoking === 'string' ? req.query.smoking.trim().toLowerCase() : '';
    const maxBudgetFilter = req.query.maxBudget ? Number(req.query.maxBudget) : 0;
    const minScoreFilter = req.query.minScore ? Number(req.query.minScore) : 0;
    const searchQ = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const candidates = all
      .filter((u) => u.id !== activeUser.id)
      .filter((u) => {
        if (cityFilter && cityFilter !== 'all' && (u.city || '').toLowerCase() !== cityFilter) return false;
        if (localityFilter && localityFilter !== 'all' && (u.preferredLocality || '').toLowerCase() !== localityFilter) return false;
        if (chronotypeFilter && chronotypeFilter !== 'all' && u.profile.chronotype.toLowerCase() !== chronotypeFilter) return false;
        if (smokingFilter && smokingFilter !== 'all' && u.profile.smoking.toLowerCase() !== smokingFilter) return false;
        if (maxBudgetFilter > 0 && u.profile.minBudget > maxBudgetFilter) return false;
        if (searchQ) {
          const hay = `${u.fullName} ${u.occupation || ''} ${u.city || ''} ${u.preferredLocality || ''} ${u.companyOrCollege || ''} ${u.bio || ''} ${u.profile.foodPreference} ${u.profile.chronotype}`.toLowerCase();
          if (!hay.includes(searchQ)) return false;
        }
        return true;
      })
      .map((candidate) => {
        const compatibility = computeCompatibility(activeUser, candidate, weights);
        return {
          candidate,
          compatibility,
        };
      })
      .filter((item) => item.compatibility.overallScore >= minScoreFilter)
      .sort((a, b) => b.compatibility.overallScore - a.compatibility.overallScore);

    res.json({
      activeUser,
      recommendations: candidates,
      weights,
    });
  } catch (err) {
    console.error('Error computing recommendations:', err);
    res.status(500).json({ error: 'Failed to compute recommendations' });
  }
});

// Properties & Location Intelligence
app.get('/api/properties', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const referenceUid = typeof req.query.ref === 'string' ? req.query.ref : undefined;
    const activeUser = await resolveActiveUser(req, referenceUid);

    const cityFilter = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
    const maxRentFilter = req.query.maxRent ? Number(req.query.maxRent) : 0;

    const allProps = await db
      .select()
      .from(properties)
      .where(eq(properties.isActive, true))
      .orderBy(desc(properties.createdAt));

    const enriched = allProps
      .filter((p) => {
        if (cityFilter && cityFilter !== 'all' && p.city.toLowerCase() !== cityFilter) return false;
        if (maxRentFilter > 0 && p.monthlyRent > maxRentFilter) return false;
        return true;
      })
      .map((prop) => {
        const match = activeUser
          ? computePropertyMatch(activeUser, prop)
          : {
              matchScore: 82,
              totalMonthlyCost: prop.monthlyRent + prop.utilitiesMonthly,
              rentAffordabilityStatus: 'Within Budget' as const,
              distanceKm: null,
            };
        return {
          ...prop,
          ...match,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);

    res.json({ properties: enriched });
  } catch (err) {
    console.error('Error loading properties:', err);
    res.status(500).json({ error: 'Failed to load properties' });
  }
});

app.post('/api/properties', requireAuth, async (req: AuthRequest, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.city || !b.locality || !b.monthlyRent) {
      return res.status(400).json({ error: 'Title, city, locality, and monthlyRent are required' });
    }
    const inserted = await db
      .insert(properties)
      .values({
        title: String(b.title).slice(0, 140),
        city: String(b.city).slice(0, 80),
        locality: String(b.locality).slice(0, 80),
        address: String(b.address || `${b.locality}, ${b.city}`).slice(0, 200),
        latitude: Number(b.latitude || 12.9716),
        longitude: Number(b.longitude || 77.5946),
        monthlyRent: Number(b.monthlyRent),
        deposit: Number(b.deposit || Number(b.monthlyRent) * 3),
        utilitiesMonthly: Number(b.utilitiesMonthly || 2200),
        roomType: String(b.roomType || 'Private room'),
        furnishing: String(b.furnishing || 'Semi-furnished'),
        attachedBathroom: Boolean(b.attachedBathroom ?? true),
        balcony: Boolean(b.balcony ?? false),
        availableRooms: Number(b.availableRooms || 1),
        imageUrl: '/src/assets/images/property_indiranagar_loft_1795763431285.jpg',
        amenities: String(b.amenities || 'Fiber Wi-Fi,Kitchen,Washing Machine'),
        nearbyTechParks: String(b.nearbyTechParks || 'City Center Transit'),
        ownerName: req.dbUser!.fullName,
      })
      .returning();

    res.status(201).json({ property: inserted[0] });
  } catch (err) {
    console.error('Error creating property:', err);
    res.status(500).json({ error: 'Failed to create property listing' });
  }
});

// Gemini AI: Natural Language Search
app.post('/api/ai/nl-search', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const query = String(req.body?.query || '').trim();
    if (!query) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const activeUser = await resolveActiveUser(req, req.body?.referenceUid);
    if (!activeUser) {
      return res.status(404).json({ error: 'Active profile not found' });
    }

    const aiResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Parse this roommate search query into structured search filters: "${query}"`,
      config: {
        systemInstruction:
          'You are SmartRoom NL Search parser. Extract city, locality, maxBudgetINR, chronotype (Early Bird, Night Owl, Flexible, or empty), smoking (Never, Occasional, Regular, or empty), foodPreference (Vegetarian, Vegan, Non-vegetarian, or empty), occupationKeyword, quietPreference (true/false), and a short human-readable interpretation summary.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            city: { type: Type.STRING },
            locality: { type: Type.STRING },
            maxBudgetINR: { type: Type.INTEGER },
            chronotype: { type: Type.STRING },
            smoking: { type: Type.STRING },
            foodPreference: { type: Type.STRING },
            occupationKeyword: { type: Type.STRING },
            quietPreference: { type: Type.BOOLEAN },
            interpretation: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((aiResponse.text ?? '{}').trim());
    const { weights } = await getActiveWeights();
    const all = await fetchUsersWithProfiles();

    const scored = all
      .filter((u) => u.id !== activeUser.id)
      .map((candidate) => {
        const compatibility = computeCompatibility(activeUser, candidate, weights);
        let intentBonus = 0;
        if (parsed.city && (candidate.city || '').toLowerCase().includes(parsed.city.toLowerCase())) intentBonus += 12;
        if (parsed.locality && (candidate.preferredLocality || '').toLowerCase().includes(parsed.locality.toLowerCase())) intentBonus += 18;
        if (parsed.maxBudgetINR && candidate.profile.minBudget <= parsed.maxBudgetINR) intentBonus += 10;
        if (parsed.chronotype && candidate.profile.chronotype.toLowerCase() === parsed.chronotype.toLowerCase()) intentBonus += 10;
        if (parsed.smoking && candidate.profile.smoking.toLowerCase() === parsed.smoking.toLowerCase()) intentBonus += 8;
        if (parsed.foodPreference && candidate.profile.foodPreference.toLowerCase() === parsed.foodPreference.toLowerCase()) intentBonus += 8;
        if (parsed.occupationKeyword && (candidate.occupation || '').toLowerCase().includes(parsed.occupationKeyword.toLowerCase())) intentBonus += 12;
        if (parsed.quietPreference && candidate.profile.dnaNoiseScore <= 40) intentBonus += 10;

        return {
          candidate,
          compatibility,
          intentScore: Math.min(99, Math.round(compatibility.overallScore * 0.72 + intentBonus)),
        };
      })
      .sort((a, b) => b.intentScore - a.intentScore);

    res.json({
      parsedFilters: parsed,
      results: scored,
    });
  } catch (err: any) {
    console.error('NL Search AI error:', err);
    res.status(502).json({
      error: err?.message || 'AI natural language search failed. Check Gemini API configuration.',
    });
  }
});

// Gemini AI: Explainable AI Compatibility & Conflict Analysis
app.post('/api/ai/explain-match', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const candidateId = Number(req.body?.candidateId);
    if (!candidateId) {
      return res.status(400).json({ error: 'candidateId is required' });
    }

    const activeUser = await resolveActiveUser(req, req.body?.referenceUid);
    const all = await fetchUsersWithProfiles();
    const candidate = all.find((u) => u.id === candidateId);

    if (!activeUser || !candidate) {
      return res.status(404).json({ error: 'Users not found' });
    }

    const { weights } = await getActiveWeights();
    const report = computeCompatibility(activeUser, candidate, weights);

    const prompt = `
Analyze roommate compatibility between User A (${activeUser.fullName}, ${activeUser.occupation}, ${activeUser.preferredLocality}) and User B (${candidate.fullName}, ${candidate.occupation}, ${candidate.preferredLocality}).
Compatibility Score: ${report.overallScore}%
Breakdown: ${JSON.stringify(report.breakdown)}
Conflict Risk: ${report.conflictRiskLevel} (${report.conflictRiskScore}/100)
Detected Risk Factors: ${JSON.stringify(report.riskFactors)}
User A Lifestyle: Sleep ${activeUser.profile.sleepTime}-${activeUser.profile.wakeTime}, Cleanliness ${activeUser.profile.bedroomCleanliness}/5, Noise ${activeUser.profile.noiseTolerance}, Budget ₹${activeUser.profile.minBudget}-₹${activeUser.profile.maxBudget}, Smoking ${activeUser.profile.smoking}, Guests ${activeUser.profile.guestFrequency}, WFH ${activeUser.profile.workFromHome}.
User B Lifestyle: Sleep ${candidate.profile.sleepTime}-${candidate.profile.wakeTime}, Cleanliness ${candidate.profile.bedroomCleanliness}/5, Noise ${candidate.profile.noiseTolerance}, Budget ₹${candidate.profile.minBudget}-₹${candidate.profile.maxBudget}, Smoking ${candidate.profile.smoking}, Guests ${candidate.profile.guestFrequency}, WFH ${candidate.profile.workFromHome}.
`;

    const aiResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          'You are SmartRoom Explainable AI Engine. Produce a concise, objective, grounded analysis of why these two people match, concrete day-to-day living scenarios where friction could occur, and practical house rules to prevent conflict.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            whyRecommended: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            potentialFrictionScenarios: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            recommendedHouseRules: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            first30DaysVerdict: { type: Type.STRING },
          },
        },
      },
    });

    const explanation = JSON.parse((aiResponse.text ?? '{}').trim());
    res.json({
      report,
      explanation,
    });
  } catch (err: any) {
    console.error('Explain match AI error:', err);
    res.status(502).json({
      error: err?.message || 'AI explanation service encountered an error.',
    });
  }
});

// Gemini AI: Roommate Assistant
app.post('/api/ai/assistant', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const activeUser = await resolveActiveUser(req, req.body?.referenceUid);
    const all = await fetchUsersWithProfiles();
    const { weights } = await getActiveWeights();

    const topMatches = activeUser
      ? all
          .filter((u) => u.id !== activeUser.id)
          .map((c) => ({
            name: c.fullName,
            locality: c.preferredLocality,
            occupation: c.occupation,
            budget: `₹${c.profile.minBudget}-${c.profile.maxBudget}`,
            sleep: `${c.profile.sleepTime}-${c.profile.wakeTime}`,
            score: computeCompatibility(activeUser, c, weights).overallScore,
            risk: computeCompatibility(activeUser, c, weights).conflictRiskLevel,
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
      : [];

    const aiResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `User question: ${message}\n\nActive User Profile: ${JSON.stringify(
        activeUser
          ? {
              name: activeUser.fullName,
              city: activeUser.city,
              locality: activeUser.preferredLocality,
              budget: `${activeUser.profile.minBudget}-${activeUser.profile.maxBudget}`,
              sleep: `${activeUser.profile.sleepTime}-${activeUser.profile.wakeTime}`,
              cleanliness: activeUser.profile.bedroomCleanliness,
            }
          : {}
      )}\nTop Compatibility Matches: ${JSON.stringify(topMatches)}`,
      config: {
        systemInstruction:
          'You are the SmartRoom AI Roommate Assistant. Give concise, practical, data-grounded advice on roommate selection, conflict prevention, rent splitting, and neighborhood decisions based on the user profile and top matches provided.',
      },
    });

    res.json({ reply: aiResponse.text || 'Unable to generate response.' });
  } catch (err: any) {
    console.error('Assistant AI error:', err);
    res.status(502).json({ error: err?.message || 'AI Assistant request failed.' });
  }
});

// Gemini AI: Roommate Agreement Generator
app.post('/api/ai/agreement', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const {
      partnerUserId,
      propertyId,
      monthlyRentTotal,
      rentSplitRatio,
      quietHours,
      guestPolicy,
      cleaningRotation,
      specialClauses,
    } = req.body || {};

    const activeUser = await resolveActiveUser(req, req.body?.referenceUid);
    const all = await fetchUsersWithProfiles();
    const partner = partnerUserId ? all.find((u) => u.id === Number(partnerUserId)) : null;

    const prompt = `
Draft a clear, fair, structured Roommate Co-Living Agreement for:
Party 1: ${activeUser?.fullName || 'Primary Resident'} (${activeUser?.occupation || 'Resident'})
Party 2: ${partner?.fullName || 'Co-Resident'} (${partner?.occupation || 'Resident'})
Total Monthly Rent: ₹${Number(monthlyRentTotal || 38000).toLocaleString()}
Rent & Utilities Split: ${rentSplitRatio || '50/50 Equal Split'}
Quiet Hours: ${quietHours || '22:30 - 07:00 on weekdays'}
Guest Policy: ${guestPolicy || '24-hour advance notice; max 2 consecutive overnight stays'}
Cleaning Rotation: ${cleaningRotation || 'Weekly kitchen/bathroom rotation + shared bi-weekly deep clean'}
Additional Notes: ${specialClauses || 'No indoor smoking; shared expenses settled by the 5th of each month.'}

Output well-structured Markdown with numbered sections covering: 1. Parties & Term, 2. Rent, Deposit & Utilities, 3. Quiet Hours & WFH Etiquette, 4. Cleanliness & Chores, 5. Guests & Privacy, 6. Dispute Resolution & Notice Period.
`;

    const aiResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a legal-operations assistant drafting practical, readable shared-housing roommate agreements.',
      },
    });

    const contentMarkdown = aiResponse.text || '';
    const title = `Co-Living Agreement: ${activeUser?.fullName || 'Resident'} & ${partner?.fullName || 'Roommate'}`;

    let saved = null;
    if (req.dbUser) {
      const inserted = await db
        .insert(agreements)
        .values({
          creatorId: req.dbUser.id,
          partnerUserId: partner?.id || null,
          propertyId: propertyId ? Number(propertyId) : null,
          title,
          monthlyRentTotal: Number(monthlyRentTotal || 38000),
          rentSplitRatio: String(rentSplitRatio || '50/50 Equal Split'),
          quietHours: String(quietHours || '22:30 - 07:00'),
          guestPolicy: String(guestPolicy || '24h notice'),
          cleaningRotation: String(cleaningRotation || 'Weekly rotation'),
          contentMarkdown,
        })
        .returning();
      saved = inserted[0];
    }

    res.json({ title, contentMarkdown, agreement: saved });
  } catch (err: any) {
    console.error('Agreement AI error:', err);
    res.status(502).json({ error: err?.message || 'Failed to generate roommate agreement.' });
  }
});

app.get('/api/agreements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(agreements)
      .where(
        or(
          eq(agreements.creatorId, req.dbUser!.id),
          eq(agreements.partnerUserId, req.dbUser!.id)
        )
      )
      .orderBy(desc(agreements.createdAt));
    res.json({ agreements: rows });
  } catch (err) {
    console.error('Error fetching agreements:', err);
    res.status(500).json({ error: 'Failed to load agreements' });
  }
});

// Connections
app.get('/api/connections', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const myId = req.dbUser!.id;
    const rows = await db
      .select()
      .from(connections)
      .where(or(eq(connections.requesterId, myId), eq(connections.receiverId, myId)))
      .orderBy(desc(connections.updatedAt));

    const allUsers = await fetchUsersWithProfiles();
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const enriched = rows.map((c) => {
      const otherId = c.requesterId === myId ? c.receiverId : c.requesterId;
      return {
        ...c,
        direction: c.requesterId === myId ? 'sent' : 'received',
        otherUser: userMap.get(otherId) || null,
      };
    });

    res.json({ connections: enriched });
  } catch (err) {
    console.error('Error loading connections:', err);
    res.status(500).json({ error: 'Failed to load connections' });
  }
});

app.post('/api/connections', requireAuth, async (req: AuthRequest, res) => {
  try {
    const receiverId = Number(req.body?.receiverId);
    const note = req.body?.note ? String(req.body.note).slice(0, 300) : null;
    if (!receiverId || receiverId === req.dbUser!.id) {
      return res.status(400).json({ error: 'Valid target user ID required' });
    }

    const existing = await db
      .select()
      .from(connections)
      .where(
        or(
          and(
            eq(connections.requesterId, req.dbUser!.id),
            eq(connections.receiverId, receiverId)
          ),
          and(
            eq(connections.requesterId, receiverId),
            eq(connections.receiverId, req.dbUser!.id)
          )
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return res.json({ connection: existing[0], alreadyExists: true });
    }

    const all = await fetchUsersWithProfiles();
    const me = all.find((u) => u.id === req.dbUser!.id);
    const target = all.find((u) => u.id === receiverId);
    const { weights } = await getActiveWeights();
    const report = me && target ? computeCompatibility(me, target, weights) : null;

    const inserted = await db
      .insert(connections)
      .values({
        requesterId: req.dbUser!.id,
        receiverId,
        status: 'pending',
        compatibilityScore: report?.overallScore ?? 80,
        conflictRisk: report?.conflictRiskLevel ?? 'Low',
        note,
      })
      .returning();

    res.status(201).json({ connection: inserted[0] });
  } catch (err) {
    console.error('Error creating connection:', err);
    res.status(500).json({ error: 'Failed to send connection request' });
  }
});

app.patch('/api/connections/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const connId = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!['accepted', 'rejected', 'blocked'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const existing = await db
      .select()
      .from(connections)
      .where(eq(connections.id, connId))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Connection not found' });
    }

    const conn = existing[0];
    if (conn.requesterId !== req.dbUser!.id && conn.receiverId !== req.dbUser!.id) {
      return res.status(403).json({ error: 'Not authorized to modify this connection' });
    }

    if (status === 'accepted' && conn.receiverId !== req.dbUser!.id) {
      return res.status(403).json({ error: 'Only the recipient can accept a request' });
    }

    const updated = await db
      .update(connections)
      .set({ status, updatedAt: new Date() })
      .where(eq(connections.id, connId))
      .returning();

    res.json({ connection: updated[0] });
  } catch (err) {
    console.error('Error updating connection:', err);
    res.status(500).json({ error: 'Failed to update connection' });
  }
});

// Messaging
app.get('/api/messages/:partnerId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const partnerId = Number(req.params.partnerId);
    const myId = req.dbUser!.id;

    const thread = await db
      .select()
      .from(messages)
      .where(
        or(
          and(eq(messages.senderId, myId), eq(messages.receiverId, partnerId)),
          and(eq(messages.senderId, partnerId), eq(messages.receiverId, myId))
        )
      )
      .orderBy(messages.createdAt);

    res.json({ messages: thread });
  } catch (err) {
    console.error('Error fetching messages:', err);
    res.status(500).json({ error: 'Failed to load messages' });
  }
});

app.post('/api/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const receiverId = Number(req.body?.receiverId);
    const content = String(req.body?.content || '').trim().slice(0, 1000);
    if (!receiverId || !content) {
      return res.status(400).json({ error: 'receiverId and message content are required' });
    }

    const inserted = await db
      .insert(messages)
      .values({
        senderId: req.dbUser!.id,
        receiverId,
        content,
      })
      .returning();

    res.status(201).json({ message: inserted[0] });
  } catch (err) {
    console.error('Error sending message:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// Feedback & Safety Reports
app.post('/api/feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { targetUserId, kind, rating, outcome, comment } = req.body || {};
    if (!targetUserId || !kind || !outcome) {
      return res.status(400).json({ error: 'targetUserId, kind, and outcome are required' });
    }

    const inserted = await db
      .insert(feedbackAndReports)
      .values({
        authorId: req.dbUser!.id,
        targetUserId: Number(targetUserId),
        kind: kind === 'report' ? 'report' : 'match_feedback',
        rating: rating ? Math.min(5, Math.max(1, Number(rating))) : null,
        outcome: String(outcome).slice(0, 60),
        comment: comment ? String(comment).slice(0, 500) : null,
        status: 'open',
      })
      .returning();

    res.status(201).json({ entry: inserted[0] });
  } catch (err) {
    console.error('Error submitting feedback:', err);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// Analytics & Power BI Export
app.get('/api/analytics', async (_req, res) => {
  try {
    await ensureSeedData();
    const allUsers = await fetchUsersWithProfiles();
    const allProps = await db.select().from(properties);
    const allConns = await db.select().from(connections);
    const allFeedback = await db.select().from(feedbackAndReports);
    const { weights } = await getActiveWeights();

    // Compute pairwise compatibility distribution across active profiles
    const pairScores: number[] = [];
    const riskCounts = { Low: 0, Moderate: 0, High: 0 };
    const domainFrictionCounts: Record<string, number> = {};

    for (let i = 0; i < allUsers.length; i++) {
      for (let j = i + 1; j < allUsers.length; j++) {
        const rep = computeCompatibility(allUsers[i], allUsers[j], weights);
        pairScores.push(rep.overallScore);
        riskCounts[rep.conflictRiskLevel]++;
        for (const rf of rep.riskFactors) {
          if (rf.severity !== 'Low') {
            domainFrictionCounts[rf.domain] = (domainFrictionCounts[rf.domain] || 0) + 1;
          }
        }
      }
    }

    const avgCompatibility = pairScores.length
      ? Math.round(pairScores.reduce((a, b) => a + b, 0) / pairScores.length)
      : 0;

    // City demand & budget stats
    const cityMap: Record<
      string,
      { city: string; users: number; properties: number; avgBudget: number; avgRent: number }
    > = {};

    for (const u of allUsers) {
      const c = u.city || 'Other';
      if (!cityMap[c]) {
        cityMap[c] = { city: c, users: 0, properties: 0, avgBudget: 0, avgRent: 0 };
      }
      cityMap[c].users++;
      cityMap[c].avgBudget += u.profile.maxBudget;
    }
    for (const p of allProps) {
      const c = p.city;
      if (!cityMap[c]) {
        cityMap[c] = { city: c, users: 0, properties: 0, avgBudget: 0, avgRent: 0 };
      }
      cityMap[c].properties++;
      cityMap[c].avgRent += p.monthlyRent;
    }

    const cityMetrics = Object.values(cityMap).map((m) => ({
      city: m.city,
      users: m.users,
      properties: m.properties,
      avgBudget: m.users ? Math.round(m.avgBudget / m.users) : 0,
      avgRent: m.properties ? Math.round(m.avgRent / m.properties) : 0,
    }));

    const scoreBuckets = [
      { range: '90-100%', count: pairScores.filter((s) => s >= 90).length },
      { range: '80-89%', count: pairScores.filter((s) => s >= 80 && s < 90).length },
      { range: '70-79%', count: pairScores.filter((s) => s >= 70 && s < 80).length },
      { range: '60-69%', count: pairScores.filter((s) => s >= 60 && s < 70).length },
      { range: '<60%', count: pairScores.filter((s) => s < 60).length },
    ];

    const acceptedCount = allConns.filter((c) => c.status === 'accepted').length;
    const matchAcceptanceRate = allConns.length
      ? Math.round((acceptedCount / allConns.length) * 100)
      : 0;

    const feedbackRatings = allFeedback
      .filter((f) => f.kind === 'match_feedback' && f.rating !== null)
      .map((f) => f.rating!);

    const avgFeedbackRating = feedbackRatings.length
      ? Math.round((feedbackRatings.reduce((a, b) => a + b, 0) / feedbackRatings.length) * 10) / 10
      : 4.5;

    res.json({
      kpis: {
        totalProfiles: allUsers.length,
        totalProperties: allProps.length,
        avgCompatibility,
        matchAcceptanceRate,
        avgFeedbackRating,
        totalPairsAnalyzed: pairScores.length,
      },
      riskCounts,
      scoreBuckets,
      domainFriction: Object.entries(domainFrictionCounts)
        .map(([domain, count]) => ({ domain, count }))
        .sort((a, b) => b.count - a.count),
      cityMetrics,
      weights,
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Failed to aggregate analytics' });
  }
});

// Power BI CSV Export
app.get('/api/analytics/export.csv', async (_req, res) => {
  try {
    await ensureSeedData();
    const allUsers = await fetchUsersWithProfiles();
    const headers = [
      'user_id',
      'full_name',
      'city',
      'locality',
      'occupation',
      'work_type',
      'min_budget_inr',
      'max_budget_inr',
      'chronotype',
      'noise_tolerance',
      'smoking',
      'pets',
      'dna_sleep_score',
      'dna_cleanliness_score',
      'dna_noise_score',
      'dna_social_score',
      'dna_privacy_score',
      'dna_budget_score',
    ];

    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };

    const lines = [
      headers.join(','),
      ...allUsers.map((u) =>
        [
          u.id,
          u.fullName,
          u.city,
          u.preferredLocality,
          u.occupation,
          u.workType,
          u.profile.minBudget,
          u.profile.maxBudget,
          u.profile.chronotype,
          u.profile.noiseTolerance,
          u.profile.smoking,
          u.profile.pets,
          u.profile.dnaSleepScore,
          u.profile.dnaCleanlinessScore,
          u.profile.dnaNoiseScore,
          u.profile.dnaSocialScore,
          u.profile.dnaPrivacyScore,
          u.profile.dnaBudgetScore,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="smartroom_powerbi_lifestyle_dna.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    console.error('CSV export error:', err);
    res.status(500).json({ error: 'Failed to export Power BI dataset' });
  }
});

// Admin Overview & Management
app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const reports = await db
      .select()
      .from(feedbackAndReports)
      .orderBy(desc(feedbackAndReports.createdAt));
    const settings = await getActiveWeights();

    res.json({
      users: allUsers,
      reports,
      settings,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load admin overview' });
  }
});

app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { weights, minThreshold, enableAiExplanations } = req.body || {};
    const mergedWeights = { ...DEFAULT_WEIGHTS, ...(weights || {}) };

    const updated = await db
      .insert(systemSettings)
      .values({
        key: 'default_weights',
        weightsJson: JSON.stringify(mergedWeights),
        minCompatibilityThreshold: Number(minThreshold ?? 55),
        enableAiExplanations: Boolean(enableAiExplanations ?? true),
        updatedBy: req.dbUser!.email,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          weightsJson: JSON.stringify(mergedWeights),
          minCompatibilityThreshold: Number(minThreshold ?? 55),
          enableAiExplanations: Boolean(enableAiExplanations ?? true),
          updatedBy: req.dbUser!.email,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ settings: updated[0], weights: mergedWeights });
  } catch (err) {
    console.error('Admin settings update error:', err);
    res.status(500).json({ error: 'Failed to update compatibility weights' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const targetId = Number(req.params.id);
    const { isVerified, isActive, role } = req.body || {};
    const patch: Partial<typeof users.$inferInsert> = {};
    if (typeof isVerified === 'boolean') patch.isVerified = isVerified;
    if (typeof isActive === 'boolean') patch.isActive = isActive;
    if (role === 'user' || role === 'admin') patch.role = role;

    const updated = await db
      .update(users)
      .set(patch)
      .where(and(eq(users.id, targetId), ne(users.uid, req.dbUser!.uid)))
      .returning();

    if (updated.length === 0) {
      return res.status(404).json({ error: 'User not found or cannot alter self' });
    }
    res.json({ user: updated[0] });
  } catch (err) {
    console.error('Admin user update error:', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const reportId = Number(req.params.id);
    const status = String(req.body?.status || 'resolved');
    if (!['open', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid report status' });
    }

    const updated = await db
      .update(feedbackAndReports)
      .set({ status })
      .where(eq(feedbackAndReports.id, reportId))
      .returning();

    res.json({ report: updated[0] });
  } catch (err) {
    console.error('Admin report update error:', err);
    res.status(500).json({ error: 'Failed to update report' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartRoom server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
