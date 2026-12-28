import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone'),
  role: text('role').notNull().default('user'),
  age: integer('age'),
  gender: text('gender'),
  occupation: text('occupation'),
  workType: text('work_type'),
  companyOrCollege: text('company_or_college'),
  city: text('city'),
  preferredLocality: text('preferred_locality'),
  latitude: real('latitude'),
  longitude: real('longitude'),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  isVerified: boolean('is_verified').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  profileCompleted: boolean('profile_completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const lifestyleProfiles = pgTable('lifestyle_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  // Financial
  minBudget: integer('min_budget').notNull().default(10000),
  maxBudget: integer('max_budget').notNull().default(22000),
  maxRent: integer('max_rent').notNull().default(20000),
  depositBudget: integer('deposit_budget').notNull().default(50000),
  utilitiesBudget: integer('utilities_budget').notNull().default(2500),
  rentSharingPref: text('rent_sharing_pref').notNull().default('50/50 Equal Split'),
  // Sleep
  sleepTime: text('sleep_time').notNull().default('23:00'),
  wakeTime: text('wake_time').notNull().default('07:00'),
  sleepDuration: real('sleep_duration').notNull().default(8),
  chronotype: text('chronotype').notNull().default('Early Bird'),
  quietHours: text('quiet_hours').notNull().default('22:30 - 07:00'),
  // Cleanliness (1-5)
  bedroomCleanliness: integer('bedroom_cleanliness').notNull().default(4),
  bathroomCleanliness: integer('bathroom_cleanliness').notNull().default(4),
  kitchenCleanliness: integer('kitchen_cleanliness').notNull().default(4),
  cleaningFrequency: text('cleaning_frequency').notNull().default('Twice a week'),
  organizationPref: text('organization_pref').notNull().default('Structured'),
  // Noise & Food
  noiseTolerance: text('noise_tolerance').notNull().default('Quiet'),
  foodPreference: text('food_preference').notNull().default('No preference'),
  cookingFrequency: text('cooking_frequency').notNull().default('Daily'),
  sharedCooking: boolean('shared_cooking').notNull().default(false),
  kitchenUsage: text('kitchen_usage').notNull().default('Moderate'),
  // Lifestyle & Social
  smoking: text('smoking').notNull().default('Never'),
  drinking: text('drinking').notNull().default('Social'),
  pets: text('pets').notNull().default('Pet Friendly'),
  gaming: text('gaming').notNull().default('Occasional'),
  music: text('music').notNull().default('Headphones'),
  exercise: text('exercise').notNull().default('Morning'),
  parties: text('parties').notNull().default('Rarely'),
  socialType: text('social_type').notNull().default('Ambivert'),
  privacyPreference: integer('privacy_preference').notNull().default(4),
  guestFrequency: text('guest_frequency').notNull().default('Rarely'),
  // Work/Study & Room
  workSchedule: text('work_schedule').notNull().default('Day Shift (9am-6pm)'),
  workFromHome: text('work_from_home').notNull().default('Hybrid'),
  roomPreference: text('room_preference').notNull().default('Private room'),
  attachedBathroom: boolean('attached_bathroom').notNull().default(true),
  balcony: boolean('balcony').notNull().default(true),
  furnishing: text('furnishing').notNull().default('Semi-furnished'),
  // 12-Dimension Lifestyle DNA (0-100)
  dnaSleepScore: integer('dna_sleep_score').notNull().default(75),
  dnaWakeScore: integer('dna_wake_score').notNull().default(75),
  dnaCleanlinessScore: integer('dna_cleanliness_score').notNull().default(80),
  dnaNoiseScore: integer('dna_noise_score').notNull().default(30),
  dnaSocialScore: integer('dna_social_score').notNull().default(55),
  dnaPrivacyScore: integer('dna_privacy_score').notNull().default(80),
  dnaGuestScore: integer('dna_guest_score').notNull().default(35),
  dnaCookingScore: integer('dna_cooking_score').notNull().default(70),
  dnaSmokingScore: integer('dna_smoking_score').notNull().default(0),
  dnaPetScore: integer('dna_pet_score').notNull().default(65),
  dnaWorkScheduleScore: integer('dna_work_schedule_score').notNull().default(75),
  dnaBudgetScore: integer('dna_budget_score').notNull().default(60),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const properties = pgTable('properties', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  city: text('city').notNull(),
  locality: text('locality').notNull(),
  address: text('address').notNull(),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  monthlyRent: integer('monthly_rent').notNull(),
  deposit: integer('deposit').notNull(),
  utilitiesMonthly: integer('utilities_monthly').notNull(),
  roomType: text('room_type').notNull(),
  furnishing: text('furnishing').notNull(),
  attachedBathroom: boolean('attached_bathroom').notNull().default(true),
  balcony: boolean('balcony').notNull().default(false),
  availableRooms: integer('available_rooms').notNull().default(1),
  imageUrl: text('image_url'),
  amenities: text('amenities').notNull().default('Wi-Fi,Washing Machine,Kitchen'),
  nearbyTechParks: text('nearby_tech_parks').notNull().default('Central Metro'),
  ownerName: text('owner_name').notNull().default('Verified Host'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const connections = pgTable('connections', {
  id: serial('id').primaryKey(),
  requesterId: integer('requester_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  receiverId: integer('receiver_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull().default('pending'),
  compatibilityScore: integer('compatibility_score').notNull().default(80),
  conflictRisk: text('conflict_risk').notNull().default('Low'),
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  senderId: integer('sender_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  receiverId: integer('receiver_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const feedbackAndReports = pgTable('feedback_and_reports', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetUserId: integer('target_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  kind: text('kind').notNull(),
  rating: integer('rating'),
  outcome: text('outcome').notNull(),
  comment: text('comment'),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const agreements = pgTable('agreements', {
  id: serial('id').primaryKey(),
  creatorId: integer('creator_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  partnerUserId: integer('partner_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  propertyId: integer('property_id').references(() => properties.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  monthlyRentTotal: integer('monthly_rent_total').notNull(),
  rentSplitRatio: text('rent_split_ratio').notNull(),
  quietHours: text('quiet_hours').notNull(),
  guestPolicy: text('guest_policy').notNull(),
  cleaningRotation: text('cleaning_rotation').notNull(),
  contentMarkdown: text('content_markdown').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  weightsJson: text('weights_json').notNull(),
  minCompatibilityThreshold: integer('min_compatibility_threshold')
    .notNull()
    .default(55),
  enableAiExplanations: boolean('enable_ai_explanations')
    .notNull()
    .default(true),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one }) => ({
  lifestyleProfile: one(lifestyleProfiles, {
    fields: [users.id],
    references: [lifestyleProfiles.userId],
  }),
}));

export const lifestyleProfilesRelations = relations(
  lifestyleProfiles,
  ({ one }) => ({
    user: one(users, {
      fields: [lifestyleProfiles.userId],
      references: [users.id],
    }),
  })
);
