import type {
  CompatibilityReport,
  CompatibilityWeights,
  LifestyleDNA,
  LifestyleProfileInput,
  PropertyItem,
  UserWithProfile,
} from './lib/compatibility';

export type {
  CompatibilityReport,
  CompatibilityWeights,
  LifestyleDNA,
  LifestyleProfileInput,
  PropertyItem,
  UserWithProfile,
};

export interface RecommendationItem {
  candidate: UserWithProfile;
  compatibility: CompatibilityReport;
  intentScore?: number;
}

export interface EnrichedProperty extends PropertyItem {
  matchScore: number;
  totalMonthlyCost: number;
  rentAffordabilityStatus: 'Within Budget' | 'Stretch' | 'Over Budget';
  distanceKm: number | null;
}

export interface ConnectionItem {
  id: number;
  requesterId: number;
  receiverId: number;
  status: 'pending' | 'accepted' | 'rejected' | 'blocked';
  compatibilityScore: number;
  conflictRisk: 'Low' | 'Moderate' | 'High';
  note: string | null;
  direction: 'sent' | 'received';
  otherUser: UserWithProfile | null;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  senderId: number;
  receiverId: number;
  content: string;
  createdAt: string;
}

export interface AiExplanation {
  executiveSummary: string;
  whyRecommended: string[];
  potentialFrictionScenarios: string[];
  recommendedHouseRules: string[];
  first30DaysVerdict: string;
}

export interface AnalyticsData {
  kpis: {
    totalProfiles: number;
    totalProperties: number;
    avgCompatibility: number;
    matchAcceptanceRate: number;
    avgFeedbackRating: number;
    totalPairsAnalyzed: number;
  };
  riskCounts: {
    Low: number;
    Moderate: number;
    High: number;
  };
  scoreBuckets: { range: string; count: number }[];
  domainFriction: { domain: string; count: number }[];
  cityMetrics: {
    city: string;
    users: number;
    properties: number;
    avgBudget: number;
    avgRent: number;
  }[];
  weights: CompatibilityWeights;
}
