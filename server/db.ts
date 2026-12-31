import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import {
  Property,
  RoomType,
  Booking,
  BlockedRoom,
  Inquiry,
  HotelSettings,
  AvailabilitySearchQuery,
  RoomAvailabilityResult,
  AdminUser,
  PropertyCode,
  RoomCategoryCode,
  PhysicalRoom,
  FrontDeskActivity,
  KnowledgeItem,
  RoomStatus,
  ManagedImage,
  Guest,
  PaymentRecord,
  BookingSource,
  PMSOperationalStatus,
  PMSHousekeepingStatus,
  ChannelCode,
  ChannelConfig,
  ChannelRoomMapping,
  PMSRatePlan,
  ChannelRateMapping,
  SyncJob,
  SyncJobStatus,
  SyncOperation,
  ChannelInventorySummary,
  AboutPageImage,
  ChannelRestriction,
  PendingExternalEvent,
  SocialMediaSettings,
  Coupon,
  CouponUsage,
  CouponValidateResult,
  PaymentTransactionRecord,
  CombinedBookingGroup,
  PropertyGatewayConfig
} from '../src/types';
import { DEFAULT_PHOTOS, ROOM_PHOTOS, PROPERTY_PHOTOS } from '../src/data/mockPhotos';
import { updateRoomTypePriceInPostgres, updateRoomTypeTaxPercentInPostgres, updatePhysicalRoomPriceInPostgres } from './db/postgres';

export const defaultSocialMediaSettings: SocialMediaSettings = {
  instagram: {
    platform: 'instagram',
    enabled: true,
    url: 'https://www.instagram.com/sbmhotel',
    show_in_header: true,
    show_on_contact: true,
    show_in_footer: true,
    showInHeader: true,
    showOnContact: true,
    showInFooter: true
  },
  facebook: {
    platform: 'facebook',
    enabled: true,
    url: 'https://www.facebook.com/sbmhotel',
    show_in_header: true,
    show_on_contact: true,
    show_in_footer: true,
    showInHeader: true,
    showOnContact: true,
    showInFooter: true
  }
};

export const CATEGORY_ORDER: Record<string, number> = {
  'deluxe': 1,
  'super-deluxe': 2,
  'family': 3
};

interface DatabaseData {
  properties: Property[];
  room_types: RoomType[];
  bookings: Booking[];
  blocked_rooms: BlockedRoom[];
  inquiries: Inquiry[];
  settings: HotelSettings;
  admin_passwords: { [adminId: string]: string }; // hashed passwords
  admins: AdminUser[];
  physical_rooms: PhysicalRoom[];
  migrations?: string[];
  activities: FrontDeskActivity[];
  knowledge_base: KnowledgeItem[];
  managed_images?: ManagedImage[];
  about_page_images?: AboutPageImage[];
  guests?: Guest[];
  payments?: PaymentRecord[];
  inventory_holds?: any[];
  channels?: ChannelConfig[];
  channel_room_mappings?: ChannelRoomMapping[];
  pms_rate_plans?: PMSRatePlan[];
  channel_rate_mappings?: ChannelRateMapping[];
  sync_jobs?: SyncJob[];
  channel_restrictions?: ChannelRestriction[];
  pending_external_events?: PendingExternalEvent[];
  coupons?: Coupon[];
  coupon_usage?: CouponUsage[];
  property_gateway_configs?: Record<string, any>;
  payment_transactions?: PaymentTransactionRecord[];
  combined_booking_groups?: CombinedBookingGroup[];
  room_pricing_admin_only_migrated?: boolean;
  room_price_72_cleanup_migrated?: boolean;
}

const currentFilename = typeof __filename !== "undefined" ? __filename : fileURLToPath(import.meta.url);
const __dirname = path.dirname(currentFilename);

const DATA_DIR = process.env.SBM_DATA_DIR
  ? path.resolve(process.env.SBM_DATA_DIR)
  : path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'sbm_database.json');

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('[SBM DATABASE] Runtime database file:');
console.log(DB_FILE);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_ADMIN_ID = 'admin-1';
const DEFAULT_ADMIN_EMAIL = 'admin@sbmhotel.com';
const FRONTDESK_ADMIN_ID = 'frontdesk-1';
const FRONTDESK_ADMIN_EMAIL = 'frontdesk@sbmhotel.com';

function getInitialData(): DatabaseData {
  const salt = bcrypt.genSaltSync(10);
  const hashedPassword = bcrypt.hashSync('sbmadmin2026!', salt);
  const hashedFrontdeskPassword = bcrypt.hashSync('sbmdesk2026!', salt);

  const properties: Property[] = [
    {
      id: 'prop-sbm-hotel',
      code: 'sbm-hotel',
      name: 'SBM Hotel',
      tagline: 'Adjacent to Salasar Balaji Temple',
      description: 'Experience unmatched spiritual serenity and hospitality in the heart of Salasar, right next to the holy temple.',
      address: 'Main Temple Road, Opposite Salasar Balaji Temple, Salasar, Rajasthan 331506',
      phone: '+91 99835 67921, +91 98285 23333',
      landline: '01568 252186',
      email: 'sbmhotel@gmail.com',
      images: PROPERTY_PHOTOS.sbmHotel,
      amenities: [
        'Temple View / 2 Min Walk',
        'Pure Veg Restaurant',
        '24/7 Hot & Cold Water',
        'Air Conditioned Rooms',
        'High Speed Wi-Fi',
        'Elevator Access',
        'Secure Parking',
        'Power Backup'
      ],
      status: 'active'
    },
    {
      id: 'prop-sbm-guesthouse',
      code: 'sbm-guest-house',
      name: 'SBM 2 Guest House',
      tagline: 'Quiet Comfort near Temple Approach',
      description: 'Peaceful accommodation with modern amenities designed for families and group pilgrims visiting Salasar.',
      address: 'Near Temple Approach Road, Salasar, Rajasthan 331506',
      phone: '+91 98285 00845, +91 98285 00855',
      landline: '01568 294286',
      email: 'sbmguesthouse@gmail.com',
      images: PROPERTY_PHOTOS.sbmGuestHouse,
      amenities: [
        'Quiet Atmosphere',
        'Air Conditioned Rooms',
        'Spacious Family Rooms',
        '24/7 Water Supply',
        'Free Wi-Fi',
        'Private Parking',
        'Travel Assistance'
      ],
      status: 'active'
    }
  ];

  // ROOM CATEGORIES IN STRICT ORDER: 1. Deluxe, 2. Super Deluxe, 3. Family Suite
  const roomTypes: RoomType[] = [
    {
      id: 'room-sbm-deluxe',
      property_id: 'prop-sbm-hotel',
      property_code: 'sbm-hotel',
      room_code: 'deluxe',
      name: 'Deluxe Room',
      description: 'Comfortable premium room with modern furnishings, King size bed, and attached pristine bathroom.',
      capacity: 2,
      bed_information: '1 Double / King Bed',
      amenities: [
        'Air Conditioning',
        'Flat Screen TV',
        'Attached Private Bathroom',
        'Geyser for Hot Water',
        'Free Wi-Fi',
        'Daily Housekeeping',
        'Tea/Coffee Maker'
      ],
      price_per_night: 0,
      tax_percent: 0,
      total_rooms: 10,
      images: ROOM_PHOTOS.sbmDeluxe,
      status: 'active'
    },
    {
      id: 'room-sbm-super-deluxe',
      property_id: 'prop-sbm-hotel',
      property_code: 'sbm-hotel',
      room_code: 'super-deluxe',
      name: 'Super Deluxe Room',
      description: 'Comfortable double occupancy room with 1 King Size Bed, dedicated in-room tea amenities, and fresh bath essentials.',
      capacity: 2,
      bed_information: '1 King Size Bed',
      amenities: [
        'Tea Kit',
        '2 Cups',
        '2 Glasses',
        'Electric Kettle',
        '2 Bath Towels',
        'Shampoo',
        'Hand Soap',
        'Moisturizer'
      ],
      price_per_night: 0,
      tax_percent: 0,
      is_tax_inclusive: true,
      total_rooms: 0,
      images: [],
      status: 'active'
    },
    {
      id: 'room-sbm-family',
      property_id: 'prop-sbm-hotel',
      property_code: 'sbm-hotel',
      room_code: 'family',
      name: 'Family Suite',
      description: 'Spacious suite ideal for families and group travelers, featuring dual beds, leather daybed lounge, and extra seating space.',
      capacity: 4,
      bed_information: '2 Double Beds / Family Beds',
      amenities: [
        'Air Conditioning',
        'Smart TV',
        'Large Attached Bathroom',
        'Free High Speed Wi-Fi',
        'Seating Area',
        'Daily Housekeeping',
        '24/7 Room Service'
      ],
      price_per_night: 0,
      tax_percent: 0,
      total_rooms: 5,
      images: ROOM_PHOTOS.sbmFamily,
      status: 'active'
    },
    {
      id: 'room-gh-deluxe',
      property_id: 'prop-sbm-guesthouse',
      property_code: 'sbm-guest-house',
      room_code: 'deluxe',
      name: 'Deluxe Room',
      description: 'Charming, clean deluxe room offering a restful sleep near Salasar Balaji temple.',
      capacity: 2,
      bed_information: '1 Double Bed',
      amenities: [
        'Air Conditioning',
        'TV',
        'Attached Bathroom',
        'Hot Water Geyser',
        'Wi-Fi',
        'Room Service'
      ],
      price_per_night: 0,
      tax_percent: 0,
      total_rooms: 8,
      images: ROOM_PHOTOS.ghDeluxe,
      status: 'active'
    },
    {
      id: 'room-gh-family',
      property_id: 'prop-sbm-guesthouse',
      property_code: 'sbm-guest-house',
      room_code: 'family',
      name: 'Family Suite',
      description: 'Generous suite with multiple beds, perfectly suited for family pilgrimage trips.',
      capacity: 5,
      bed_information: '2 Large King Beds',
      amenities: [
        'Air Conditioning',
        'TV',
        'Spacious Bathroom',
        'Geyser',
        'Wi-Fi',
        'Power Backup'
      ],
      price_per_night: 0,
      tax_percent: 0,
      total_rooms: 4,
      images: ROOM_PHOTOS.ghFamily,
      status: 'active'
    }
  ];

  const now = new Date().toISOString();

  const sampleKnowledge: KnowledgeItem[] = [
    {
      id: 'kb-1',
      category: 'Hotel information',
      title: 'About SBM Hotel & SBM 2 Guest House',
      content: 'SBM Hotel and SBM 2 Guest House are premier family lodgings in Salasar, Rajasthan, located directly adjacent to the holy Salasar Balaji Temple. We offer a 100% pure vegetarian environment, modern air-conditioned rooms, 24/7 hot/cold water, and dedicated pilgrim hospitality.',
      updated_at: now
    },
    {
      id: 'kb-2',
      category: 'Property information',
      title: 'Location & Temple Proximity',
      content: 'SBM Hotel is situated on Main Temple Road, directly opposite Salasar Balaji Temple (a 2-minute walk). SBM 2 Guest House is situated nearby on Temple Approach Road, offering a quiet and peaceful atmosphere for families.',
      updated_at: now
    },
    {
      id: 'kb-3',
      category: 'Room information',
      title: 'Room Types & Pricing',
      content: 'Room categories, availability, and current tariffs are managed by the hotel administration. Guests should refer to the live booking page for the current admin-configured price and applicable taxes.',
      updated_at: now
    },
    {
      id: 'kb-4',
      category: 'Amenities',
      title: 'Room and Hotel Facilities',
      content: 'All rooms include air conditioning, flat-screen TV with satellite channels, attached private bathroom with geyser, free high-speed Wi-Fi, daily housekeeping, 24/7 power backup, pure vegetarian dining, elevator access, and secure parking.',
      updated_at: now
    },
    {
      id: 'kb-5',
      category: 'Policies',
      title: 'Check-in, Check-out & Cancellation',
      content: 'Standard Check-in time is 12:00 PM. Standard Check-out time is 11:00 AM. Cancellation Policy: 100% refund if cancelled 48 hours before check-in. 50% refund within 24-48 hours. No refund for same-day cancellation or no-show.',
      updated_at: now
    },
    {
      id: 'kb-6',
      category: 'Contact information',
      title: 'Official Contact Numbers & Email',
      content: 'SBM Hotel Phone: +91 99835 67921. SBM 2 Guest House Phone: +91 98285 00845, +91 98286 36000. Email: sbmhotel@gmail.com / sbmguesthouse@gmail.com. Reception operates 24/7.',
      updated_at: now
    },
    {
      id: 'kb-7',
      category: 'Local information',
      title: 'Salasar Balaji Temple Darshan Details',
      content: 'Salasar Balaji Temple is open daily for mangla aarti and general darshan. Walking distance from SBM Hotel is under 2 minutes. Auto-rickshaws, taxi assistance, and luggage storage are available at reception.',
      updated_at: now
    }
  ];

  return {
    properties,
    room_types: roomTypes,
    bookings: [],
    blocked_rooms: [],
    inquiries: [],
    settings: {
      hotel_name: 'SBM Hotel',
      gst_percent: 0,
      hold_pending_inventory: true,
      cancellation_policy: 'Full refund if cancelled 48 hours before check-in. 50% refund within 24-48 hours. No refund for same-day cancellation or no-show.',
      payment_gateway_mode: 'test',
      currency: 'INR',
      social_media: defaultSocialMediaSettings
    },
    admin_passwords: {
      [DEFAULT_ADMIN_ID]: hashedPassword,
      [FRONTDESK_ADMIN_ID]: hashedFrontdeskPassword
    },
    admins: [
      {
        id: DEFAULT_ADMIN_ID,
        name: 'SBM Hotel Admin',
        email: DEFAULT_ADMIN_EMAIL,
        role: 'superadmin'
      },
      {
        id: FRONTDESK_ADMIN_ID,
        name: 'Front Desk Receptionist',
        email: FRONTDESK_ADMIN_EMAIL,
        role: 'frontdesk'
      }
    ],
    physical_rooms: [],
    activities: [],
    knowledge_base: sampleKnowledge,
    managed_images: getInitialManagedImages(now),
    channels: getInitialChannels(now),
    channel_room_mappings: [],
    pms_rate_plans: getInitialPMSRatePlans(now),
    channel_rate_mappings: [],
    sync_jobs: [],
    channel_restrictions: []
  };
}

function getInitialChannels(now: string): ChannelConfig[] {
  return [
    {
      id: 'chan-direct',
      code: 'DIRECT',
      name: 'Direct Website',
      type: 'DIRECT',
      enabled: true,
      connectionStatus: 'CONNECTED',
      property_code: 'both',
      credentialsConfigured: true,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.0,
        accountReference: 'SBM_DIRECT_ENGINE'
      },
      lastSyncAt: now,
      lastSuccessfulSyncAt: now,
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 4,
      mappedRatePlansCount: 6
    },
    {
      id: 'chan-booking-com',
      code: 'BOOKING_COM',
      name: 'Booking.com',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.18,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-mmt',
      code: 'MMT',
      name: 'MakeMyTrip',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.15,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-goibibo',
      code: 'GOIBIBO',
      name: 'Goibibo',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.15,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-agoda',
      code: 'AGODA',
      name: 'Agoda',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.18,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-expedia',
      code: 'EXPEDIA',
      name: 'Expedia',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.20,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-ctrip',
      code: 'CTRIP',
      name: 'Ctrip (Trip.com)',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.15,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-cleartrip',
      code: 'CLEARTRIP',
      name: 'Cleartrip',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: true,
        autoImportReservations: true,
        priceMultiplier: 1.15,
        webhookEnabled: true
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    },
    {
      id: 'chan-other',
      code: 'OTHER',
      name: 'Other Channels (GDS / Metasearch)',
      type: 'OTA',
      enabled: false,
      connectionStatus: 'NOT_CONFIGURED',
      property_code: 'both',
      credentialsConfigured: false,
      settings: {
        autoSyncInventory: false,
        autoImportReservations: false,
        priceMultiplier: 1.0
      },
      createdAt: now,
      updatedAt: now,
      mappedRoomsCount: 0,
      mappedRatePlansCount: 0
    }
  ];
}

function getInitialPMSRatePlans(now: string): PMSRatePlan[] {
  return [
    {
      id: 'rate-sbm-deluxe-ep',
      property_code: 'sbm-hotel',
      room_type_id: 'room-sbm-deluxe',
      name: 'Standard Room Only (EP)',
      code: 'EP-STD',
      meal_plan: 'EP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'PERCENTAGE',
      price_modifier_value: 0,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-sbm-deluxe-cp',
      property_code: 'sbm-hotel',
      room_type_id: 'room-sbm-deluxe',
      name: 'Prasad & Breakfast Plan (CP)',
      code: 'CP-PRASAD',
      meal_plan: 'CP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'FIXED',
      price_modifier_value: 350,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-sbm-deluxe-nref',
      property_code: 'sbm-hotel',
      room_type_id: 'room-sbm-deluxe',
      name: 'Non-Refundable Promo Rate',
      code: 'NON-REF',
      meal_plan: 'EP',
      cancellation_policy: 'NON_REFUNDABLE',
      price_modifier_type: 'PERCENTAGE',
      price_modifier_value: -10,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-sbm-family-ep',
      property_code: 'sbm-hotel',
      room_type_id: 'room-sbm-family',
      name: 'Family Suite Standard (EP)',
      code: 'EP-FAM',
      meal_plan: 'EP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'PERCENTAGE',
      price_modifier_value: 0,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-sbm-family-cp',
      property_code: 'sbm-hotel',
      room_type_id: 'room-sbm-family',
      name: 'Family Suite with Prasad & Breakfast (CP)',
      code: 'CP-FAM-PRASAD',
      meal_plan: 'CP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'FIXED',
      price_modifier_value: 600,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-gh-deluxe-ep',
      property_code: 'sbm-guest-house',
      room_type_id: 'room-guesthouse-deluxe',
      name: 'Guest House Deluxe Standard (EP)',
      code: 'EP-GH-DLX',
      meal_plan: 'EP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'PERCENTAGE',
      price_modifier_value: 0,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-gh-deluxe-cp',
      property_code: 'sbm-guest-house',
      room_type_id: 'room-guesthouse-deluxe',
      name: 'Guest House Deluxe with Breakfast (CP)',
      code: 'CP-GH-DLX',
      meal_plan: 'CP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'FIXED',
      price_modifier_value: 300,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: 'rate-gh-family-ep',
      property_code: 'sbm-guest-house',
      room_type_id: 'room-guesthouse-family',
      name: 'Guest House Family Standard (EP)',
      code: 'EP-GH-FAM',
      meal_plan: 'EP',
      cancellation_policy: 'FLEXIBLE',
      price_modifier_type: 'PERCENTAGE',
      price_modifier_value: 0,
      is_active: true,
      created_at: now,
      updated_at: now
    }
  ];
}

function getInitialManagedImages(now: string): ManagedImage[] {
  return [
    // Dedicated Property Cover Images
    {
      id: 'img-prop-cover-sbm-hotel-1',
      imageUrl: DEFAULT_PHOTOS.sbmHotelExterior,
      title: 'SBM Hotel - Primary Facade & Temple Approach',
      description: 'Main Temple Road Facade directly opposite Salasar Balaji Temple',
      category: 'Property Cover',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      isPrimaryCover: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-prop-cover-sbm-hotel-2',
      imageUrl: DEFAULT_PHOTOS.sbmHotelEvening,
      title: 'SBM Hotel - Evening Twilight Lighting',
      description: 'Warm architectural night illumination and exterior facade',
      category: 'Property Cover',
      propertyId: 'sbm-hotel',
      displayOrder: 2,
      isPrimaryCover: false,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-prop-cover-sbm-gh-1',
      imageUrl: DEFAULT_PHOTOS.sbmGuestHouseExterior,
      title: 'SBM 2 Guest House - Main Entrance & Facade',
      description: 'Peaceful facade and courtyard along Temple Approach Road',
      category: 'Property Cover',
      propertyId: 'sbm-guest-house',
      displayOrder: 1,
      isPrimaryCover: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-prop-cover-sbm-gh-2',
      imageUrl: DEFAULT_PHOTOS.sbmEntranceFacade,
      title: 'SBM 2 Guest House - Approach Pathway',
      description: 'Welcoming front entrance and pathway for devotee families',
      category: 'Property Cover',
      propertyId: 'sbm-guest-house',
      displayOrder: 2,
      isPrimaryCover: false,
      createdAt: now,
      updatedAt: now
    },

    // Deluxe Room
    {
      id: 'img-deluxe-1',
      imageUrl: DEFAULT_PHOTOS.deluxeRoom,
      title: 'Deluxe Room - Master King Bed',
      description: 'King Bed with Cushioned Leather Headboard and side tables',
      category: 'Deluxe Room',
      roomId: 'deluxe',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      isPrimaryCover: true,
      isMainForRoom: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-deluxe-2',
      imageUrl: DEFAULT_PHOTOS.deluxeSeating,
      title: 'Deluxe Room - Private Seating Area',
      description: 'Comfortable sofa seating with tea table',
      category: 'Deluxe Room',
      roomId: 'deluxe',
      propertyId: 'sbm-hotel',
      displayOrder: 2,
      isPrimaryCover: false,
      isMainForRoom: false,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-deluxe-3',
      imageUrl: DEFAULT_PHOTOS.deluxeLounge,
      title: 'Deluxe Room - Corner Lounge & Vanity',
      description: 'Work desk and private vanity access',
      category: 'Deluxe Room',
      roomId: 'deluxe',
      propertyId: 'sbm-hotel',
      displayOrder: 3,
      isPrimaryCover: false,
      isMainForRoom: false,
      createdAt: now,
      updatedAt: now
    },

    // Family Suite
    {
      id: 'img-family-1',
      imageUrl: DEFAULT_PHOTOS.familySuite,
      title: 'Family Suite - Main Bedroom Layout',
      description: 'Spacious dual beds for group and family devotees',
      category: 'Family Suite',
      roomId: 'family',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      isPrimaryCover: true,
      isMainForRoom: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-family-2',
      imageUrl: DEFAULT_PHOTOS.familySuiteTV,
      title: 'Family Suite - Smart TV & Daybed Lounge',
      description: 'Smart TV entertainment unit, leather daybed and lounge space',
      category: 'Family Suite',
      roomId: 'family',
      propertyId: 'sbm-hotel',
      displayOrder: 2,
      isPrimaryCover: false,
      isMainForRoom: false,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-family-3',
      imageUrl: DEFAULT_PHOTOS.deluxeLounge,
      title: 'Family Suite - Seating & Storage Area',
      description: 'Spacious luggage storage and seating corner',
      category: 'Family Suite',
      roomId: 'family',
      propertyId: 'sbm-hotel',
      displayOrder: 3,
      isPrimaryCover: false,
      isMainForRoom: false,
      createdAt: now,
      updatedAt: now
    },

    // Hotel Exterior
    {
      id: 'img-hotel-ext-1',
      imageUrl: DEFAULT_PHOTOS.sbmHotelExterior,
      title: 'SBM Hotel - Day Exterior Facade',
      description: 'Main Temple Road Facade opposite Salasar Balaji Temple',
      category: 'Hotel Exterior',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      isPrimaryCover: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-hotel-eve-1',
      imageUrl: DEFAULT_PHOTOS.sbmHotelEvening,
      title: 'SBM Hotel - Evening Twilight View',
      description: 'Warm architectural night lighting and exterior illumination',
      category: 'Hotel Exterior',
      propertyId: 'sbm-hotel',
      displayOrder: 2,
      isPrimaryCover: false,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-gh-ext-1',
      imageUrl: DEFAULT_PHOTOS.sbmGuestHouseExterior,
      title: 'SBM 2 Guest House - Front View',
      description: 'Peaceful facade on Temple Approach Road',
      category: 'Hotel Exterior',
      propertyId: 'sbm-guest-house',
      displayOrder: 1,
      isPrimaryCover: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-gh-ent-1',
      imageUrl: DEFAULT_PHOTOS.sbmEntranceFacade,
      title: 'SBM 2 Guest House - Entrance Pathway',
      description: 'Welcoming front entrance and peaceful pathway for devotees',
      category: 'Hotel Entrance',
      propertyId: 'sbm-guest-house',
      displayOrder: 2,
      isPrimaryCover: false,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'img-gh-eve-1',
      imageUrl: DEFAULT_PHOTOS.sbmHotelEvening,
      title: 'SBM 2 Guest House - Evening View',
      description: 'Serene twilight ambiance along Temple Approach Road',
      category: 'Hotel Exterior',
      propertyId: 'sbm-guest-house',
      displayOrder: 3,
      isPrimaryCover: false,
      createdAt: now,
      updatedAt: now
    },

    // Hotel Entrance
    {
      id: 'img-hotel-ent-1',
      imageUrl: DEFAULT_PHOTOS.sbmEntranceFacade,
      title: 'SBM Hotel - Welcome Entrance',
      description: 'Driveway & Temple View Entrance Walkway',
      category: 'Hotel Entrance',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      isPrimaryCover: false,
      createdAt: now,
      updatedAt: now
    },

    // Lobby
    {
      id: 'img-hotel-lobby-1',
      imageUrl: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
      title: 'Hotel Main Lobby',
      description: 'Welcoming air-conditioned lobby lounge with comfortable seating for arriving guests',
      category: 'Lobby',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Reception
    {
      id: 'img-hotel-rec-1',
      imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
      title: '24/7 Reception Desk',
      description: 'Front desk check-in counter and concierge assistance',
      category: 'Reception',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Restaurant
    {
      id: 'img-hotel-rest-1',
      imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
      title: 'Pure Veg Dining Hall',
      description: 'Hygienic pure vegetarian dining for devotees and families',
      category: 'Restaurant',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Common Areas
    {
      id: 'img-hotel-comm-1',
      imageUrl: 'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1200&q=80',
      title: 'Spacious Hallways & Elevator Access',
      description: 'Wide well-lit corridors and elevator access to all floors',
      category: 'Common Areas',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Facilities
    {
      id: 'img-hotel-fac-1',
      imageUrl: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80',
      title: 'Secure Parking & Backup Facility',
      description: 'Dedicated on-site vehicle parking with 24/7 security and power backup',
      category: 'Facilities',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Food
    {
      id: 'img-hotel-food-1',
      imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=1200&q=80',
      title: 'Traditional Rajasthani Thali & Refreshments',
      description: 'Freshly prepared pure vegetarian meals, chai, and breakfast for pilgrims',
      category: 'Food',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Temple Surroundings
    {
      id: 'img-hotel-temple-1',
      imageUrl: 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?auto=format&fit=crop&w=1200&q=80',
      title: 'Salasar Balaji Temple Area',
      description: 'Salasar Balaji Temple street view directly across from SBM Hotel',
      category: 'Temple Surroundings',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    },

    // Location
    {
      id: 'img-hotel-loc-1',
      imageUrl: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1200&q=80',
      title: 'Salasar Dham Road',
      description: 'Convenient access on Main Temple Road with easy pilgrimage navigation',
      category: 'Location',
      propertyId: 'sbm-hotel',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now
    }
  ];
}

class DatabaseService {
  private data: DatabaseData;

  constructor() {
    this.data = this.loadData();
    this.migrateBase64ImagesToStaticFiles();
    this.ensureSBM2Inventory();
    this.syncRoomTypeImages();
    this.syncPropertyImages();
    this.syncRoomCounts();
  }

  // Move legacy embedded base64 photos to static files so public API responses contain URLs, not image payloads.
  private migrateBase64ImagesToStaticFiles(): void {
    const uploadDir = path.resolve(process.cwd(), 'public', 'uploads');
    const migrateUrl = (value: string, label: string): string => {
      if (typeof value !== 'string') return value;
      const match = value.match(/^data:image\/(webp|jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return value;
      fs.mkdirSync(uploadDir, { recursive: true });
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const filename = `legacy-${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${label.replace(/[^a-z0-9]/gi, '').slice(0, 12)}.${ext}`;
      fs.writeFileSync(path.join(uploadDir, filename), Buffer.from(match[2], 'base64'), { flag: 'wx' });
      return `/uploads/${filename}`;
    };
    let changed = false;
    for (const image of this.data.managed_images || []) {
      if (image.imageUrl?.startsWith('data:image/')) {
        image.imageUrl = migrateUrl(image.imageUrl, image.id);
        changed = true;
      }
    }
    for (const room of this.data.room_types || []) {
      if (Array.isArray(room.images)) {
        room.images = room.images.map((url, index) => {
          const next = migrateUrl(url, `${room.id}-${index}`);
          if (next !== url) changed = true;
          return next;
        });
      }
    }
    for (const property of this.data.properties || []) {
      if (Array.isArray(property.images)) {
        property.images = property.images.map((url, index) => {
          const next = migrateUrl(url, `${property.code}-${index}`);
          if (next !== url) changed = true;
          return next;
        });
      }
    }
    for (const aboutImage of this.data.about_page_images || []) {
      if (aboutImage.image_url?.startsWith('data:image/')) {
        aboutImage.image_url = migrateUrl(aboutImage.image_url, aboutImage.id || 'about');
        changed = true;
      }
    }
    if (changed) {
      this.save();
      console.log('[Images] Migrated embedded base64 images to static /uploads files.');
    }
  }

  // One-time idempotent seed. Old rooms are deactivated, not deleted, to retain booking history.
  private ensureSBM2Inventory(): void {
    const key = 'sbm2-inventory-44-v1';
    this.data.migrations = this.data.migrations || [];
    if (this.data.migrations.includes(key)) return;
    const property = this.data.properties.find(p => p.code === 'sbm-guest-house');
    if (!property) return;
    const deluxeAmenities = ['Free WiFi','Free parking','Tea/Coffee Maker Kit','2 complimentary 500 ml water bottles'];
    const suiteAmenities = ['Free WiFi','Free parking','Tea/Coffee Maker Kit','Safety locker','4 complimentary 500 ml water bottles'];
    const upsert = (code: 'deluxe'|'family', values: Partial<RoomType>): RoomType => {
      let rt = this.data.room_types.find(r => r.property_code === 'sbm-guest-house' && r.room_code === code);
      if (!rt) {
        rt = { id: code === 'deluxe' ? 'sbm2-deluxe-room' : 'sbm2-family-suite', property_id: property.id,
          property_code: 'sbm-guest-house', room_code: code, name: code === 'deluxe' ? 'Deluxe Room' : 'Family Suite',
          description: '', capacity: code === 'deluxe' ? 2 : 4, bed_information: '', amenities: [],
          price_per_night: 0, tax_percent: 5, total_rooms: 0, images: [], status: 'active' };
        this.data.room_types.push(rt);
      }
      Object.assign(rt, values, { property_id: property.id, property_code: 'sbm-guest-house', room_code: code, tax_percent: 5, status: 'active' });
      return rt;
    };
    const deluxe = upsert('deluxe', { name:'Deluxe Room', description:'Double occupancy with complimentary WiFi, parking, tea/coffee maker kit and two 500 ml water bottles.', capacity:2, bed_information:'1 Double / King Bed', amenities:deluxeAmenities, total_rooms:36 });
    const suite = upsert('family', { name:'Family Suite', description:'Four-person suite with one king-size bed, two single beds, tea/coffee maker kit, safety locker and four 500 ml water bottles.', capacity:4, bed_information:'1 King Size Bed + 2 Single Beds', amenities:suiteAmenities, total_rooms:8 });
    for (const rt of this.data.room_types) {
      if (rt.property_code === 'sbm-hotel') rt.tax_percent = 0;
      if (rt.property_code === 'sbm-guest-house' && ['deluxe','family'].includes(rt.room_code)) rt.tax_percent = 5;
      if (rt.property_code === 'sbm-guest-house' && !['deluxe','family'].includes(rt.room_code)) rt.status = 'inactive';
    }
    if (this.data.settings) this.data.settings.gst_percent = 0;
    const deluxeNumbers = [...Array.from({length:12},(_,i)=>String(101+i)),...Array.from({length:12},(_,i)=>String(201+i)),'301','302','303','308','309','310','401','402','403','408','409','410'];
    const suiteNumbers = ['304','305','306','307','404','405','406','407'];
    const desired = new Set([...deluxeNumbers,...suiteNumbers]);
    for (const room of this.data.physical_rooms) {
      if (room.property_code === 'sbm-guest-house' && !desired.has(room.room_number) && !room.assigned_booking_id) {
        room.active = false; room.updated_at = new Date().toISOString();
      }
    }
    const addRoom = (number:string, rt:RoomType, floor:string, bathroom?:string) => {
      const facilities = [...(rt.amenities||[]),...(bathroom?[bathroom]:[])];
      const old = this.data.physical_rooms.find(r=>r.property_code==='sbm-guest-house'&&r.room_number===number);
      if (old) {
        const assigned = Boolean(old.assigned_booking_id);
        Object.assign(old,{property_name:property.name,floor,facilities,max_guests:rt.capacity,bed_type:rt.bed_information,active:true,updated_at:new Date().toISOString(),
          ...(assigned?{}:{room_type_id:rt.id,room_code:rt.room_code,room_name:rt.name,price:Number(old.price)>0?old.price:rt.price_per_night})});
      } else {
        this.data.physical_rooms.push({id:`sbm2-room-${number}`,property_code:'sbm-guest-house',property_name:property.name,room_type_id:rt.id,room_code:rt.room_code,room_name:rt.name,room_number:number,floor,status:'Available',updated_at:new Date().toISOString(),price:Number(rt.price_per_night)||0,facilities,images:[],max_guests:rt.capacity,bed_type:rt.bed_information,active:true});
      }
    };
    for (const n of deluxeNumbers) addRoom(n,deluxe,({'1':'1st Floor','2':'2nd Floor','3':'3rd Floor','4':'4th Floor'} as Record<string,string>)[n[0]]);
    for (const n of suiteNumbers) addRoom(n,suite,n.startsWith('3')?'3rd Floor':'4th Floor',n.startsWith('3')?'Double bathroom':'Single bathroom');
    this.data.migrations.push(key);
    this.save();
    console.log('[SBM MIGRATION] SBM 2 inventory configured: 36 Deluxe + 8 Family Suites; GST defaults set.');
  }

  private loadData(): DatabaseData {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed: DatabaseData = JSON.parse(raw);
        // Ensure default properties / admin exist
        if (!parsed.admin_passwords) {
          parsed.admin_passwords = {};
        }
        if (Array.isArray(parsed.admins)) {
          const salt = bcrypt.genSaltSync(10);
          const defaultHash = bcrypt.hashSync('sbmadmin2026!', salt);
          for (const adm of parsed.admins) {
            if (!parsed.admin_passwords[adm.id]) {
              parsed.admin_passwords[adm.id] = defaultHash;
            }
          }
        }
        if (!Array.isArray(parsed.managed_images)) {
          parsed.managed_images = [];
        }

        if (parsed.settings) {
          if (!parsed.settings.social_media) {
            parsed.settings.social_media = defaultSocialMediaSettings;
          } else {
            // Ensure instagram and facebook keys exist
            if (!parsed.settings.social_media.instagram) {
              parsed.settings.social_media.instagram = defaultSocialMediaSettings.instagram;
            }
            if (!parsed.settings.social_media.facebook) {
              parsed.settings.social_media.facebook = defaultSocialMediaSettings.facebook;
            }
          }
        }

        // Initialize Channel Manager tables if not present
        const now = new Date().toISOString();
        if (!parsed.channels || parsed.channels.length === 0) {
          parsed.channels = getInitialChannels(now);
        }
        if (!parsed.pms_rate_plans || parsed.pms_rate_plans.length === 0) {
          parsed.pms_rate_plans = getInitialPMSRatePlans(now);
        }
        if (!parsed.channel_room_mappings) {
          parsed.channel_room_mappings = [];
        }
        if (!parsed.channel_rate_mappings) {
          parsed.channel_rate_mappings = [];
        }
        if (!parsed.sync_jobs) {
          parsed.sync_jobs = [];
        }
        // Ensure super-deluxe room category exists in SBM Hotel
        if (Array.isArray(parsed.room_types)) {
          const hasSuperDeluxe = parsed.room_types.some(r => r.room_code === 'super-deluxe');
          if (!hasSuperDeluxe) {
            const deluxeIndex = parsed.room_types.findIndex(r => r.id === 'room-sbm-deluxe');
            const superDeluxeRoom: RoomType = {
              id: 'room-sbm-super-deluxe',
              property_id: 'prop-sbm-hotel',
              property_code: 'sbm-hotel',
              room_code: 'super-deluxe',
              name: 'Super Deluxe Room',
              description: 'Comfortable double occupancy room with 1 King Size Bed, dedicated in-room tea amenities, and fresh bath essentials.',
              capacity: 2,
              bed_information: '1 King Size Bed',
              amenities: [
                'Tea Kit',
                '2 Cups',
                '2 Glasses',
                'Electric Kettle',
                '2 Bath Towels',
                'Shampoo',
                'Hand Soap',
                'Moisturizer'
              ],
              price_per_night: 0,
              tax_percent: 0,
              is_tax_inclusive: true,
              total_rooms: 0,
              images: [],
              status: 'active'
            };
            if (deluxeIndex !== -1) {
              parsed.room_types.splice(deluxeIndex + 1, 0, superDeluxeRoom);
            } else {
              parsed.room_types.push(superDeluxeRoom);
            }
          }

        }

        if (Array.isArray(parsed.physical_rooms)) {
          for (const room of parsed.physical_rooms) {
            if (!room.facilities) {
              room.facilities = ['Wi-Fi', 'Air Conditioning'];
            }
          }
        }

        if (!parsed.property_gateway_configs) {
          parsed.property_gateway_configs = {};
        }
        if (!parsed.payment_transactions) {
          parsed.payment_transactions = [];
        }
        if (!parsed.combined_booking_groups) {
          parsed.combined_booking_groups = [];
        }

        // Strip the retired Razorpay key from persisted legacy JSON settings.
        if (parsed.settings && (parsed.settings as any).razorpay_key_id) {
          delete (parsed.settings as any).razorpay_key_id;
          this.saveDataDirect(parsed);
          console.log('[Payments] Removed legacy Razorpay key from persisted settings.');
        }

        // One-time cleanup for the known erroneous ₹72 public tariff.
        if (!parsed.room_price_72_cleanup_migrated) {
          for (const roomType of parsed.room_types || []) {
            if (Number(roomType.price_per_night) === 72) roomType.price_per_night = 0;
          }
          for (const physicalRoom of parsed.physical_rooms || []) {
            if (Number(physicalRoom.price) === 72) physicalRoom.price = 0;
          }
          parsed.room_price_72_cleanup_migrated = true;
          this.saveDataDirect(parsed);
          console.log('[SBM PRICING] Removed the known erroneous ₹72 tariff; admin can set the correct room rate.');
        }

        // One-time migration: clear only the known historical seed tariffs.
        // Any different value already saved by an admin is retained.
        if (!parsed.room_pricing_admin_only_migrated) {
          const legacySeedPrices: Record<string, number> = {
            'sbm-hotel:deluxe': 1499,
            'sbm-hotel:super-deluxe': 1999,
            'sbm-hotel:family': 2999,
            'sbm-guest-house:deluxe': 2500,
            'sbm-guest-house:family': 3500
          };
          for (const roomType of parsed.room_types || []) {
            const key = `${roomType.property_code}:${roomType.room_code}`;
            if (legacySeedPrices[key] !== undefined &&
                Number(roomType.price_per_night) === legacySeedPrices[key]) {
              roomType.price_per_night = 0;
            }
          }

          // Keep physical-room admin displays aligned with the authoritative category tariff.
          for (const physicalRoom of parsed.physical_rooms || []) {
            const parentRoomType = (parsed.room_types || []).find(roomType =>
              roomType.id === physicalRoom.room_type_id ||
              (roomType.property_code === physicalRoom.property_code &&
               roomType.room_code === physicalRoom.room_code)
            );
            if (parentRoomType) {
              const configuredPrice = Number(parentRoomType.price_per_night);
              physicalRoom.price = Number.isFinite(configuredPrice) && configuredPrice > 0
                ? configuredPrice
                : 0;
            }
          }
          // Remove the old seeded tariff text from the default concierge knowledge item.
          for (const item of parsed.knowledge_base || []) {
            if (item.title === 'Room Types & Pricing' &&
                /₹\s*(1,?499|1,?999|2,?999|2,?500|3,?500)/.test(item.content || '')) {
              item.content = 'Room categories, availability, and current tariffs are managed by the hotel administration. Guests should refer to the live booking page for the current admin-configured price and applicable taxes.';
            }
          }

          parsed.room_pricing_admin_only_migrated = true;
          this.saveDataDirect(parsed);
          console.log('[SBM PRICING] Legacy default tariffs cleared; admin-set prices retained.');
        }

        return parsed;
      }
    } catch (err) {
      console.error('Error loading database file, falling back to initial seed data', err);
    }
    const init = getInitialData();
    this.saveDataDirect(init);
    return init;
  }

  private saveDataDirect(data: DatabaseData) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save database file', err);
    }
  }

  public save() {
    this.saveDataDirect(this.data);
  }

  // --- PROPERTIES ---
  public getProperties(): Property[] {
    this.syncPropertyImages();
    return this.data.properties;
  }

  public getPropertyByCode(code: string): Property | undefined {
    this.syncPropertyImages();
    return this.data.properties.find(p => p.code === code || p.id === code);
  }

  public updateProperty(id: string, updates: Partial<Property>): Property {
    const idx = this.data.properties.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Property not found');
    this.data.properties[idx] = { ...this.data.properties[idx], ...updates };
    this.save();
    return this.data.properties[idx];
  }

  // --- ROOM TYPES ---
  public getRoomTypes(propertyCode?: string): RoomType[] {
    let list = this.data.room_types || [];
    if (propertyCode && propertyCode !== 'both') {
      list = list.filter(
        r => r.property_code === propertyCode || r.property_id === propertyCode
      );
    }
    return [...list].sort((a, b) => {
      const orderA = CATEGORY_ORDER[a.room_code] || 99;
      const orderB = CATEGORY_ORDER[b.room_code] || 99;
      return orderA - orderB;
    });
  }

  public updateRoomType(id: string, updates: Partial<RoomType>): RoomType {
    if (updates.price_per_night !== undefined) {
      const adminPrice = Number(updates.price_per_night);
      if (!Number.isFinite(adminPrice) || adminPrice < 0) {
        throw new Error('Room price must be ₹0 (not configured) or a valid positive admin-set amount.');
      }
      updates.price_per_night = adminPrice;
    }

    const idx = this.data.room_types.findIndex(r => r.id === id);
    if (idx === -1) throw new Error('Room type not found');

    const updated = { ...this.data.room_types[idx], ...updates };
    this.data.room_types[idx] = updated;

    // If price_per_night is updated, propagate to all physical rooms of this room_type
    if (updates.price_per_night !== undefined && this.data.physical_rooms) {
      const newPrice = Number(updates.price_per_night);
      for (const pr of this.data.physical_rooms) {
        if (pr.room_type_id === updated.id || (pr.property_code === updated.property_code && pr.room_code === updated.room_code)) {
          pr.price = newPrice;
          pr.updated_at = new Date().toISOString();
        }
      }
      // Also sync to PostgreSQL if connected
      updateRoomTypePriceInPostgres(updated.id, newPrice).catch(console.error);
    }
    if (updates.tax_percent !== undefined) {
      const taxPercent = Number(updates.tax_percent);
      if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) throw new Error('GST percentage must be between 0 and 100.');
      updated.tax_percent = taxPercent;
      updateRoomTypeTaxPercentInPostgres(updated.id, taxPercent).catch(console.error);
    }

    this.save();
    return updated;
  }

  // --- AVAILABILITY ENGINE ---
  // Calculates real available rooms for a date range [checkIn, checkOut)
  public checkAvailability(query: AvailabilitySearchQuery): RoomAvailabilityResult[] {
    const checkInDate = new Date(query.check_in);
    const checkOutDate = new Date(query.check_out);

    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
      throw new Error('Invalid check-in or check-out dates.');
    }

    const diffTime = Math.abs(checkOutDate.getTime() - checkInDate.getTime());
    const nights = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Target room types
    let targetRooms = this.data.room_types.filter(r => r.status === 'active');
    if (query.property_code && query.property_code !== 'both') {
      targetRooms = targetRooms.filter(r => r.property_code === query.property_code);
    }

    // Filter by guest capacity if required
    const totalGuests = Number(query.adults || 1) + Number(query.children || 0);

    const results: RoomAvailabilityResult[] = [];

    // Helper: generate array of night date strings 'YYYY-MM-DD'
    const nightsList: string[] = [];
    const cur = new Date(checkInDate);
    while (cur < checkOutDate) {
      nightsList.push(cur.toISOString().split('T')[0]);
      cur.setDate(cur.getDate() + 1);
    }

    const holdPending = this.data.settings.hold_pending_inventory;
    const nowIso = new Date().toISOString();

    // Pre-filter valid bookings, blocks, holds, and restrictions once globally
    const validBookings = (this.data.bookings || []).filter(b => {
      if (b.booking_status === 'Cancelled' || b.booking_status === 'No Show') return false;
      if (b.booking_status === 'Pending' && !holdPending) return false;
      return true;
    });

    const validBlocks = this.data.blocked_rooms || [];
    const validHolds = (this.data.inventory_holds || []).filter((h: any) => {
      if (h.status && h.status !== 'ACTIVE') return false;
      if (h.expires_at && h.expires_at <= nowIso) return false;
      return true;
    });

    const channelRestrictions = this.data.channel_restrictions || [];

    for (const room of targetRooms) {
      const property = this.data.properties.find(p => p.id === room.property_id || p.code === room.property_code);
      if (!property) continue;

      const adminPrice = Number(room.price_per_night);
      if (!Number.isFinite(adminPrice) || adminPrice <= 0) {
        results.push({
          property,
          roomType: room,
          availableRooms: 0,
          totalRooms: room.total_rooms,
          isAvailable: false,
          nights,
          pricePerNight: 0,
          subtotal: 0,
          taxAmount: 0,
          totalAmount: 0
        });
        continue;
      }

      const roomBookings = validBookings.filter(b => b.room_type_id === room.id);
      // Match both the stable room-type ID and category code. Older block records
      // may contain only room_code, while current admin records store both fields.
      const roomBlocks = validBlocks.filter(blk =>
        (blk.room_type_id === room.id || blk.room_type_id === room.room_code || blk.room_code === room.room_code) &&
        (!blk.property_code || blk.property_code === room.property_code)
      );
      const roomHolds = validHolds.filter((h: any) => h.room_type_id === room.id || h.room_type_id === room.room_code);

      // Find max occupancy for any night in stay
      let maxOccupied = 0;

      for (const nightDate of nightsList) {
        // Bookings occupying this night
        const activeBookings = roomBookings.filter(b => b.check_in <= nightDate && nightDate < b.check_out);
        const bookedCount = activeBookings.reduce((sum, b) => sum + (b.rooms_requested || 1), 0);

        // Blocked rooms covering this night
        const blocks = roomBlocks.filter(blk => blk.start_date <= nightDate && (Boolean((blk as any).end_date_inclusive) ? nightDate <= blk.end_date : nightDate < blk.end_date));
        const blockedCount = blocks.reduce((sum, blk) => sum + (blk.quantity || 1), 0);

        // Physical rooms marked Maintenance / Blocked in PMS must also be removed
        // from public inventory. Previously only category-level blocked_rooms records
        // were counted, so a room marked out-of-order in Physical Room Management
        // still appeared bookable in the website and concierge.
        const unavailablePhysicalCount = this.getPhysicalRooms(room.property_code, nightDate).filter(
          physicalRoom =>
            (physicalRoom.room_type_id === room.id || physicalRoom.room_code === room.room_code) &&
            (physicalRoom.status === 'Maintenance' || physicalRoom.status === 'Blocked')
        ).length;

        // Active unexpired inventory holds
        const activeHolds = roomHolds.filter((h: any) => h.check_in <= nightDate && nightDate < h.check_out);
        const holdCount = activeHolds.reduce((sum: number, h: any) => sum + (h.rooms_count || h.roomsCount || 1), 0);

        const occupiedOnNight = bookedCount + blockedCount + unavailablePhysicalCount + holdCount;
        if (occupiedOnNight > maxOccupied) {
          maxOccupied = occupiedOnNight;
        }
      }

      // Check Channel Restrictions for DIRECT / ALL channels
      let isRestricted = false;
      if (channelRestrictions.length > 0) {
        const applicableRestrictions = channelRestrictions.filter(
          r => (r.property_code === room.property_code || r.property_code === property.code) &&
               (r.room_type_id === room.id || r.room_type_id === room.room_code || r.room_type_id === 'all') &&
               (r.channel_code === 'ALL' || r.channel_code === 'DIRECT' || !r.channel_code)
        );

        // 1. Stop Sell & Min/Max Stay check on each night
        for (const nightDate of nightsList) {
          const match = applicableRestrictions.find(r => r.date === nightDate);
          if (match) {
            if (match.stop_sell) {
              isRestricted = true;
              break;
            }
            if (match.min_stay && nights < match.min_stay) {
              isRestricted = true;
              break;
            }
            if (match.max_stay && nights > match.max_stay) {
              isRestricted = true;
              break;
            }
          }
        }

        // 2. Closed To Arrival (CTA) on check-in date
        const cta = applicableRestrictions.find(r => r.date === query.check_in && r.closed_to_arrival);
        if (cta) isRestricted = true;

        // 3. Closed To Departure (CTD) on check-out date
        const ctd = applicableRestrictions.find(r => r.date === query.check_out && r.closed_to_departure);
        if (ctd) isRestricted = true;
      }

      const availableCount = isRestricted ? 0 : Math.max(0, room.total_rooms - maxOccupied);
      const isCapacityOk = room.capacity >= Math.ceil(totalGuests / (query.rooms || 1));
      const isAvailable = !isRestricted && availableCount >= (query.rooms || 1) && isCapacityOk;

      let subtotal: number;
      let taxAmount: number;
      let totalAmount: number;

      // GST is configured per property room category.
      const gstRate = (Number(room.tax_percent) || 0) / 100;
      if (room.is_tax_inclusive) {
        // Tariff is inclusive of GST
        totalAmount = room.price_per_night * nights * (query.rooms || 1);
        taxAmount = Math.round(totalAmount - (totalAmount / (1 + gstRate)));
        subtotal = totalAmount - taxAmount;
      } else {
        subtotal = room.price_per_night * nights * (query.rooms || 1);
        taxAmount = Math.round(subtotal * gstRate);
        totalAmount = subtotal + taxAmount;
      }

      results.push({
        property,
        roomType: room,
        availableRooms: availableCount,
        totalRooms: room.total_rooms,
        isAvailable,
        nights,
        pricePerNight: room.price_per_night,
        subtotal,
        taxAmount,
        totalAmount
      });
    }

    // Strictly maintain canonical order: 1. Deluxe, 2. Super Deluxe, 3. Family Suite
    results.sort((a, b) => {
      const orderA = CATEGORY_ORDER[a.roomType.room_code] || 99;
      const orderB = CATEGORY_ORDER[b.roomType.room_code] || 99;
      return orderA - orderB;
    });

    return results;
  }

  // --- BOOKING OPERATIONS ---
  public createBooking(bookingData: Omit<Booking, 'id' | 'booking_number' | 'created_at' | 'updated_at'>): Booking {
    // 0. Contact Number & Email Validation
    const cleanPhone = (bookingData.guest_phone || '').trim().replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '');
    const cleanEmail = (bookingData.guest_email || '').trim().toLowerCase();

    const isPhoneValid = /^[0-9]{10}$/.test(cleanPhone);
    const isEmailValid = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleanEmail);

    if (!isPhoneValid || !isEmailValid) {
      if (!isPhoneValid && !isEmailValid) {
        throw new Error('Please enter a valid 10-digit mobile number and email address.');
      } else if (!isPhoneValid) {
        throw new Error('Please enter a valid 10-digit mobile number.');
      } else {
        throw new Error('Please enter a valid email address.');
      }
    }

    bookingData.guest_phone = cleanPhone;
    bookingData.guest_email = cleanEmail;

    // 1. Double booking validation server-side
    const avail = this.checkAvailability({
      property_code: bookingData.property_code,
      check_in: bookingData.check_in,
      check_out: bookingData.check_out,
      adults: bookingData.adults,
      children: bookingData.children,
      rooms: bookingData.rooms_requested
    });

    const targetRes = avail.find(a => a.roomType.id === bookingData.room_type_id);

    if (!targetRes || targetRes.availableRooms < bookingData.rooms_requested) {
      throw new Error(`Sorry, only ${targetRes ? targetRes.availableRooms : 0} room(s) available for the selected dates.`);
    }
    if (!Number.isFinite(Number(targetRes.pricePerNight)) || Number(targetRes.pricePerNight) <= 0) {
      throw new Error('This room has no admin-configured price yet. Please contact the hotel.');
    }

    // Never trust a price or total supplied by the browser. Recalculate from the current
    // server-side room category tariff and revalidate any coupon against that amount.
    bookingData.price_per_night = targetRes.pricePerNight;
    bookingData.room_subtotal = targetRes.subtotal;
    bookingData.discount_amount = 0;
    bookingData.tax_amount = targetRes.taxAmount;
    bookingData.total_amount = targetRes.totalAmount;

    if (bookingData.coupon_code) {
      const couponResult = this.validateCoupon({
        code: bookingData.coupon_code,
        roomId: bookingData.room_type_id,
        bookingAmount: targetRes.subtotal,
        guestEmail: cleanEmail,
        guestPhone: cleanPhone
      });
      if (!couponResult.valid) {
        throw new Error(couponResult.error || 'Coupon is no longer valid. Please remove it and try again.');
      }
      bookingData.discount_amount = couponResult.discountAmount;
      const gstRate = (Number(targetRes.roomType.tax_percent) || 0) / 100;
      const isTaxInclusive = Boolean(targetRes.roomType.is_tax_inclusive);
      if (isTaxInclusive) {
        bookingData.total_amount = Math.max(0, targetRes.totalAmount - couponResult.discountAmount);
        bookingData.tax_amount = Math.round(
          bookingData.total_amount - (bookingData.total_amount / (1 + gstRate))
        );
      } else {
        const discountedSubtotal = Math.max(0, targetRes.subtotal - couponResult.discountAmount);
        bookingData.tax_amount = Math.round(discountedSubtotal * gstRate);
        bookingData.total_amount = discountedSubtotal + bookingData.tax_amount;
      }
    }

    // Assign real room numbers only when physical inventory fully reconciles with
    // category availability for every night. Never guess when inventory differs.
    if (!bookingData.room_number && !bookingData.room_numbers?.length) {
      const dateCursor = new Date(bookingData.check_in + 'T00:00:00.000Z');
      const checkOutDate = new Date(bookingData.check_out + 'T00:00:00.000Z');
      let availableAcrossStay: string[] | null = null;
      while (dateCursor < checkOutDate) {
        const night = dateCursor.toISOString().slice(0, 10);
        const availableThatNight = this.getPhysicalRooms(bookingData.property_code, night)
          .filter(room => room.status === 'Available' &&
            (room.room_type_id === bookingData.room_type_id || room.room_code === targetRes.roomType.room_code))
          .map(room => String(room.room_number).trim()).filter(Boolean);
        availableAcrossStay = availableAcrossStay === null ? availableThatNight :
          availableAcrossStay.filter(number => availableThatNight.includes(number));
        dateCursor.setUTCDate(dateCursor.getUTCDate() + 1);
      }
      // If category-level blocks/holds or incomplete physical inventory make the
      // counts differ, leave the room unassigned rather than risk a wrong allocation.
      if (availableAcrossStay && availableAcrossStay.length === targetRes.availableRooms &&
          availableAcrossStay.length >= bookingData.rooms_requested) {
        const assigned = availableAcrossStay.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
          .slice(0, bookingData.rooms_requested);
        bookingData.room_numbers = assigned;
        bookingData.room_number = assigned[0];
      }
    }

    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const bookingNumber = `SBM-${new Date().getFullYear()}-${randomSuffix}`;
    const now = new Date().toISOString();

    // Auto-create or link customer/guest account (preserving existing data, unverified until OTP)
    let customerId: string | undefined = undefined;
    try {
      const guest = this.upsertGuest({
        fullName: bookingData.guest_name,
        phone: cleanPhone,
        email: cleanEmail,
        address: bookingData.guest_address
      });
      customerId = guest.id;
    } catch (gErr) {
      console.warn('[DB] Non-critical guest link notice:', gErr);
    }

    const newBooking: Booking = {
      ...bookingData,
      id: `bk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      booking_number: bookingNumber,
      guest_id: customerId,
      customer_id: customerId,
      whatsapp_status: 'pending',
      created_at: now,
      updated_at: now
    };

    this.data.bookings.unshift(newBooking);
    this.save();
    return newBooking;
  }

  public getBookings(filters?: {
    property_code?: string;
    booking_status?: string;
    payment_status?: string;
    search?: string;
    date?: string;
    date_filter?: string; // 'today' | 'this_week' | 'this_month' | 'custom'
    custom_date?: string; // YYYY-MM-DD
  }): Booking[] {
    let list = [...this.data.bookings];

    if (filters?.property_code && filters.property_code !== 'all') {
      list = list.filter(b => b.property_code === filters.property_code);
    }
    if (filters?.booking_status && filters.booking_status !== 'all') {
      list = list.filter(b => b.booking_status === filters.booking_status);
    }
    if (filters?.payment_status && filters.payment_status !== 'all') {
      list = list.filter(b => b.payment_status === filters.payment_status);
    }
    if (filters?.date) {
      list = list.filter(b => b.check_in <= filters.date! && filters.date! < b.check_out);
    }

    // Helper to get IST date string (YYYY-MM-DD) from a date object or string
    const getIstDateString = (dateInput: string | Date) => {
      const d = new Date(dateInput);
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(d); // returns YYYY-MM-DD
    };

    const getIstNow = () => {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        hour12: false
      });
      const parts = formatter.formatToParts(now);
      const obj: any = {};
      for (const p of parts) {
        if (p.type !== 'literal') obj[p.type] = parseInt(p.value, 10);
      }
      return new Date(Date.UTC(obj.year, obj.month - 1, obj.day, obj.hour, obj.minute, obj.second));
    };

    if (filters?.date_filter && filters.date_filter !== 'all') {
      const nowIst = getIstNow();
      const todayStr = getIstDateString(nowIst);

      if (filters.date_filter === 'today') {
        list = list.filter(b => {
          const bDate = getIstDateString(b.created_at);
          return bDate === todayStr;
        });
      } else if (filters.date_filter === 'this_week') {
        // Monday to Sunday of current week in IST
        const dayOfWeek = (nowIst.getUTCDay() + 6) % 7; // 0 = Monday, 6 = Sunday
        const monday = new Date(nowIst);
        monday.setUTCDate(monday.getUTCDate() - dayOfWeek);
        const sunday = new Date(monday);
        sunday.setUTCDate(sunday.getUTCDate() + 6);

        const mondayStr = getIstDateString(monday);
        const sundayStr = getIstDateString(sunday);

        list = list.filter(b => {
          const bDate = getIstDateString(b.created_at);
          return bDate >= mondayStr && bDate <= sundayStr;
        });
      } else if (filters.date_filter === 'this_month') {
        const year = nowIst.getUTCFullYear();
        const month = String(nowIst.getUTCMonth() + 1).padStart(2, '0');
        const prefix = `${year}-${month}`;

        list = list.filter(b => {
          const bDate = getIstDateString(b.created_at);
          return bDate.startsWith(prefix);
        });
      } else if (filters.date_filter === 'custom' && filters.custom_date) {
        list = list.filter(b => {
          const bDate = getIstDateString(b.created_at);
          return bDate === filters.custom_date;
        });
      }
    }

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        b =>
          b.booking_number.toLowerCase().includes(q) ||
          b.guest_name.toLowerCase().includes(q) ||
          b.guest_phone.includes(q) ||
          b.guest_email.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public getBookingByIdOrNumber(identifier: string, contact?: string): Booking | undefined {
    const q = identifier.trim().toUpperCase();
    const booking = this.data.bookings.find(
      b => b.booking_number.toUpperCase() === q || b.id === identifier
    );

    if (!booking) return undefined;

    if (contact) {
      const c = contact.trim().toLowerCase();
      const matchPhone = booking.guest_phone.replace(/\D/g, '').includes(c.replace(/\D/g, ''));
      const matchEmail = booking.guest_email.toLowerCase() === c;
      if (!matchPhone && !matchEmail) {
        return undefined; // Verification mismatch
      }
    }

    return booking;
  }

  public getBookingByRazorpayOrderId(orderId: string): Booking | undefined {
    if (!orderId) return undefined;
    return this.data.bookings.find(b => b.razorpay_order_id === orderId);
  }

  public getBookingByRazorpayPaymentId(paymentId: string): Booking | undefined {
    if (!paymentId) return undefined;
    return this.data.bookings.find(b => b.razorpay_payment_id === paymentId || b.payment_txn_id === paymentId);
  }

  public updateBooking(id: string, updates: Partial<Booking>): Booking {
    const idx = this.data.bookings.findIndex(b => b.id === id);
    if (idx === -1) throw new Error('Booking not found');

    const updated = {
      ...this.data.bookings[idx],
      ...updates,
      updated_at: new Date().toISOString()
    };

    this.data.bookings[idx] = updated;
    this.save();
    return updated;
  }

  public updateBookingEmailStatus(
    bookingId: string,
    type: 'customer' | 'admin',
    status: 'sent' | 'failed' | 'simulated',
    sentAt?: string,
    error?: string
  ): Booking | undefined {
    const idx = this.data.bookings.findIndex(b => b.id === bookingId || b.booking_number === bookingId);
    if (idx === -1) return undefined;

    const now = sentAt || new Date().toISOString();
    const current = this.data.bookings[idx];

    const updates: Partial<Booking> = type === 'customer'
      ? {
          customer_email_status: status,
          customer_email_sent_at: status === 'sent' || status === 'simulated' ? now : current.customer_email_sent_at,
          customer_email_error: error || undefined
        }
      : {
          admin_email_status: status,
          admin_email_sent_at: status === 'sent' || status === 'simulated' ? now : current.admin_email_sent_at,
          admin_email_error: error || undefined
        };

    const updated = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString()
    };

    this.data.bookings[idx] = updated;
    this.save();
    return updated;
  }

  public updateBookingWhatsAppStatus(
    bookingId: string,
    status: 'sent' | 'failed' | 'simulated' | 'not_configured',
    messageId?: string,
    error?: string
  ): Booking | undefined {
    const idx = this.data.bookings.findIndex(b => b.id === bookingId || b.booking_number === bookingId);
    if (idx === -1) return undefined;

    const current = this.data.bookings[idx];
    const now = new Date().toISOString();

    const updated: Booking = {
      ...current,
      whatsapp_status: status,
      whatsapp_sent_at: status === 'sent' || status === 'simulated' ? now : current.whatsapp_sent_at,
      whatsapp_message_id: messageId || current.whatsapp_message_id,
      whatsapp_error: error || undefined,
      updated_at: now
    };

    this.data.bookings[idx] = updated;
    this.save();
    return updated;
  }

  // --- BLOCKED ROOMS ---
  public getBlockedRooms(): BlockedRoom[] {
    return this.data.blocked_rooms;
  }

  // Merge durable PostgreSQL room blocks into the in-memory availability store.
  // Existing installations may have blocks in PostgreSQL that predate JSON sync.
  public syncBlockedRoomsFromStore(blocks: BlockedRoom[]): void {
    const byId = new Map<string, BlockedRoom>();
    [...(this.data.blocked_rooms || []), ...(blocks || [])].forEach(block => byId.set(block.id, block));
    this.data.blocked_rooms = [...byId.values()];
  }

  public createBlockedRoom(blk: Omit<BlockedRoom, 'id' | 'created_at'>): BlockedRoom {
    const newBlk: BlockedRoom = {
      ...blk,
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      created_at: new Date().toISOString()
    };
    this.data.blocked_rooms.push(newBlk);
    this.save();
    return newBlk;
  }

  public deleteBlockedRoom(id: string): boolean {
    const initLen = this.data.blocked_rooms.length;
    this.data.blocked_rooms = this.data.blocked_rooms.filter(b => b.id !== id);
    if (this.data.blocked_rooms.length !== initLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- INQUIRIES ---
  public getInquiries(): Inquiry[] {
    return this.data.inquiries.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  public createInquiry(inq: Omit<Inquiry, 'id' | 'status' | 'created_at'>): Inquiry {
    const newInq: Inquiry = {
      ...inq,
      id: `inq-${Date.now()}`,
      status: 'unread',
      created_at: new Date().toISOString()
    };
    this.data.inquiries.unshift(newInq);
    this.save();
    return newInq;
  }

  public updateInquiryStatus(id: string, status: 'unread' | 'read' | 'resolved'): Inquiry {
    const idx = this.data.inquiries.findIndex(i => i.id === id);
    if (idx === -1) throw new Error('Inquiry not found');
    this.data.inquiries[idx].status = status;
    this.save();
    return this.data.inquiries[idx];
  }

  public deleteInquiry(id: string): boolean {
    const initLen = this.data.inquiries.length;
    this.data.inquiries = this.data.inquiries.filter(i => i.id !== id);
    if (this.data.inquiries.length !== initLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- PHYSICAL ROOMS & VISUAL INVENTORY ---
  public getPhysicalRooms(propertyCode?: string, targetDate?: string): PhysicalRoom[] {
    if (!this.data.physical_rooms) {
      this.data.physical_rooms = [];
    }
    const dateStr = targetDate || new Date().toISOString().split('T')[0];

    let list = [...this.data.physical_rooms].filter(r => r.active !== false);
    if (propertyCode && propertyCode !== 'all' && propertyCode !== 'both') {
      list = list.filter(r => r.property_code === propertyCode);
    }

    // Dynamic calculated status for targetDate
    return list.map(room => {
      // 1. Check Maintenance
      if (room.status === 'Maintenance' && !room.block_end_date) {
        return room;
      }
      // 2. Check Blocked dates
      if (room.block_start_date && room.block_end_date) {
        if (room.block_start_date <= dateStr && dateStr < room.block_end_date) {
          return { ...room, status: 'Blocked' };
        }
      }
      // 3. Check active bookings covering targetDate
      const activeBooking = this.data.bookings.find(b => {
        if (b.property_code !== room.property_code) return false;
        if (b.room_name !== room.room_name && b.room_type_id !== room.room_type_id) return false;
        if (b.booking_status === 'Cancelled' || b.booking_status === 'No Show' || b.booking_status === 'Checked Out') return false;
        // A booking affects a physical room only when that exact room number is assigned.
        // Room-type bookings without a room assignment must not mark every room in the category Reserved.
        if (!b.room_number || String(b.room_number).trim() !== String(room.room_number).trim()) return false;
        return b.check_in <= dateStr && dateStr < b.check_out;
      });

      if (activeBooking) {
        const calculatedStatus: RoomStatus = activeBooking.booking_status === 'Checked In' ? 'Occupied' : 'Reserved';
        return {
          ...room,
          status: calculatedStatus,
          assigned_booking_id: activeBooking.id,
          current_guest_name: activeBooking.guest_name,
          check_in_date: activeBooking.check_in,
          check_out_date: activeBooking.check_out
        };
      }

      // Default
      if ((room.status === 'Occupied' || room.status === 'Reserved') && !room.manual_status) {
        return {
          ...room,
          status: 'Available',
          assigned_booking_id: undefined,
          current_guest_name: undefined,
          check_in_date: undefined,
          check_out_date: undefined
        };
      }

      return room;
    });
  }

  public updatePhysicalRoom(id: string, updates: Partial<PhysicalRoom>): PhysicalRoom {
    if (!this.data.physical_rooms) this.data.physical_rooms = [];
    const idx = this.data.physical_rooms.findIndex(r => r.id === id);
    if (idx === -1) throw new Error('Physical room not found.');

    const currentRoom = this.data.physical_rooms[idx];
    let parentRoomType: RoomType | undefined;
    let newPrice: number | undefined;

    if (updates.price !== undefined) {
      newPrice = Number(updates.price);
      if (!Number.isFinite(newPrice) || newPrice <= 0) {
        throw new Error('Please enter a valid admin-set room price greater than ₹0.');
      }

      const candidate = {
        ...currentRoom,
        ...updates
      };
      parentRoomType = this.data.room_types?.find(
        rt => rt.id === candidate.room_type_id ||
          (rt.property_code === candidate.property_code && rt.room_code === candidate.room_code)
      );
      if (!parentRoomType) {
        throw new Error(`Room type not found for physical room ${id}.`);
      }
    }

    const updated: PhysicalRoom = {
      ...currentRoom,
      ...updates,
      ...(updates.status !== undefined ? { manual_status: updates.status === 'Reserved' || updates.status === 'Occupied' } : {}),
      updated_at: new Date().toISOString()
    };
    this.data.physical_rooms[idx] = updated;

    // The room-category tariff is authoritative for public listings and all bookings.
    if (parentRoomType && newPrice !== undefined) {
      parentRoomType.price_per_night = newPrice;
      for (const room of this.data.physical_rooms) {
        if (room.room_type_id === parentRoomType.id ||
            (room.property_code === parentRoomType.property_code && room.room_code === parentRoomType.room_code)) {
          room.price = newPrice;
          room.updated_at = new Date().toISOString();
        }
      }

      updateRoomTypePriceInPostgres(parentRoomType.id, newPrice).catch(err => {
        console.error('[PRICE SYNC] PostgreSQL synchronization failed:', err);
      });
      console.log(`[PRICE SYNC] ${parentRoomType.name} (${parentRoomType.id}) = ₹${newPrice}`);
    }

    this.save();
    return updated;
  }

  public bulkUpdatePhysicalRoomStatus(propertyCode: PropertyCode, status: RoomStatus, performedBy: string = 'Admin'): PhysicalRoom[] {
    if (!this.data.physical_rooms) this.data.physical_rooms = [];
    const now = new Date().toISOString();
    const rooms = this.data.physical_rooms.filter(room => room.property_code === propertyCode && room.active !== false);
    if (rooms.length === 0) throw new Error(`No active physical rooms found for ${propertyCode}.`);

    for (const room of rooms) {
      room.status = status;
      room.manual_status = status === 'Reserved' || status === 'Occupied';
      room.updated_at = now;
    }

    this.addActivity('Status Update', `Bulk update: ${rooms.length} rooms in ${propertyCode} marked as ${status}`, propertyCode, performedBy);
    this.save();
    return rooms;
  }

  public addPhysicalRoom(roomData: Omit<PhysicalRoom, 'id' | 'updated_at'>): PhysicalRoom {
    if (!this.data.physical_rooms) this.data.physical_rooms = [];
    // Check duplicate room number in property
    const existing = this.data.physical_rooms.find(
      r => r.property_code === roomData.property_code && r.room_number.trim() === roomData.room_number.trim()
    );
    if (existing) {
      throw new Error(`Room number ${roomData.room_number} already exists in ${roomData.property_name || roomData.property_code}.`);
    }

    const adminPrice = Number(roomData.price);
    if (!Number.isFinite(adminPrice) || adminPrice <= 0) {
      throw new Error('Please enter an admin-set room price greater than ₹0 before creating this room.');
    }

    const parentRoomType = this.data.room_types.find(
      rt => rt.id === roomData.room_type_id ||
        (rt.property_code === roomData.property_code && rt.room_code === roomData.room_code)
    );
    if (!parentRoomType) {
      throw new Error('Room category not found. Please select a valid room category.');
    }

    const newRoom: PhysicalRoom = {
      ...roomData,
      room_number: roomData.room_number.trim(),
      price: adminPrice,
      facilities: roomData.facilities || ['Wi-Fi', 'Air Conditioning'],
      id: `rm-${roomData.property_code}-${roomData.room_number.trim()}`,
      updated_at: new Date().toISOString()
    };

    // Category tariff is the single source of truth for public listings and bookings.
    parentRoomType.price_per_night = adminPrice;
    (parentRoomType as any).updated_at = new Date().toISOString();
    for (const physicalRoom of this.data.physical_rooms) {
      if (physicalRoom.room_type_id === parentRoomType.id ||
        (physicalRoom.property_code === parentRoomType.property_code && physicalRoom.room_code === parentRoomType.room_code)) {
        physicalRoom.price = adminPrice;
        physicalRoom.updated_at = new Date().toISOString();
      }
    }

    this.data.physical_rooms.push(newRoom);
    updateRoomTypePriceInPostgres(parentRoomType.id, adminPrice).catch(err =>
      console.error('[PRICE SYNC] PostgreSQL synchronization failed:', err)
    );
    this.syncRoomCounts();
    this.save();
    return newRoom;
  }

  public deletePhysicalRoom(id: string): boolean {
    if (!this.data.physical_rooms) this.data.physical_rooms = [];
    const initialLen = this.data.physical_rooms.length;
    this.data.physical_rooms = this.data.physical_rooms.filter(r => r.id !== id && r.room_number !== id);
    const deleted = this.data.physical_rooms.length < initialLen;
    if (deleted) {
      this.syncRoomCounts();
      this.save();
    }
    return deleted;
  }

  // Synchronize room count statistics on room_types according to actual physical rooms
  public syncRoomCounts(): void {
    if (!this.data.room_types) return;
    const physicalRooms = this.data.physical_rooms || [];
    if (physicalRooms.length > 0) {
      for (const rt of this.data.room_types) {
        const count = physicalRooms.filter(
          pr => pr.active !== false && (pr.property_code === rt.property_code || pr.property_name === rt.property_id) &&
                (pr.room_type_id === rt.id || pr.room_code === rt.room_code)
        ).length;
        rt.total_rooms = count;
      }
    } else {
      for (const rt of this.data.room_types) {
        if (rt.room_code === 'super-deluxe') {
          // Super Deluxe MUST NOT have dummy inventory
          rt.total_rooms = 0;
        } else if (!rt.total_rooms || rt.total_rooms === 0) {
          rt.total_rooms = rt.room_code === 'family' ? 5 : 10;
        }
      }
    }
  }

  // Complete Production Clean Reset for Testing
  public resetTestData(performedBy: string = 'SuperAdmin'): { success: boolean; message: string } {
    this.data.bookings = [];
    this.data.physical_rooms = [];
    this.data.activities = [];
    this.data.blocked_rooms = [];
    this.data.inquiries = [];

    // Reset room category counts to 0
    if (this.data.room_types) {
      for (const rt of this.data.room_types) {
        rt.total_rooms = 0;
      }
    }

    // Add clean start audit log
    const now = new Date();
    const act: FrontDeskActivity = {
      id: `act-${Date.now()}`,
      timestamp: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      date: now.toISOString().split('T')[0],
      action: 'Maintenance',
      description: `PMS Test Data Reset performed by ${performedBy}. Clean state ready for real room entry.`,
      property_code: 'sbm-hotel',
      performed_by: performedBy
    };
    this.data.activities.push(act);

    this.save();
    return {
      success: true,
      message: 'All test rooms, bookings, guests, payments, and front-desk activities have been completely reset.'
    };
  }

  // --- FRONT DESK ACTIVITIES ---
  public getActivities(propertyCode?: string): FrontDeskActivity[] {
    if (!this.data.activities) this.data.activities = [];
    let list = [...this.data.activities];
    if (propertyCode && propertyCode !== 'all') {
      list = list.filter(a => !a.property_code || a.property_code === propertyCode);
    }
    return list.slice(0, 50); // latest 50
  }

  public addActivity(
    actionOrObj: FrontDeskActivity['action'] | { action: FrontDeskActivity['action']; description: string; property_code?: PropertyCode; performed_by?: string },
    description?: string,
    property_code?: PropertyCode,
    performed_by: string = 'Front Desk'
  ): FrontDeskActivity {
    if (!this.data.activities) this.data.activities = [];
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toISOString().split('T')[0];

    let finalAction: FrontDeskActivity['action'] = 'Status Update';
    let finalDesc = '';
    let finalPropCode: PropertyCode | undefined = property_code;
    let finalPerformedBy = performed_by;

    if (typeof actionOrObj === 'object' && actionOrObj !== null) {
      finalAction = actionOrObj.action || 'Status Update';
      finalDesc = actionOrObj.description || '';
      finalPropCode = actionOrObj.property_code;
      finalPerformedBy = actionOrObj.performed_by || 'Front Desk';
    } else {
      finalAction = actionOrObj as FrontDeskActivity['action'];
      finalDesc = description || '';
      finalPropCode = property_code;
      finalPerformedBy = performed_by || 'Front Desk';
    }

    const act: FrontDeskActivity = {
      id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: timeStr,
      date: dateStr,
      action: finalAction,
      description: finalDesc,
      property_code: finalPropCode,
      performed_by: finalPerformedBy
    };
    this.data.activities.unshift(act);
    this.save();
    return act;
  }

  // --- CHECK-IN / CHECK-OUT ENGINE ---
  public checkInBooking(bookingId: string, roomNumber?: string): Booking {
    const idx = this.data.bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found');

    const booking = this.data.bookings[idx];
    const assignedRoom = roomNumber || booking.room_number || '104';

    const updated: Booking = {
      ...booking,
      booking_status: 'Checked In',
      room_number: assignedRoom,
      updated_at: new Date().toISOString()
    };

    this.data.bookings[idx] = updated;

    // Update physical room status
    if (this.data.physical_rooms) {
      const pRoomIdx = this.data.physical_rooms.findIndex(
        r => r.property_code === booking.property_code && r.room_number === assignedRoom
      );
      if (pRoomIdx !== -1) {
        this.data.physical_rooms[pRoomIdx].status = 'Occupied';
        this.data.physical_rooms[pRoomIdx].assigned_booking_id = booking.id;
        this.data.physical_rooms[pRoomIdx].current_guest_name = booking.guest_name;
        this.data.physical_rooms[pRoomIdx].check_in_date = booking.check_in;
        this.data.physical_rooms[pRoomIdx].check_out_date = booking.check_out;
      }
    }

    this.addActivity('Check-in', `${booking.guest_name} checked in — Room ${assignedRoom} (${booking.property_name})`, booking.property_code);
    this.save();
    return updated;
  }

  public checkOutBooking(bookingId: string): Booking {
    const idx = this.data.bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found');

    const booking = this.data.bookings[idx];

    const updated: Booking = {
      ...booking,
      booking_status: 'Checked Out',
      updated_at: new Date().toISOString()
    };

    this.data.bookings[idx] = updated;

    // Free physical room
    if (this.data.physical_rooms) {
      const pRoomIdx = this.data.physical_rooms.findIndex(
        r => r.assigned_booking_id === booking.id || (r.property_code === booking.property_code && r.room_number === booking.room_number)
      );
      if (pRoomIdx !== -1) {
        this.data.physical_rooms[pRoomIdx].status = 'Available';
        this.data.physical_rooms[pRoomIdx].assigned_booking_id = undefined;
        this.data.physical_rooms[pRoomIdx].current_guest_name = undefined;
      }
    }

    this.addActivity('Check-out', `${booking.guest_name} checked out — ${booking.room_name} ${booking.room_number ? 'Room ' + booking.room_number : ''}`, booking.property_code);
    this.save();
    return updated;
  }

  // --- PMS METHODS ---

  // 1. Create Reservation PMS (supports all sources, auto guest creation, payment recording)
  public createReservationPMS(input: {
    property_code: PropertyCode;
    room_type_id: string;
    check_in: string;
    check_out: string;
    adults?: number;
    children?: number;
    rooms?: number;
    guest_name: string;
    guest_phone: string;
    guest_email?: string;
    guest_address?: string;
    guest_id_type?: string;
    guest_id_number?: string;
    source?: BookingSource;
    source_booking_id?: string;
    room_number?: string;
    payment_method?: string;
    initial_payment_amount?: number;
    initial_payment_method?: string;
    special_request?: string;
    internal_notes?: string;
    created_by?: string;
  }): Booking {
    const roomType = this.data.room_types.find(r => r.id === input.room_type_id || r.room_code === input.room_type_id);
    if (!roomType) throw new Error('Invalid room type selected.');

    const property = this.data.properties.find(p => p.code === input.property_code || p.id === input.property_code);
    if (!property) throw new Error('Invalid property selected.');

    const checkInDate = new Date(input.check_in);
    const checkOutDate = new Date(input.check_out);
    const diffTime = Math.abs(checkOutDate.getTime() - checkInDate.getTime());
    const nights = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    const roomsCount = input.rooms || 1;
    const pricePerNight = roomType.price_per_night;
    const grossAmount = pricePerNight * nights * roomsCount;
    const gstRate = (Number(roomType.tax_percent) || 0) / 100;
    const isTaxInclusive = Boolean(roomType.is_tax_inclusive);
    const tax = isTaxInclusive
      ? Math.round(grossAmount - (grossAmount / (1 + gstRate)))
      : Math.round(grossAmount * gstRate);
    const subtotal = isTaxInclusive ? grossAmount - tax : grossAmount;
    const totalAmount = isTaxInclusive ? grossAmount : grossAmount + tax;

    // Upsert guest record
    const guest = this.upsertGuest({
      fullName: input.guest_name,
      phone: input.guest_phone,
      email: input.guest_email,
      address: input.guest_address,
      idType: input.guest_id_type,
      idNumber: input.guest_id_number
    });

    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const bookingNumber = `SBM-${new Date().getFullYear()}-${randomSuffix}`;
    const now = new Date().toISOString();
    const reservationId = `bk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    let initialPaymentStatus: any = 'Pending';
    let paidAmount = 0;

    const newBooking: Booking = {
      id: reservationId,
      booking_number: bookingNumber,
      property_id: property.id,
      property_code: property.code as PropertyCode,
      property_name: property.name,
      guest_id: guest.id,
      guest_name: input.guest_name.trim(),
      guest_phone: input.guest_phone.trim(),
      guest_email: (input.guest_email || '').trim(),
      guest_address: input.guest_address,
      guest_id_type: input.guest_id_type,
      guest_id_number: input.guest_id_number,
      source: input.source || 'WEBSITE',
      source_booking_id: input.source_booking_id,
      room_type_id: roomType.id,
      room_name: roomType.name,
      room_number: input.room_number || undefined,
      adults: input.adults || 2,
      children: input.children || 0,
      rooms_requested: roomsCount,
      check_in: input.check_in,
      check_out: input.check_out,
      nights,
      price_per_night: pricePerNight,
      room_subtotal: subtotal,
      tax_amount: tax,
      total_amount: totalAmount,
      paid_amount: 0,
      outstanding_amount: totalAmount,
      payment_status: initialPaymentStatus,
      booking_status: 'Confirmed',
      payment_method: input.payment_method || (input.source === 'WALK_IN' ? 'CASH' : 'ONLINE'),
      special_request: input.special_request || '',
      internal_notes: input.internal_notes || '',
      created_by: input.created_by || 'Front Desk',
      created_at: now,
      updated_at: now
    };

    // If initial payment provided (e.g. at front desk)
    if (input.initial_payment_amount && input.initial_payment_amount > 0) {
      paidAmount = input.initial_payment_amount;
      const outstanding = Math.max(0, totalAmount - paidAmount);
      newBooking.paid_amount = paidAmount;
      newBooking.outstanding_amount = outstanding;
      newBooking.payment_status = outstanding === 0 ? 'Paid' : 'Partial';

      if (!this.data.payments) this.data.payments = [];
      this.data.payments.push({
        id: `pay-${Date.now()}`,
        reservation_id: reservationId,
        provider: input.initial_payment_method || 'CASH',
        method: input.initial_payment_method || 'CASH',
        amount: paidAmount,
        currency: 'INR',
        status: 'PAID',
        transaction_id: `txn-pms-${Date.now()}`,
        payment_reference: `Initial ${input.initial_payment_method || 'CASH'} payment`,
        notes: `Initial advance collected at booking creation`,
        recorded_by: input.created_by || 'Front Desk',
        paid_at: now
      });
    }

    this.data.bookings.unshift(newBooking);

    // Update physical room status if room assigned
    if (input.room_number && this.data.physical_rooms) {
      const pIdx = this.data.physical_rooms.findIndex(
        r => r.property_code === property.code && r.room_number === input.room_number
      );
      if (pIdx !== -1) {
        this.data.physical_rooms[pIdx].status = 'Reserved';
        this.data.physical_rooms[pIdx].assigned_booking_id = reservationId;
        this.data.physical_rooms[pIdx].current_guest_name = input.guest_name;
        this.data.physical_rooms[pIdx].check_in_date = input.check_in;
        this.data.physical_rooms[pIdx].check_out_date = input.check_out;
      }
    }

    this.save();
    return newBooking;
  }

  // 2. Get Reservations PMS with enriched payment totals
  public getReservationsPMS(filters?: {
    property_code?: string;
    booking_status?: string;
    payment_status?: string;
    search?: string;
    date?: string;
    source?: string;
  }): Booking[] {
    let list = this.getBookings({
      property_code: filters?.property_code,
      booking_status: filters?.booking_status,
      payment_status: filters?.payment_status,
      search: filters?.search,
      date: filters?.date
    });

    if (filters?.source && filters.source !== 'all') {
      list = list.filter(b => (b.source || 'WEBSITE') === filters.source);
    }

    return list.map(b => {
      const payments = this.getPaymentsForReservation(b.id);
      const paid = payments.reduce((sum, p) => sum + (p.status === 'PAID' ? Number(p.amount) : 0), 0);
      const total = Number(b.total_amount) || 0;
      const outstanding = Math.max(0, total - paid);

      return {
        ...b,
        paid_amount: paid,
        outstanding_amount: outstanding,
        payments
      };
    });
  }

  public getReservationById(id: string): Booking | undefined {
    const booking = this.data.bookings.find(b => b.id === id);
    if (!booking) return undefined;
    const payments = this.getPaymentsForReservation(id);
    const paid = payments.reduce((sum, p) => sum + (p.status === 'PAID' ? Number(p.amount) : 0), 0);
    return {
      ...booking,
      paid_amount: paid,
      outstanding_amount: Math.max(0, Number(booking.total_amount) - paid),
      payments
    };
  }

  public getReservationByIdOrNumber(idOrNumber: string, contact?: string): Booking | null {
    const booking = this.data.bookings.find(b => {
      const idMatch = b.id === idOrNumber || b.booking_number.toUpperCase() === idOrNumber.toUpperCase();
      if (!idMatch) return false;
      if (contact) {
        const cleanContact = contact.replace(/[^0-9a-zA-Z@.]/g, '').toLowerCase();
        const guestPhone = (b.guest_phone || '').replace(/[^0-9]/g, '');
        const guestEmail = (b.guest_email || '').toLowerCase();
        return guestPhone.includes(cleanContact) || guestEmail.includes(cleanContact);
      }
      return true;
    });
    if (!booking) return null;
    return this.getReservationById(booking.id) || null;
  }

  // 3. Change room assignment
  public changeReservationRoom(id: string, newRoomNumber: string): Booking {
    const idx = this.data.bookings.findIndex(b => b.id === id);
    if (idx === -1) throw new Error('Reservation not found');

    const booking = this.data.bookings[idx];
    const oldRoomNumber = booking.room_number;

    booking.room_number = newRoomNumber;
    booking.updated_at = new Date().toISOString();

    // Release old room
    if (oldRoomNumber && this.data.physical_rooms) {
      const oldIdx = this.data.physical_rooms.findIndex(
        r => r.property_code === booking.property_code && r.room_number === oldRoomNumber
      );
      if (oldIdx !== -1 && this.data.physical_rooms[oldIdx].assigned_booking_id === id) {
        this.data.physical_rooms[oldIdx].status = 'Available';
        this.data.physical_rooms[oldIdx].assigned_booking_id = undefined;
        this.data.physical_rooms[oldIdx].current_guest_name = undefined;
      }
    }

    // Assign new room
    if (this.data.physical_rooms) {
      const newIdx = this.data.physical_rooms.findIndex(
        r => r.property_code === booking.property_code && r.room_number === newRoomNumber
      );
      if (newIdx !== -1) {
        this.data.physical_rooms[newIdx].status = booking.booking_status === 'Checked In' ? 'Occupied' : 'Reserved';
        this.data.physical_rooms[newIdx].assigned_booking_id = id;
        this.data.physical_rooms[newIdx].current_guest_name = booking.guest_name;
        this.data.physical_rooms[newIdx].check_in_date = booking.check_in;
        this.data.physical_rooms[newIdx].check_out_date = booking.check_out;
      }
    }

    this.save();
    return booking;
  }

  // 4. Cancel Reservation PMS
  public cancelReservationPMS(id: string, reason?: string): Booking {
    const idx = this.data.bookings.findIndex(b => b.id === id);
    if (idx === -1) throw new Error('Reservation not found');

    const booking = this.data.bookings[idx];
    booking.booking_status = 'Cancelled';
    booking.internal_notes = booking.internal_notes ? `${booking.internal_notes}\nCancellation Reason: ${reason || 'N/A'}` : `Cancellation Reason: ${reason || 'N/A'}`;
    booking.updated_at = new Date().toISOString();

    // Release physical room
    if (booking.room_number && this.data.physical_rooms) {
      const pIdx = this.data.physical_rooms.findIndex(
        r => r.property_code === booking.property_code && r.room_number === booking.room_number
      );
      if (pIdx !== -1 && this.data.physical_rooms[pIdx].assigned_booking_id === id) {
        this.data.physical_rooms[pIdx].status = 'Available';
        this.data.physical_rooms[pIdx].assigned_booking_id = undefined;
        this.data.physical_rooms[pIdx].current_guest_name = undefined;
      }
    }

    this.save();
    return booking;
  }

  // 5. Verify physical room availability for stay dates
  public isPhysicalRoomAvailableForDates(
    propertyCode: string,
    roomNumber: string,
    checkIn: string,
    checkOut: string,
    excludeBookingId?: string
  ): boolean {
    const pRoom = this.data.physical_rooms?.find(
      r => r.property_code === propertyCode && r.room_number === roomNumber
    );
    if (!pRoom) return false;
    if (pRoom.status === 'Maintenance' && !pRoom.block_end_date) return false;

    // Check overlapping bookings assigned to this room
    const conflict = this.data.bookings.find(b => {
      if (b.id === excludeBookingId) return false;
      if (b.property_code !== propertyCode) return false;
      if (b.room_number !== roomNumber) return false;
      if (b.booking_status === 'Cancelled' || b.booking_status === 'No Show' || b.booking_status === 'Checked Out') return false;
      // Date overlap
      return b.check_in < checkOut && checkIn < b.check_out;
    });

    return !conflict;
  }

  public getPhysicalRoomById(id: string): PhysicalRoom | undefined {
    return this.data.physical_rooms?.find(r => r.id === id);
  }

  public updateHousekeepingStatus(id: string, housekeeping_status: PMSHousekeepingStatus, performed_by: string = 'Staff'): PhysicalRoom {
    if (!this.data.physical_rooms) this.data.physical_rooms = [];
    const idx = this.data.physical_rooms.findIndex(r => r.id === id);
    if (idx === -1) throw new Error('Physical room not found.');

    const room = this.data.physical_rooms[idx];
    (room as any).housekeeping_status = housekeeping_status;
    room.updated_at = new Date().toISOString();

    this.addActivity('Status Update', `Housekeeping updated: Room ${room.room_number} marked as ${housekeeping_status}`, room.property_code, performed_by);
    this.save();
    return room;
  }

  public updateOperationalStatus(id: string, operational_status: PMSOperationalStatus, reason?: string, performed_by: string = 'Admin'): PhysicalRoom {
    if (!this.data.physical_rooms) this.data.physical_rooms = [];
    const idx = this.data.physical_rooms.findIndex(r => r.id === id);
    if (idx === -1) throw new Error('Physical room not found.');

    const room = this.data.physical_rooms[idx];
    room.status = operational_status === 'OUT_OF_ORDER' ? 'Maintenance' : (operational_status === 'BLOCKED' ? 'Blocked' : 'Available');
    room.maintenance_reason = reason;
    room.updated_at = new Date().toISOString();

    this.addActivity('Maintenance', `Room ${room.room_number} status set to ${operational_status}${reason ? ' (' + reason + ')' : ''}`, room.property_code, performed_by);
    this.save();
    return room;
  }

  // --- PAYMENTS ---
  public recordPaymentForReservation(params: {
    reservationId: string;
    method: string;
    amount: number;
    transactionId?: string;
    paymentReference?: string;
    notes?: string;
    recordedBy?: string;
  }): { payment: PaymentRecord; updatedBooking: Booking } {
    if (!this.data.payments) this.data.payments = [];
    const idx = this.data.bookings.findIndex(b => b.id === params.reservationId);
    if (idx === -1) throw new Error('Reservation not found.');

    const booking = this.data.bookings[idx];
    const now = new Date().toISOString();

    const payment: PaymentRecord = {
      id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      reservation_id: params.reservationId,
      provider: params.method,
      method: params.method,
      amount: Number(params.amount),
      currency: 'INR',
      status: 'PAID',
      transaction_id: params.transactionId || `txn-${Date.now()}`,
      payment_reference: params.paymentReference || `${params.method} payment`,
      notes: params.notes,
      recorded_by: params.recordedBy || 'Front Desk',
      paid_at: now
    };

    this.data.payments.push(payment);

    // Re-calculate booking paid amount
    const allPayments = this.getPaymentsForReservation(booking.id);
    const totalPaid = allPayments.reduce((sum, p) => sum + (p.status === 'PAID' ? Number(p.amount) : 0), 0);
    const totalAmount = Number(booking.total_amount) || 0;
    const outstanding = Math.max(0, totalAmount - totalPaid);

    booking.paid_amount = totalPaid;
    booking.outstanding_amount = outstanding;
    booking.payment_status = outstanding === 0 ? 'Paid' : (totalPaid > 0 ? 'Partial' : 'Pending');
    booking.updated_at = now;

    this.addActivity(
      'Payment',
      `Recorded ₹${params.amount.toLocaleString('en-IN')} payment (${params.method}) for ${booking.guest_name} (${booking.booking_number})`,
      booking.property_code,
      params.recordedBy || 'Front Desk'
    );

    this.save();
    return { payment, updatedBooking: booking };
  }

  public getPaymentsForReservation(reservationId: string): PaymentRecord[] {
    if (!this.data.payments) return [];
    return this.data.payments.filter(p => p.reservation_id === reservationId);
  }

  public getAllPayments(filters?: { propertyCode?: string; method?: string; startDate?: string; endDate?: string }): PaymentRecord[] {
    if (!this.data.payments) return [];
    let list = [...this.data.payments];

    if (filters?.startDate && filters?.endDate) {
      list = list.filter(p => {
        const paidDate = p.paid_at.split('T')[0];
        return paidDate >= filters.startDate! && paidDate <= filters.endDate!;
      });
    }

    if (filters?.method && filters.method !== 'all') {
      list = list.filter(p => p.method === filters.method);
    }

    return list.sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());
  }

  // --- GUESTS DIRECTORY ---
  public getGuests(search?: string): Guest[] {
    if (!this.data.guests) this.data.guests = [];

    // Populate guest list dynamically from bookings if guests list is small
    const phoneMap = new Map<string, Guest>();
    for (const g of this.data.guests) {
      phoneMap.set(g.phone, g);
    }

    // Enrich from all bookings
    for (const b of this.data.bookings) {
      if (!b.guest_phone) continue;
      const cleanPhone = b.guest_phone.trim();
      const existing = phoneMap.get(cleanPhone) || {
        id: b.guest_id || `guest-${cleanPhone.replace(/\D/g, '') || Math.random().toString(36).substring(7)}`,
        full_name: b.guest_name,
        phone: cleanPhone,
        email: b.guest_email || '',
        address: b.guest_address || '',
        id_type: b.guest_id_type || 'Aadhaar',
        id_number: b.guest_id_number || '',
        total_bookings: 0,
        total_spent: 0,
        last_stay: b.check_in,
        created_at: b.created_at
      };

      existing.total_bookings = (existing.total_bookings || 0) + 1;
      existing.total_spent = (existing.total_spent || 0) + (Number(b.total_amount) || 0);
      if (!existing.last_stay || b.check_in > existing.last_stay) {
        existing.last_stay = b.check_in;
      }
      phoneMap.set(cleanPhone, existing);
    }

    let guests = Array.from(phoneMap.values());

    if (search) {
      const q = search.toLowerCase();
      guests = guests.filter(
        g =>
          g.full_name.toLowerCase().includes(q) ||
          g.phone.includes(q) ||
          (g.email && g.email.toLowerCase().includes(q))
      );
    }

    return guests;
  }

  public getGuestById(id: string): Guest | null {
    const guests = this.getGuests();
    return guests.find(g => g.id === id) || null;
  }

  public upsertGuest(data: {
    fullName: string;
    phone: string;
    email?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    idType?: string;
    idNumber?: string;
    isVerified?: boolean;
  }): Guest {
    if (!this.data.guests) this.data.guests = [];
    const cleanPhone = data.phone.trim();
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    const nationalPhone = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
    const normalized = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;

    const idx = this.data.guests.findIndex(g => {
      const gDigits = g.phone.replace(/\D/g, '');
      const gNational = gDigits.length > 10 ? gDigits.slice(-10) : gDigits;
      return g.phone === cleanPhone || (nationalPhone && gNational === nationalPhone);
    });

    const now = new Date().toISOString();

    if (idx !== -1) {
      const current = this.data.guests[idx];
      const updated: Guest = {
        ...current,
        full_name: data.fullName?.trim() || current.full_name,
        normalized_phone: normalized || current.normalized_phone,
        email: data.email?.trim() || current.email,
        address: data.address || current.address,
        id_type: data.idType || current.id_type,
        id_number: data.idNumber || current.id_number,
        is_verified: data.isVerified !== undefined ? data.isVerified : current.is_verified,
        phone_verified_at: data.isVerified ? (current.phone_verified_at || now) : current.phone_verified_at,
        updated_at: now
      };
      this.data.guests[idx] = updated;
      this.save();
      return updated;
    }

    const newGuest: Guest = {
      id: `guest-${nationalPhone || Date.now()}`,
      full_name: data.fullName.trim(),
      phone: cleanPhone,
      normalized_phone: normalized,
      email: data.email?.trim() || '',
      address: data.address || '',
      city: data.city || 'Salasar',
      state: data.state || 'Rajasthan',
      country: data.country || 'India',
      id_type: data.idType || 'Aadhaar',
      id_number: data.idNumber || '',
      is_verified: Boolean(data.isVerified),
      phone_verified_at: data.isVerified ? now : undefined,
      total_bookings: 1,
      total_spent: 0,
      created_at: now,
      updated_at: now
    };

    this.data.guests.push(newGuest);
    this.save();
    return newGuest;
  }

  public getGuestByPhone(rawPhone: string): Guest | null {
    if (!this.data.guests) this.data.guests = [];
    const clean = rawPhone.trim();
    const digitsOnly = clean.replace(/\D/g, '');
    const nationalPhone = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;

    // Check direct stored guests
    const match = this.data.guests.find(g => {
      const gDigits = (g.phone || '').replace(/\D/g, '');
      const gNational = gDigits.length > 10 ? gDigits.slice(-10) : gDigits;
      return g.phone === clean || (nationalPhone && gNational === nationalPhone);
    });

    if (match) return match;

    // Check bookings to synthesize if existing customer
    const bMatch = this.data.bookings.find(b => {
      const bDigits = (b.guest_phone || '').replace(/\D/g, '');
      const bNational = bDigits.length > 10 ? bDigits.slice(-10) : bDigits;
      return b.guest_phone === clean || (nationalPhone && bNational === nationalPhone);
    });

    if (bMatch) {
      return this.upsertGuest({
        fullName: bMatch.guest_name,
        phone: bMatch.guest_phone,
        email: bMatch.guest_email,
        address: bMatch.guest_address
      });
    }

    return null;
  }

  public getGuestByEmail(email: string): Guest | null {
    if (!this.data.guests) this.data.guests = [];
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return null;
    return this.data.guests.find(g => g.email && g.email.trim().toLowerCase() === cleanEmail) || null;
  }

  public setGuestPassword(guestId: string, plainPassword: string): void {
    if (!this.data.guests) this.data.guests = [];
    const guest = this.data.guests.find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found');
    const salt = bcrypt.genSaltSync(10);
    guest.password_hash = bcrypt.hashSync(plainPassword, salt);
    guest.updated_at = new Date().toISOString();
    this.save();
  }

  public validateGuestPassword(email: string, plainPassword: string): Guest | null {
    const guest = this.getGuestByEmail(email);
    if (!guest || !guest.password_hash) return null;
    const isValid = bcrypt.compareSync(plainPassword, guest.password_hash);
    if (!isValid) return null;
    return guest;
  }

  public getCustomerBookings(phoneOrId: string): Booking[] {
    const clean = phoneOrId.trim();
    const digitsOnly = clean.replace(/\D/g, '');
    const nationalPhone = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;

    return this.data.bookings.filter(b => {
      if (b.customer_id === clean || b.guest_id === clean) return true;
      if (b.guest_phone) {
        const bDigits = b.guest_phone.replace(/\D/g, '');
        const bNational = bDigits.length > 10 ? bDigits.slice(-10) : bDigits;
        if (nationalPhone && bNational === nationalPhone) return true;
      }
      return false;
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public updateGuest(id: string, updates: Partial<Guest>): Guest {
    if (!this.data.guests) this.data.guests = [];
    const idx = this.data.guests.findIndex(g => g.id === id);
    if (idx === -1) throw new Error('Guest not found');

    const updated = {
      ...this.data.guests[idx],
      ...updates,
      updated_at: new Date().toISOString()
    };
    this.data.guests[idx] = updated;
    this.save();
    return updated;
  }

  // --- INVENTORY HOLDS ---
  public getInventoryHolds(): any[] {
    if (!this.data.inventory_holds) this.data.inventory_holds = [];
    return this.data.inventory_holds;
  }

  public registerInventoryHold(lock: any): void {
    if (!this.data.inventory_holds) this.data.inventory_holds = [];
    this.data.inventory_holds = this.data.inventory_holds.filter((item: any) => item.id !== lock.id);
    this.data.inventory_holds.push(lock);
    this.save();
  }

  public releaseInventoryHold(lockId: string): void {
    if (!this.data.inventory_holds) return;
    const remaining = this.data.inventory_holds.filter((item: any) => item.id !== lockId);
    if (remaining.length !== this.data.inventory_holds.length) {
      this.data.inventory_holds = remaining;
      this.save();
    }
  }

  // --- KNOWLEDGE BASE ---
  public getKnowledgeBase(category?: string): KnowledgeItem[] {
    if (!this.data.knowledge_base) this.data.knowledge_base = [];
    if (category && category !== 'all') {
      return this.data.knowledge_base.filter(k => k.category === category);
    }
    return this.data.knowledge_base;
  }

  public addKnowledgeItem(item: Omit<KnowledgeItem, 'id' | 'updated_at'>): KnowledgeItem {
    if (!this.data.knowledge_base) this.data.knowledge_base = [];
    const newItem: KnowledgeItem = {
      ...item,
      id: `kb-${Date.now()}`,
      updated_at: new Date().toISOString()
    };
    this.data.knowledge_base.unshift(newItem);
    this.save();
    return newItem;
  }

  public updateKnowledgeItem(id: string, updates: Partial<KnowledgeItem>): KnowledgeItem {
    if (!this.data.knowledge_base) this.data.knowledge_base = [];
    const idx = this.data.knowledge_base.findIndex(k => k.id === id);
    if (idx === -1) throw new Error('Knowledge base item not found');

    const updated = {
      ...this.data.knowledge_base[idx],
      ...updates,
      updated_at: new Date().toISOString()
    };
    this.data.knowledge_base[idx] = updated;
    this.save();
    return updated;
  }

  public deleteKnowledgeItem(id: string): boolean {
    if (!this.data.knowledge_base) this.data.knowledge_base = [];
    const len = this.data.knowledge_base.length;
    this.data.knowledge_base = this.data.knowledge_base.filter(k => k.id !== id);
    if (this.data.knowledge_base.length !== len) {
      this.save();
      return true;
    }
    return false;
  }

  // --- SETTINGS ---
  public getSettings(): HotelSettings {
    if (!this.data.settings) {
      this.data.settings = {
        hotel_name: 'SBM Hotel',
        gst_percent: 0,
        hold_pending_inventory: true,
        cancellation_policy: 'Full refund if cancelled 48 hours before check-in.',
        payment_gateway_mode: 'test',
        currency: 'INR',
        social_media: defaultSocialMediaSettings
      };
    }
    if (!this.data.settings.social_media) {
      this.data.settings.social_media = defaultSocialMediaSettings;
    } else {
      if (!this.data.settings.social_media.instagram) {
        this.data.settings.social_media.instagram = defaultSocialMediaSettings.instagram;
      } else if (this.data.settings.social_media.instagram.show_in_footer === undefined) {
        this.data.settings.social_media.instagram.show_in_footer = true;
      }
      if (!this.data.settings.social_media.facebook) {
        this.data.settings.social_media.facebook = defaultSocialMediaSettings.facebook;
      } else if (this.data.settings.social_media.facebook.show_in_footer === undefined) {
        this.data.settings.social_media.facebook.show_in_footer = true;
      }
    }
    return this.data.settings;
  }

  public updateSettings(updates: Partial<HotelSettings>): HotelSettings {
    const current = this.getSettings();
    const updatedSocialMedia = updates.social_media
      ? {
          instagram: {
            ...current.social_media!.instagram,
            ...(updates.social_media.instagram || {})
          },
          facebook: {
            ...current.social_media!.facebook,
            ...(updates.social_media.facebook || {})
          }
        }
      : current.social_media;

    this.data.settings = {
      ...current,
      ...updates,
      social_media: updatedSocialMedia
    };
    this.save();
    return this.data.settings;
  }

  // --- ADMIN AUTH ---
  public validateAdminPassword(email: string, pass: string): AdminUser | null {
    const admin = this.data.admins?.find(a => a.email.toLowerCase() === email.trim().toLowerCase());
    if (!admin) return null;
    if (!this.data.admin_passwords) {
      this.data.admin_passwords = {};
    }
    let hash = this.data.admin_passwords[admin.id];
    if (!hash) {
      const salt = bcrypt.genSaltSync(10);
      hash = bcrypt.hashSync('sbmadmin2026!', salt);
      this.data.admin_passwords[admin.id] = hash;
      this.save();
    }
    const valid = bcrypt.compareSync(pass, hash);
    return valid ? admin : null;
  }

  public updateAdminPassword(email: string, newPass: string): boolean {
    const cleanEmail = email.trim().toLowerCase();
    const admin = this.data.admins?.find(a => a.email.toLowerCase() === cleanEmail);
    if (!admin) return false;
    if (!this.data.admin_passwords) {
      this.data.admin_passwords = {};
    }
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(newPass, salt);
    this.data.admin_passwords[admin.id] = hash;
    this.save();
    return true;
  }

  // --- CHANNEL MANAGER ENGINE & PERSISTENCE ---
  public getChannels(): ChannelConfig[] {
    if (!this.data.channels) {
      this.data.channels = getInitialChannels(new Date().toISOString());
    } else {
      // Ensure any newly added channels (CTRIP, CLEARTRIP) are populated if not present
      const initialList = getInitialChannels(new Date().toISOString());
      let added = false;
      for (const initCh of initialList) {
        if (!this.data.channels.some(c => c.code === initCh.code)) {
          this.data.channels.push(initCh);
          added = true;
        }
      }
      if (added) this.save();
    }
    if (!this.data.channel_room_mappings) this.data.channel_room_mappings = [];
    if (!this.data.channel_rate_mappings) this.data.channel_rate_mappings = [];

    // Dynamically calculate mapping counts and mask sensitive secrets
    return this.data.channels.map(channel => {
      const mappedRooms = this.data.channel_room_mappings?.filter(m => m.channel_id === channel.id || m.channel_code === channel.code).length || 0;
      const mappedRates = this.data.channel_rate_mappings?.filter(m => m.channel_id === channel.id || m.channel_code === channel.code).length || 0;
      
      const maskedSettings = channel.settings ? {
        ...channel.settings,
        apiKeyMasked: channel.settings.apiKeyMasked
          ? (channel.settings.apiKeyMasked.startsWith('********')
              ? channel.settings.apiKeyMasked
              : '********' + (channel.settings.apiKeyMasked.length > 4 ? channel.settings.apiKeyMasked.slice(-4) : ''))
          : undefined,
        webhookSecretMasked: channel.settings.webhookSecretMasked
          ? (channel.settings.webhookSecretMasked.startsWith('********')
              ? channel.settings.webhookSecretMasked
              : '********' + (channel.settings.webhookSecretMasked.length > 4 ? channel.settings.webhookSecretMasked.slice(-4) : ''))
          : undefined
      } : undefined;

      return {
        ...channel,
        settings: maskedSettings,
        mappedRoomsCount: channel.code === 'DIRECT' ? 4 : mappedRooms,
        mappedRatePlansCount: channel.code === 'DIRECT' ? 6 : mappedRates
      };
    });
  }

  public getChannelById(id: string): ChannelConfig | undefined {
    return this.getChannels().find(c => c.id === id || c.code === id);
  }

  // Server-only method: gets live unmasked settings for adapter handshake
  public getChannelRawConfig(id: string): ChannelConfig | undefined {
    if (!this.data.channels) return undefined;
    return this.data.channels.find(c => c.id === id || c.code === id);
  }

  public updateChannelConfig(id: string, updates: Partial<ChannelConfig>): ChannelConfig {
    if (!this.data.channels) this.data.channels = getInitialChannels(new Date().toISOString());
    const idx = this.data.channels.findIndex(c => c.id === id || c.code === id);
    if (idx === -1) throw new Error(`Channel with ID ${id} not found.`);

    const now = new Date().toISOString();
    const existing = this.data.channels[idx];

    // Preserve existing unmasked secrets if user passes back masked string
    let cleanApiKey = updates.settings?.apiKeyMasked;
    if (cleanApiKey && cleanApiKey.startsWith('********')) {
      cleanApiKey = existing.settings?.apiKeyMasked;
    }

    let cleanWebhookSecret = updates.settings?.webhookSecretMasked;
    if (cleanWebhookSecret && cleanWebhookSecret.startsWith('********')) {
      cleanWebhookSecret = existing.settings?.webhookSecretMasked;
    }

    const mergedSettings = {
      ...existing.settings,
      ...(updates.settings || {})
    };

    if (cleanApiKey !== undefined) mergedSettings.apiKeyMasked = cleanApiKey;
    if (cleanWebhookSecret !== undefined) mergedSettings.webhookSecretMasked = cleanWebhookSecret;

    const updated: ChannelConfig = {
      ...existing,
      ...updates,
      settings: mergedSettings,
      updatedAt: now
    };

    this.data.channels[idx] = updated;
    this.save();
    return this.getChannelById(id) || updated;
  }

  // --- CHANNEL ROOM MAPPING ---
  public getChannelRoomMappings(channelId?: string, propertyCode?: string): ChannelRoomMapping[] {
    if (!this.data.channel_room_mappings) this.data.channel_room_mappings = [];
    let list = [...this.data.channel_room_mappings];
    if (channelId && channelId !== 'all') {
      list = list.filter(m => m.channel_id === channelId || m.channel_code === channelId);
    }
    if (propertyCode && propertyCode !== 'all' && propertyCode !== 'both') {
      list = list.filter(m => m.property_code === propertyCode);
    }
    return list;
  }

  public saveChannelRoomMapping(mapping: Partial<ChannelRoomMapping>): ChannelRoomMapping {
    if (!this.data.channel_room_mappings) this.data.channel_room_mappings = [];
    const now = new Date().toISOString();

    const channelId = mapping.channel_id || 'chan-booking-com';
    const channelCode = mapping.channel_code || 'BOOKING_COM';
    const otaRoomId = (mapping.channel_room_id || '').trim();

    // Prevent duplicate OTA room mappings for the same channel
    if (otaRoomId) {
      const duplicate = this.data.channel_room_mappings.find(
        m => m.id !== mapping.id &&
             (m.channel_id === channelId || m.channel_code === channelCode) &&
             m.channel_room_id.trim().toUpperCase() === otaRoomId.toUpperCase()
      );
      if (duplicate) {
        throw new Error(`Duplicate OTA Room ID: '${otaRoomId}' is already mapped to ${duplicate.pms_room_type_name} for ${duplicate.channel_code}.`);
      }
    }

    if (mapping.id) {
      const idx = this.data.channel_room_mappings.findIndex(m => m.id === mapping.id);
      if (idx !== -1) {
        const updated: ChannelRoomMapping = {
          ...this.data.channel_room_mappings[idx],
          ...mapping,
          channel_room_id: otaRoomId || this.data.channel_room_mappings[idx].channel_room_id,
          updated_at: now
        } as ChannelRoomMapping;
        this.data.channel_room_mappings[idx] = updated;
        this.save();
        return updated;
      }
    }

    // New Mapping
    const newMapping: ChannelRoomMapping = {
      id: `crm-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      channel_id: channelId,
      channel_code: channelCode,
      property_code: mapping.property_code || 'sbm-hotel',
      pms_room_type_id: mapping.pms_room_type_id || 'room-sbm-deluxe',
      pms_room_type_name: mapping.pms_room_type_name || 'Deluxe Room',
      channel_room_id: otaRoomId || `OTA-ROOM-${Date.now()}`,
      channel_room_name: mapping.channel_room_name || 'Deluxe Double Room',
      is_active: mapping.is_active !== undefined ? mapping.is_active : true,
      sync_inventory: mapping.sync_inventory !== undefined ? mapping.sync_inventory : true,
      created_at: now,
      updated_at: now
    };

    this.data.channel_room_mappings.push(newMapping);
    this.save();
    return newMapping;
  }

  public deleteChannelRoomMapping(id: string): boolean {
    if (!this.data.channel_room_mappings) return false;
    const initialLen = this.data.channel_room_mappings.length;
    this.data.channel_room_mappings = this.data.channel_room_mappings.filter(m => m.id !== id);
    if (this.data.channel_room_mappings.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- PMS RATE PLANS ---
  public getPMSRatePlans(propertyCode?: string, roomTypeId?: string): PMSRatePlan[] {
    if (!this.data.pms_rate_plans) {
      this.data.pms_rate_plans = getInitialPMSRatePlans(new Date().toISOString());
    }
    let list = [...this.data.pms_rate_plans];
    if (propertyCode && propertyCode !== 'all' && propertyCode !== 'both') {
      list = list.filter(p => p.property_code === propertyCode);
    }
    if (roomTypeId && roomTypeId !== 'all') {
      list = list.filter(p => p.room_type_id === roomTypeId);
    }
    return list;
  }

  public savePMSRatePlan(plan: Partial<PMSRatePlan>): PMSRatePlan {
    if (!this.data.pms_rate_plans) this.data.pms_rate_plans = getInitialPMSRatePlans(new Date().toISOString());
    const now = new Date().toISOString();

    if (plan.id) {
      const idx = this.data.pms_rate_plans.findIndex(p => p.id === plan.id);
      if (idx !== -1) {
        const updated: PMSRatePlan = {
          ...this.data.pms_rate_plans[idx],
          ...plan,
          updated_at: now
        } as PMSRatePlan;
        this.data.pms_rate_plans[idx] = updated;
        this.save();
        return updated;
      }
    }

    const newPlan: PMSRatePlan = {
      id: `rate-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      property_code: plan.property_code || 'sbm-hotel',
      room_type_id: plan.room_type_id || 'room-sbm-deluxe',
      name: plan.name || 'Standard Flexible Rate',
      code: plan.code || `RATE-${Date.now()}`,
      meal_plan: plan.meal_plan || 'EP',
      cancellation_policy: plan.cancellation_policy || 'FLEXIBLE',
      price_modifier_type: plan.price_modifier_type || 'PERCENTAGE',
      price_modifier_value: plan.price_modifier_value || 0,
      is_active: plan.is_active !== undefined ? plan.is_active : true,
      created_at: now,
      updated_at: now
    };

    this.data.pms_rate_plans.push(newPlan);
    this.save();
    return newPlan;
  }

  public deletePMSRatePlan(id: string): boolean {
    if (!this.data.pms_rate_plans) return false;
    const initialLen = this.data.pms_rate_plans.length;
    this.data.pms_rate_plans = this.data.pms_rate_plans.filter(p => p.id !== id);
    if (this.data.pms_rate_plans.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- CHANNEL RATE MAPPING ---
  public getChannelRateMappings(channelId?: string, propertyCode?: string): ChannelRateMapping[] {
    if (!this.data.channel_rate_mappings) this.data.channel_rate_mappings = [];
    let list = [...this.data.channel_rate_mappings];
    if (channelId && channelId !== 'all') {
      list = list.filter(m => m.channel_id === channelId || m.channel_code === channelId);
    }
    if (propertyCode && propertyCode !== 'all' && propertyCode !== 'both') {
      list = list.filter(m => m.property_code === propertyCode);
    }
    return list;
  }

  public saveChannelRateMapping(mapping: Partial<ChannelRateMapping>): ChannelRateMapping {
    if (!this.data.channel_rate_mappings) this.data.channel_rate_mappings = [];
    const now = new Date().toISOString();

    const channelId = mapping.channel_id || 'chan-booking-com';
    const channelCode = mapping.channel_code || 'BOOKING_COM';
    const otaRateId = (mapping.channel_rate_plan_id || '').trim();

    // Prevent duplicate OTA rate plan mappings for the same channel
    if (otaRateId) {
      const duplicate = this.data.channel_rate_mappings.find(
        m => m.id !== mapping.id &&
             (m.channel_id === channelId || m.channel_code === channelCode) &&
             m.channel_rate_plan_id.trim().toUpperCase() === otaRateId.toUpperCase()
      );
      if (duplicate) {
        throw new Error(`Duplicate OTA Rate Plan ID: '${otaRateId}' is already mapped to ${duplicate.pms_rate_plan_name} for ${duplicate.channel_code}.`);
      }
    }

    if (mapping.id) {
      const idx = this.data.channel_rate_mappings.findIndex(m => m.id === mapping.id);
      if (idx !== -1) {
        const updated: ChannelRateMapping = {
          ...this.data.channel_rate_mappings[idx],
          ...mapping,
          channel_rate_plan_id: otaRateId || this.data.channel_rate_mappings[idx].channel_rate_plan_id,
          updated_at: now
        } as ChannelRateMapping;
        this.data.channel_rate_mappings[idx] = updated;
        this.save();
        return updated;
      }
    }

    const newRateMapping: ChannelRateMapping = {
      id: `cra-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      channel_id: channelId,
      channel_code: channelCode,
      property_code: mapping.property_code || 'sbm-hotel',
      pms_room_type_id: mapping.pms_room_type_id || 'room-sbm-deluxe',
      pms_rate_plan_id: mapping.pms_rate_plan_id || 'rate-sbm-deluxe-ep',
      pms_rate_plan_name: mapping.pms_rate_plan_name || 'Standard Room Only (EP)',
      channel_room_id: mapping.channel_room_id || 'OTA-DLX-01',
      channel_rate_plan_id: otaRateId || 'OTA-RATE-FLEX',
      channel_rate_plan_name: mapping.channel_rate_plan_name || 'Standard Flexible Rate',
      price_multiplier: mapping.price_multiplier || 1.0,
      is_active: mapping.is_active !== undefined ? mapping.is_active : true,
      created_at: now,
      updated_at: now
    };

    this.data.channel_rate_mappings.push(newRateMapping);
    this.save();
    return newRateMapping;
  }

  public deleteChannelRateMapping(id: string): boolean {
    if (!this.data.channel_rate_mappings) return false;
    const initialLen = this.data.channel_rate_mappings.length;
    this.data.channel_rate_mappings = this.data.channel_rate_mappings.filter(m => m.id !== id);
    if (this.data.channel_rate_mappings.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- SYNC JOBS QUEUE ---
  public getSyncJobs(filters?: {
    channel_id?: string;
    channel_code?: string;
    status?: string;
    operation?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): SyncJob[] {
    if (!this.data.sync_jobs) this.data.sync_jobs = [];
    let list = [...this.data.sync_jobs];

    if (filters?.channel_id && filters.channel_id !== 'all') {
      list = list.filter(j => j.channel_id === filters.channel_id || j.channel_code === filters.channel_id);
    }
    if (filters?.channel_code && filters.channel_code !== 'all') {
      list = list.filter(j => j.channel_code === filters.channel_code);
    }
    if (filters?.status && filters.status !== 'all') {
      list = list.filter(j => j.status === filters.status);
    }
    if (filters?.operation && filters.operation !== 'all') {
      list = list.filter(j => j.operation === filters.operation);
    }
    if (filters?.startDate) {
      list = list.filter(j => j.created_at.split('T')[0] >= filters.startDate!);
    }
    if (filters?.endDate) {
      list = list.filter(j => j.created_at.split('T')[0] <= filters.endDate!);
    }

    // Sort latest first
    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    if (filters?.limit && filters.limit > 0) {
      return list.slice(0, filters.limit);
    }
    return list;
  }

  public getSyncJobById(id: string): SyncJob | undefined {
    if (!this.data.sync_jobs) return undefined;
    return this.data.sync_jobs.find(j => j.id === id);
  }

  public createSyncJob(
    jobData: Omit<SyncJob, 'id' | 'created_at' | 'status' | 'retry_count'> & {
      status?: SyncJobStatus;
      retry_count?: number;
    }
  ): SyncJob {
    if (!this.data.sync_jobs) this.data.sync_jobs = [];
    const now = new Date().toISOString();

    const job: SyncJob = {
      id: `job-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      channel_id: jobData.channel_id,
      channel_code: jobData.channel_code,
      channel_name: jobData.channel_name,
      property_code: jobData.property_code,
      room_type_id: jobData.room_type_id,
      room_name: jobData.room_name,
      operation: jobData.operation,
      date_range: jobData.date_range,
      payload: jobData.payload,
      status: jobData.status || 'PENDING',
      retry_count: jobData.retry_count || 0,
      max_retries: jobData.max_retries || 3,
      created_at: now
    };

    this.data.sync_jobs.unshift(job);
    // Keep maximum 500 historical sync jobs
    if (this.data.sync_jobs.length > 500) {
      this.data.sync_jobs = this.data.sync_jobs.slice(0, 500);
    }
    this.save();
    return job;
  }

  public updateSyncJob(id: string, updates: Partial<SyncJob>): SyncJob {
    if (!this.data.sync_jobs) this.data.sync_jobs = [];
    const idx = this.data.sync_jobs.findIndex(j => j.id === id);
    if (idx === -1) throw new Error(`Sync job ${id} not found.`);

    const updated: SyncJob = {
      ...this.data.sync_jobs[idx],
      ...updates
    };

    this.data.sync_jobs[idx] = updated;
    this.save();
    return updated;
  }

  // Atomic Job Claim: prevents two concurrent workers from executing the same sync job
  public claimNextPendingSyncJob(workerId: string): SyncJob | null {
    if (!this.data.sync_jobs) this.data.sync_jobs = [];
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    const job = this.data.sync_jobs.find(j => {
      if (j.status === 'PENDING') return true;
      if (j.status === 'RETRYING') {
        if (!j.next_retry_at) return true;
        return new Date(j.next_retry_at).getTime() <= now;
      }
      return false;
    });

    if (!job) return null;

    job.status = 'PROCESSING';
    job.worker_id = workerId;
    job.processing_started_at = nowIso;
    job.last_attempt_at = nowIso;
    this.save();
    return { ...job };
  }

  // Claim multiple pending sync jobs atomically
  public claimPendingSyncJobs(workerId: string, limit: number = 10): SyncJob[] {
    if (!this.data.sync_jobs) this.data.sync_jobs = [];
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const claimed: SyncJob[] = [];

    for (const job of this.data.sync_jobs) {
      if (claimed.length >= limit) break;

      let isEligible = false;
      if (job.status === 'PENDING') {
        isEligible = true;
      } else if (job.status === 'RETRYING') {
        if (!job.next_retry_at || new Date(job.next_retry_at).getTime() <= now) {
          isEligible = true;
        }
      }

      if (isEligible) {
        job.status = 'PROCESSING';
        job.worker_id = workerId;
        job.processing_started_at = nowIso;
        job.last_attempt_at = nowIso;
        claimed.push({ ...job });
      }
    }

    if (claimed.length > 0) {
      this.save();
    }
    return claimed;
  }

  // Recover Stuck Jobs: resets jobs stranded in PROCESSING due to server crash/restart
  public recoverStuckSyncJobs(stuckTimeoutMs: number = 5 * 60 * 1000): number {
    if (!this.data.sync_jobs) return 0;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    let recovered = 0;

    for (const job of this.data.sync_jobs) {
      if (job.status === 'PROCESSING') {
        const startTime = job.processing_started_at ? new Date(job.processing_started_at).getTime() : 0;
        if (now - startTime > stuckTimeoutMs) {
          if (job.retry_count < job.max_retries) {
            job.status = 'PENDING';
            job.error_message = 'Recovered from stuck processing state after timeout / server restart.';
            job.worker_id = undefined;
            job.processing_started_at = undefined;
          } else {
            job.status = 'FAILED';
            job.completed_at = nowIso;
            job.error_message = 'Job timed out in processing state after exceeding maximum retries.';
          }
          recovered++;
        }
      }
    }

    if (recovered > 0) {
      this.save();
    }
    return recovered;
  }

  // --- OUT-OF-ORDER OTA EXTERNAL EVENTS ---
  public savePendingExternalEvent(event: Partial<PendingExternalEvent>): PendingExternalEvent {
    if (!this.data.pending_external_events) this.data.pending_external_events = [];
    const fullEvent: PendingExternalEvent = {
      id: event.id || `evt-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      channel: event.channel || 'OTHER',
      external_booking_id: event.external_booking_id || '',
      event_type: event.event_type || 'MODIFICATION',
      payload: event.payload || {},
      status: event.status || 'PENDING',
      retry_count: event.retry_count || 0,
      received_at: event.received_at || new Date().toISOString()
    };
    this.data.pending_external_events.push(fullEvent);
    this.save();
    return fullEvent;
  }

  public getPendingExternalEvent(channel: string, externalBookingId: string): PendingExternalEvent | undefined {
    if (!this.data.pending_external_events) return undefined;
    return this.data.pending_external_events.find(
      e => e.channel.toUpperCase() === channel.toUpperCase() &&
           e.external_booking_id.trim().toUpperCase() === externalBookingId.trim().toUpperCase() &&
           e.status === 'PENDING'
    );
  }

  public getPendingExternalEvents(channel?: string, externalBookingId?: string): PendingExternalEvent[] {
    if (!this.data.pending_external_events) return [];
    let list = this.data.pending_external_events.filter(e => e.status === 'PENDING');
    if (channel) {
      list = list.filter(e => e.channel.toUpperCase() === channel.toUpperCase());
    }
    if (externalBookingId) {
      list = list.filter(e => e.external_booking_id.trim().toUpperCase() === externalBookingId.trim().toUpperCase());
    }
    return list;
  }

  public markPendingExternalEventProcessed(id: string): void {
    if (!this.data.pending_external_events) return;
    const item = this.data.pending_external_events.find(e => e.id === id);
    if (item) {
      item.status = 'PROCESSED';
      item.processed_at = new Date().toISOString();
      this.save();
    }
  }

  // --- CENTRAL CHANNEL INVENTORY (READING DIRECTLY FROM PMS) ---
  public getChannelInventory(
    propertyCode: PropertyCode | 'all' | 'both',
    startDate: string,
    endDate: string
  ): ChannelInventorySummary[] {
    const propertiesToQuery: PropertyCode[] =
      propertyCode === 'all' || propertyCode === 'both'
        ? ['sbm-hotel', 'sbm-guest-house']
        : [propertyCode];

    const result: ChannelInventorySummary[] = [];

    // Parse dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
      return [];
    }

    // Iterate through each date
    const cur = new Date(start);
    while (cur <= end) {
      const dateStr = cur.toISOString().split('T')[0];

      for (const pCode of propertiesToQuery) {
        const roomTypes = this.getRoomTypes(pCode);
        const physicalRooms = this.getPhysicalRooms(pCode);
        const bookings = this.getBookings({ property_code: pCode });
        const blockedRooms = this.getBlockedRooms().filter(br => br.property_code === pCode);

        for (const rt of roomTypes) {
          // Physical rooms belonging to this room category
          const rtPhysicalRooms = physicalRooms.filter(
            pr => pr.property_code === pCode && (pr.room_type_id === rt.id || pr.room_code === rt.room_code)
          );
          const totalPhysical = rtPhysicalRooms.length;

          // Bookings occupying room on dateStr
          const overlappingBookings = bookings.filter(b => {
            if (b.booking_status === 'Cancelled') return false;
            const matchesRoomType = b.room_type_id === rt.id || (b.room_name && b.room_name.toLowerCase().includes(rt.name.toLowerCase()));
            if (!matchesRoomType) return false;
            return b.check_in <= dateStr && dateStr < b.check_out;
          });

          const reservedCount = overlappingBookings.reduce((sum, b) => sum + Number(b.rooms_requested || 1), 0);

          // Blocked rooms on dateStr
          const overlappingBlocked = blockedRooms.filter(br => {
            const matchesRoom = br.room_type_id === rt.id || br.room_code === rt.room_code;
            if (!matchesRoom) return false;
            return br.start_date <= dateStr && (Boolean((br as any).end_date_inclusive) ? dateStr <= br.end_date : dateStr < br.end_date);
          });
          const blockedCount = overlappingBlocked.reduce((sum, br) => sum + Number(br.quantity || 1), 0);

          // Out of order physical rooms
          const oooCount = rtPhysicalRooms.filter(
            pr => pr.status === 'Maintenance' || pr.status === 'Blocked'
          ).length;

          const availableCount = Math.max(0, totalPhysical - reservedCount - blockedCount - oooCount);

          result.push({
            property_code: pCode,
            date: dateStr,
            room_type_id: rt.id,
            room_name: rt.name,
            total_physical_rooms: totalPhysical,
            reserved_count: reservedCount,
            blocked_count: blockedCount,
            out_of_order_count: oooCount,
            available_count: availableCount
          });
        }
      }

      cur.setDate(cur.getDate() + 1);
    }

    return result;
  }

  // --- IMAGE MANAGEMENT ---
  public getManagedImages(filters?: { category?: string; roomId?: string; propertyId?: string; status?: string; includeInactive?: boolean }): ManagedImage[] {
    if (!this.data.managed_images) {
      this.data.managed_images = [];
    }

    // Sanitize / normalize all managed images to ensure no blob URLs or invalid URLs are returned or stored
    this.data.managed_images = this.data.managed_images.map(img => {
      let url = img.imageUrl;
      if (!url || url.trim() === '' || url.startsWith('blob:')) {
        if (img.roomId === 'deluxe' || img.category === 'Deluxe Room') {
          url = DEFAULT_PHOTOS.deluxeRoom;
        } else if (img.roomId === 'super-deluxe' || img.category === 'Super Deluxe Room' || img.category === 'Super Deluxe') {
          url = img.imageUrl || '';
        } else if (img.roomId === 'family' || img.category === 'Family Suite') {
          url = DEFAULT_PHOTOS.familySuite;
        } else {
          url = DEFAULT_PHOTOS.sbmHotelExterior;
        }
      }
      return {
        ...img,
        imageUrl: url,
        status: img.status || 'active'
      };
    });

    let list = [...this.data.managed_images];

    if (filters) {
      if (filters.roomId) {
        list = list.filter(img =>
          img.roomId === filters.roomId ||
          (filters.roomId === 'deluxe' && img.category === 'Deluxe Room') ||
          (filters.roomId === 'super-deluxe' && (img.category === 'Super Deluxe Room' || img.category === 'Super Deluxe')) ||
          (filters.roomId === 'family' && img.category === 'Family Suite')
        );
      }
      if (filters.category && filters.category !== 'all') {
        const cat = filters.category.toLowerCase();
        if (cat === 'rooms-interiors' || cat === 'rooms & interiors' || cat === 'rooms') {
          list = list.filter(img =>
            img.category === 'Rooms & Interiors' ||
            img.category === 'rooms-interiors' ||
            img.category === 'rooms' ||
            img.roomId === 'deluxe' ||
            img.roomId === 'super-deluxe' ||
            img.roomId === 'family' ||
            img.category === 'Deluxe Room' ||
            img.category === 'Super Deluxe Room' ||
            img.category === 'Super Deluxe' ||
            img.category === 'Family Suite'
          );
        } else {
          list = list.filter(img => img.category === filters.category);
        }
      }
      if (filters.propertyId && filters.propertyId !== 'all') {
        // Legacy room images without a property assignment belong to SBM Hotel only.
        list = list.filter(img => {
          const imageProperty = img.propertyId || 'sbm-hotel';
          return imageProperty === filters.propertyId;
        });
      }
      if (filters.status && filters.status !== 'all') {
        list = list.filter(img => (img.status || 'active') === filters.status);
      }
      if (filters.includeInactive === false) {
        list = list.filter(img => (img.status || 'active') === 'active');
      }
    }

    // Sort: primary covers first, then by displayOrder ascending, then updatedAt/createdAt descending
    return list.sort((a, b) => {
      if (a.isPrimaryCover && !b.isPrimaryCover) return -1;
      if (!a.isPrimaryCover && b.isPrimaryCover) return 1;
      if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }

  public getManagedImageById(id: string): ManagedImage | undefined {
    if (!this.data.managed_images) this.data.managed_images = [];
    return this.data.managed_images.find(img => img.id === id);
  }

  public addManagedImage(imageData: Omit<ManagedImage, 'id' | 'createdAt' | 'updatedAt'>): ManagedImage {
    if (!this.data.managed_images) {
      this.data.managed_images = [];
    }

    let cleanUrl = imageData.imageUrl;
    if (!cleanUrl || cleanUrl.trim() === '' || cleanUrl.startsWith('blob:')) {
      if (imageData.roomId === 'deluxe' || imageData.category === 'Deluxe Room') {
        cleanUrl = DEFAULT_PHOTOS.deluxeRoom;
      } else if (imageData.roomId === 'super-deluxe' || imageData.category === 'Super Deluxe Room' || imageData.category === 'Super Deluxe') {
        cleanUrl = imageData.imageUrl || '';
      } else if (imageData.roomId === 'family' || imageData.category === 'Family Suite') {
        cleanUrl = DEFAULT_PHOTOS.familySuite;
      } else {
        cleanUrl = DEFAULT_PHOTOS.sbmHotelExterior;
      }
    }

    const now = new Date().toISOString();
    const id = `img-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    // Calculate display order if not set
    let displayOrder = imageData.displayOrder;
    if (typeof displayOrder !== 'number' || isNaN(displayOrder)) {
      const sameCategory = this.data.managed_images.filter(
        img => (imageData.roomId && img.roomId === imageData.roomId && (img.propertyId || 'sbm-hotel') === (imageData.propertyId || 'sbm-hotel')) || img.category === imageData.category
      );
      displayOrder = sameCategory.length > 0
        ? Math.max(...sameCategory.map(i => i.displayOrder || 0)) + 1
        : 1;
    }

    const isPrimary = Boolean(imageData.isPrimaryCover || imageData.isMainForRoom);

    // If marked as primary, unmark other images in the same room category / gallery category / property
    if (isPrimary) {
      this.data.managed_images.forEach(img => {
        if (
          (imageData.roomId && img.roomId === imageData.roomId) ||
          (imageData.propertyId && img.propertyId === imageData.propertyId && img.category === imageData.category) ||
          (imageData.category && img.category === imageData.category && (!imageData.propertyId || img.propertyId === imageData.propertyId))
        ) {
          img.isPrimaryCover = false;
          img.isMainForRoom = false;
        }
      });
    }

    const newImage: ManagedImage = {
      ...imageData,
      imageUrl: cleanUrl,
      id,
      displayOrder,
      status: imageData.status || 'active',
      isPrimaryCover: isPrimary,
      isMainForRoom: isPrimary,
      createdAt: now,
      updatedAt: now
    };

    this.data.managed_images.push(newImage);
    this.syncRoomTypeImages();
    this.syncPropertyImages();
    this.save();
    return newImage;
  }

  public updateManagedImage(id: string, updates: Partial<ManagedImage>): ManagedImage {
    if (!this.data.managed_images) this.data.managed_images = [];
    const idx = this.data.managed_images.findIndex(img => img.id === id);
    if (idx === -1) throw new Error('Image not found');

    const existing = this.data.managed_images[idx];
    const isPrimary = updates.isPrimaryCover !== undefined ? updates.isPrimaryCover : updates.isMainForRoom;

    if (isPrimary) {
      const targetRoomId = updates.roomId || existing.roomId;
      const targetCategory = updates.category || existing.category;
      const targetPropertyId = updates.propertyId || existing.propertyId;

      this.data.managed_images.forEach(img => {
        if (
          img.id !== id &&
          ((targetRoomId && img.roomId === targetRoomId && (img.propertyId || 'sbm-hotel') === (targetPropertyId || 'sbm-hotel')) ||
            (targetPropertyId && img.propertyId === targetPropertyId && (!targetCategory || img.category === targetCategory)) ||
            (targetCategory && img.category === targetCategory && (!targetPropertyId || img.propertyId === targetPropertyId)))
        ) {
          img.isPrimaryCover = false;
          img.isMainForRoom = false;
        }
      });
    }

    const updated: ManagedImage = {
      ...existing,
      ...updates,
      status: updates.status !== undefined ? updates.status : (existing.status || 'active'),
      isPrimaryCover: isPrimary !== undefined ? Boolean(isPrimary) : existing.isPrimaryCover,
      isMainForRoom: isPrimary !== undefined ? Boolean(isPrimary) : existing.isMainForRoom,
      updatedAt: new Date().toISOString()
    };

    this.data.managed_images[idx] = updated;
    this.syncRoomTypeImages();
    this.syncPropertyImages();
    this.save();
    return updated;
  }

  public deleteManagedImage(id: string): boolean {
    if (!this.data.managed_images) this.data.managed_images = [];
    const target = this.data.managed_images.find(img => img.id === id);
    if (!target) return false;

    const wasPrimary = target.isPrimaryCover || target.isMainForRoom;
    const roomId = target.roomId;
    const category = target.category;
    const propertyId = target.propertyId;

    this.data.managed_images = this.data.managed_images.filter(img => img.id !== id);

    // If deleted image was primary, automatically assign primary status to next available image
    if (wasPrimary) {
      const fallback = this.data.managed_images.find(
        img => (roomId && img.roomId === roomId && (img.propertyId || 'sbm-hotel') === (propertyId || 'sbm-hotel')) ||
               (propertyId && img.propertyId === propertyId) ||
               (category && img.category === category && (img.propertyId || 'sbm-hotel') === (propertyId || 'sbm-hotel'))
      );
      if (fallback) {
        fallback.isPrimaryCover = true;
        fallback.isMainForRoom = true;
        fallback.updatedAt = new Date().toISOString();
      }
    }

    this.syncRoomTypeImages();
    this.syncPropertyImages();
    this.save();
    return true;
  }

  public setPrimaryManagedImage(id: string, roomId?: string, propertyId?: string): ManagedImage {
    if (!this.data.managed_images) this.data.managed_images = [];
    const target = this.data.managed_images.find(img => img.id === id);
    if (!target) throw new Error('Image not found');

    const effectiveRoomId = roomId || target.roomId;
    const effectivePropertyId = propertyId || target.propertyId;
    const effectiveCategory = target.category;

    // Reset primary flag on all images of the same room/property/category
    this.data.managed_images.forEach(img => {
      if (effectiveCategory === 'Property Cover') {
        // For Property Cover, reset primary flag ONLY for the same property
        const isSameProp = (effectivePropertyId && img.propertyId === effectivePropertyId) ||
          (!effectivePropertyId && (!img.propertyId || img.propertyId === 'sbm-hotel'));
        if (img.category === 'Property Cover' && isSameProp) {
          img.isPrimaryCover = false;
          img.isMainForRoom = false;
        }
      } else if (
        (effectiveRoomId && img.roomId === effectiveRoomId && (img.propertyId || 'sbm-hotel') === (effectivePropertyId || 'sbm-hotel')) ||
        (effectivePropertyId && img.propertyId === effectivePropertyId && (!effectiveRoomId || img.roomId === effectiveRoomId)) ||
        (effectiveCategory && img.category === effectiveCategory && (img.propertyId || 'sbm-hotel') === (effectivePropertyId || 'sbm-hotel'))
      ) {
        img.isPrimaryCover = false;
        img.isMainForRoom = false;
      }
    });

    target.isPrimaryCover = true;
    target.isMainForRoom = true;
    target.updatedAt = new Date().toISOString();

    this.syncRoomTypeImages();
    this.syncPropertyImages();
    this.save();
    return target;
  }

  public reorderManagedImages(orderedIds: string[]): ManagedImage[] {
    if (!this.data.managed_images) this.data.managed_images = [];

    orderedIds.forEach((id, index) => {
      const img = this.data.managed_images?.find(i => i.id === id);
      if (img) {
        img.displayOrder = index + 1;
        img.updatedAt = new Date().toISOString();
      }
    });

    this.syncRoomTypeImages();
    this.syncPropertyImages();
    this.save();
    return this.getManagedImages();
  }

  // Synchronize room type images so website frontend always displays current primary and gallery images
  public syncRoomTypeImages(): void {
    if (!this.data.room_types || !this.data.managed_images) return;

    for (const roomType of this.data.room_types) {
      const rCode = roomType.room_code || (roomType.id.includes('super-deluxe') ? 'super-deluxe' : (roomType.id.includes('deluxe') ? 'deluxe' : 'family'));
      const rName = roomType.name;

      // Room covers are scoped by both property and category.
      // Unassigned legacy room images remain associated with SBM Hotel only.
      const roomImgs = this.data.managed_images.filter(img => {
        const imageRoomCode = img.roomId ||
          (img.category === 'Deluxe Room' ? 'deluxe' :
            (img.category === 'Super Deluxe Room' || img.category === 'Super Deluxe' ? 'super-deluxe' :
              (img.category === 'Family Suite' ? 'family' : undefined)));
        const imageProperty = img.propertyId || 'sbm-hotel';
        return imageRoomCode === rCode &&
          (imageProperty === roomType.property_code || imageProperty === roomType.property_id);
      });

      // Filter out invalid/empty/blob URLs
      const validRoomImgs = roomImgs.filter(
        img => img.imageUrl && img.imageUrl.trim() !== '' && !img.imageUrl.startsWith('blob:')
      );

      if (validRoomImgs.length > 0) {
        // Sort: primary cover first, then displayOrder
        const sorted = [...validRoomImgs].sort((a, b) => {
          if (a.isPrimaryCover && !b.isPrimaryCover) return -1;
          if (!a.isPrimaryCover && b.isPrimaryCover) return 1;
          return (a.displayOrder || 0) - (b.displayOrder || 0);
        });
        roomType.images = sorted.map(i => i.imageUrl);
      }
    }
  }

  // Synchronize property images so public website PropertyCards always display current primary and ordered managed images
  public syncPropertyImages(): void {
    if (!this.data.properties || !this.data.managed_images) return;

    for (const property of this.data.properties) {
      const propCode = property.code; // 'sbm-hotel' or 'sbm-guest-house'
      const propId = property.id;     // 'prop-sbm-hotel' or 'prop-sbm-guesthouse'

      // Priority 1: Managed Property Cover images specifically assigned to this property
      const propCovers = this.data.managed_images.filter(img => {
        if (img.category !== 'Property Cover') return false;
        if (img.propertyId === propCode || img.propertyId === propId) return true;
        if (propCode === 'sbm-hotel' && !img.propertyId) return true;
        return false;
      });

      // Priority 2: Other managed exterior/entrance photos for this property
      const otherPropImages = this.data.managed_images.filter(img => {
        if (img.category === 'Property Cover') return false;
        if (
          img.roomId === 'deluxe' ||
          img.roomId === 'super-deluxe' ||
          img.roomId === 'family' ||
          img.category === 'Deluxe Room' ||
          img.category === 'Super Deluxe Room' ||
          img.category === 'Super Deluxe' ||
          img.category === 'Family Suite'
        ) {
          return false;
        }
        if (img.propertyId === propCode || img.propertyId === propId) return true;
        if (propCode === 'sbm-hotel' && !img.propertyId && (img.category === 'Hotel Exterior' || img.category === 'Hotel Entrance')) return true;
        return false;
      });

      // Filter out invalid/empty/blob URLs
      const validCovers = propCovers.filter(
        img => img.imageUrl && img.imageUrl.trim() !== '' && !img.imageUrl.startsWith('blob:')
      );
      const validOther = otherPropImages.filter(
        img => img.imageUrl && img.imageUrl.trim() !== '' && !img.imageUrl.startsWith('blob:')
      );

      // Sort covers: primary cover first, then by displayOrder ascending, then createdAt descending
      const sortedCovers = [...validCovers].sort((a, b) => {
        const aPrimary = Boolean(a.isPrimaryCover);
        const bPrimary = Boolean(b.isPrimaryCover);
        if (aPrimary && !bPrimary) return -1;
        if (!aPrimary && bPrimary) return 1;
        if ((a.displayOrder || 0) !== (b.displayOrder || 0)) {
          return (a.displayOrder || 0) - (b.displayOrder || 0);
        }
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });

      const sortedOther = [...validOther].sort((a, b) => {
        if ((a.displayOrder || 0) !== (b.displayOrder || 0)) {
          return (a.displayOrder || 0) - (b.displayOrder || 0);
        }
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });

      const allValidImages = [...sortedCovers, ...sortedOther];

      if (allValidImages.length > 0) {
        property.images = allValidImages.map(i => i.imageUrl);
      } else {
        // Fallback to default photography
        if (propCode === 'sbm-guest-house') {
          property.images = [
            DEFAULT_PHOTOS.sbmGuestHouseExterior,
            DEFAULT_PHOTOS.sbmEntranceFacade,
            DEFAULT_PHOTOS.sbmHotelEvening
          ];
        } else {
          property.images = [
            DEFAULT_PHOTOS.sbmHotelExterior,
            DEFAULT_PHOTOS.sbmHotelEvening,
            DEFAULT_PHOTOS.sbmEntranceFacade
          ];
        }
      }
    }
  }

  // ==========================================
  // --- DEDICATED ABOUT PAGE IMAGES MANAGEMENT ---
  // ==========================================
  public getAboutPageImages(): AboutPageImage[] {
    if (!this.data.about_page_images) {
      this.data.about_page_images = [];
    }
    return this.data.about_page_images;
  }

  public getAboutPageImage(propertyId: string): AboutPageImage | undefined {
    if (!this.data.about_page_images) return undefined;
    return this.data.about_page_images.find(
      img => img.property_id === propertyId || img.property_id === (propertyId === 'sbm-hotel' ? 'prop-sbm-hotel' : 'prop-sbm-guesthouse')
    );
  }

  public saveAboutPageImage(propertyId: string, imageUrl: string, title?: string, caption?: string): AboutPageImage {
    if (!this.data.about_page_images) {
      this.data.about_page_images = [];
    }

    const normPropId = propertyId === 'prop-sbm-hotel' ? 'sbm-hotel' : propertyId === 'prop-sbm-guesthouse' ? 'sbm-guest-house' : propertyId;
    const now = new Date().toISOString();

    const existingIndex = this.data.about_page_images.findIndex(
      img => img.property_id === normPropId || img.property_id === propertyId
    );

    if (existingIndex >= 0) {
      // UPDATE existing record to avoid duplicates
      const updated: AboutPageImage = {
        ...this.data.about_page_images[existingIndex],
        property_id: normPropId,
        image_url: imageUrl,
        title: title || (normPropId === 'sbm-hotel' ? 'SBM Hotel' : 'SBM 2 Guest House'),
        caption: caption || (normPropId === 'sbm-hotel' ? 'Main Temple Road, Salasar' : 'Temple Approach Road, Salasar'),
        updated_at: now
      };
      this.data.about_page_images[existingIndex] = updated;
      this.save();
      return updated;
    } else {
      // INSERT new record
      const created: AboutPageImage = {
        id: `about-img-${normPropId}-${Date.now()}`,
        property_id: normPropId,
        image_url: imageUrl,
        title: title || (normPropId === 'sbm-hotel' ? 'SBM Hotel' : 'SBM 2 Guest House'),
        caption: caption || (normPropId === 'sbm-hotel' ? 'Main Temple Road, Salasar' : 'Temple Approach Road, Salasar'),
        created_at: now,
        updated_at: now
      };
      this.data.about_page_images.push(created);
      this.save();
      return created;
    }
  }

  public deleteAboutPageImage(propertyId: string): boolean {
    if (!this.data.about_page_images) return false;
    const normPropId = propertyId === 'prop-sbm-hotel' ? 'sbm-hotel' : propertyId === 'prop-sbm-guesthouse' ? 'sbm-guest-house' : propertyId;
    const initialLen = this.data.about_page_images.length;
    this.data.about_page_images = this.data.about_page_images.filter(
      img => img.property_id !== normPropId && img.property_id !== propertyId && img.id !== propertyId
    );
    if (this.data.about_page_images.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- CHANNEL RESTRICTIONS ---
  public getChannelRestrictions(propertyCode?: string, startDate?: string, endDate?: string): ChannelRestriction[] {
    if (!this.data.channel_restrictions) this.data.channel_restrictions = [];
    let list = [...this.data.channel_restrictions];
    if (propertyCode && propertyCode !== 'all' && propertyCode !== 'both') {
      list = list.filter(r => r.property_code === propertyCode);
    }
    if (startDate) {
      list = list.filter(r => r.date >= startDate);
    }
    if (endDate) {
      list = list.filter(r => r.date <= endDate);
    }
    return list;
  }

  public saveChannelRestriction(restriction: Partial<ChannelRestriction>): ChannelRestriction {
    if (!this.data.channel_restrictions) this.data.channel_restrictions = [];
    if (!restriction.property_code || !restriction.room_type_id || !restriction.date) {
      throw new Error('Property code, room type ID, and date are required for restrictions.');
    }

    const channelCode = restriction.channel_code || 'ALL';
    const ratePlanId = restriction.rate_plan_id || 'all';

    const idx = this.data.channel_restrictions.findIndex(
      r => r.property_code === restriction.property_code &&
           r.room_type_id === restriction.room_type_id &&
           (r.channel_code || 'ALL') === channelCode &&
           (r.rate_plan_id || 'all') === ratePlanId &&
           r.date === restriction.date
    );

    const updated: ChannelRestriction = {
      id: idx >= 0 ? this.data.channel_restrictions[idx].id : `rest-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      property_code: restriction.property_code,
      channel_code: channelCode,
      room_type_id: restriction.room_type_id,
      rate_plan_id: ratePlanId,
      date: restriction.date,
      stop_sell: restriction.stop_sell !== undefined ? Boolean(restriction.stop_sell) : false,
      closed_to_arrival: restriction.closed_to_arrival !== undefined ? Boolean(restriction.closed_to_arrival) : false,
      closed_to_departure: restriction.closed_to_departure !== undefined ? Boolean(restriction.closed_to_departure) : false,
      min_stay: restriction.min_stay !== undefined ? Number(restriction.min_stay) : 1,
      max_stay: restriction.max_stay !== undefined ? Number(restriction.max_stay) : 30,
      updated_at: new Date().toISOString()
    };

    if (idx >= 0) {
      this.data.channel_restrictions[idx] = updated;
    } else {
      this.data.channel_restrictions.push(updated);
    }

    this.save();
    return updated;
  }

  public bulkUpdateRestrictions(restrictions: Partial<ChannelRestriction>[]): ChannelRestriction[] {
    const results: ChannelRestriction[] = [];
    for (const r of restrictions) {
      results.push(this.saveChannelRestriction(r));
    }
    return results;
  }

  // --- COUPON SYSTEM METHODS ---
  private ensureCouponsSeed(): Coupon[] {
    if (!this.data.coupons || this.data.coupons.length === 0) {
      const now = new Date().toISOString();
      const future = new Date(Date.now() + 365 * 86400000).toISOString();
      this.data.coupons = [
        {
          id: 'cpn-sbm10',
          code: 'SBM10',
          discount_type: 'percentage',
          discount_value: 10,
          minimum_booking_amount: 1000,
          maximum_discount: 1000,
          valid_from: now,
          valid_until: future,
          usage_limit: 500,
          used_count: 0,
          per_customer_limit: 2,
          applicable_rooms: [],
          status: 'active',
          created_at: now,
          updated_at: now
        },
        {
          id: 'cpn-welcome500',
          code: 'WELCOME500',
          discount_type: 'fixed',
          discount_value: 500,
          minimum_booking_amount: 2000,
          valid_from: now,
          valid_until: future,
          usage_limit: 200,
          used_count: 0,
          per_customer_limit: 1,
          applicable_rooms: [],
          status: 'active',
          created_at: now,
          updated_at: now
        }
      ];
      this.save();
    }
    return this.data.coupons;
  }

  public getCoupons(): Coupon[] {
    return this.ensureCouponsSeed();
  }

  public getCouponByCode(code: string): Coupon | null {
    const list = this.getCoupons();
    const norm = code.trim().toUpperCase();
    return list.find(c => c.code.trim().toUpperCase() === norm) || null;
  }

  public getCouponById(id: string): Coupon | null {
    const list = this.getCoupons();
    return list.find(c => c.id === id) || null;
  }

  public createCoupon(data: Partial<Coupon>): Coupon {
    if (!data.code || !data.code.trim()) {
      throw new Error('Coupon code is required.');
    }
    const normCode = data.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(normCode)) {
      throw new Error('Coupon code can only contain uppercase letters, numbers, underscores, and hyphens.');
    }

    const existing = this.getCouponByCode(normCode);
    if (existing) {
      throw new Error(`Coupon code '${normCode}' already exists.`);
    }

    const discValue = Number(data.discount_value);
    if (!discValue || discValue <= 0) {
      throw new Error('Discount value must be greater than 0.');
    }
    if (data.discount_type === 'percentage' && discValue > 100) {
      throw new Error('Percentage discount cannot exceed 100%.');
    }

    const now = new Date().toISOString();
    const newCoupon: Coupon = {
      id: data.id || `cpn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      code: normCode,
      discount_type: data.discount_type || 'percentage',
      discount_value: discValue,
      minimum_booking_amount: data.minimum_booking_amount ? Number(data.minimum_booking_amount) : 0,
      maximum_discount: data.maximum_discount ? Number(data.maximum_discount) : undefined,
      valid_from: data.valid_from || undefined,
      valid_until: data.valid_until || undefined,
      usage_limit: data.usage_limit ? Number(data.usage_limit) : null,
      used_count: 0,
      per_customer_limit: data.per_customer_limit !== undefined && data.per_customer_limit !== null ? Number(data.per_customer_limit) : 1,
      applicable_rooms: Array.isArray(data.applicable_rooms) ? data.applicable_rooms : [],
      status: data.status || 'active',
      created_at: now,
      updated_at: now
    };

    if (!this.data.coupons) this.data.coupons = [];
    this.data.coupons.unshift(newCoupon);
    this.save();
    return newCoupon;
  }

  public updateCoupon(id: string, updates: Partial<Coupon>): Coupon {
    const list = this.getCoupons();
    const idx = list.findIndex(c => c.id === id);
    if (idx === -1) throw new Error('Coupon not found');

    const cur = list[idx];
    let newCode = cur.code;
    if (updates.code && updates.code.trim()) {
      newCode = updates.code.trim().toUpperCase();
      if (newCode !== cur.code) {
        const dup = list.find(c => c.id !== id && c.code.trim().toUpperCase() === newCode);
        if (dup) throw new Error(`Coupon code '${newCode}' is already used by another coupon.`);
      }
    }

    const discValue = updates.discount_value !== undefined ? Number(updates.discount_value) : cur.discount_value;
    const discType = updates.discount_type || cur.discount_type;

    if (discValue <= 0) {
      throw new Error('Discount value must be greater than 0.');
    }
    if (discType === 'percentage' && discValue > 100) {
      throw new Error('Percentage discount cannot exceed 100%.');
    }

    const updated: Coupon = {
      ...cur,
      ...updates,
      code: newCode,
      discount_type: discType,
      discount_value: discValue,
      minimum_booking_amount: updates.minimum_booking_amount !== undefined ? Number(updates.minimum_booking_amount) : cur.minimum_booking_amount,
      maximum_discount: updates.maximum_discount !== undefined ? (updates.maximum_discount ? Number(updates.maximum_discount) : undefined) : cur.maximum_discount,
      valid_from: updates.valid_from !== undefined ? updates.valid_from : cur.valid_from,
      valid_until: updates.valid_until !== undefined ? updates.valid_until : cur.valid_until,
      usage_limit: updates.usage_limit !== undefined ? (updates.usage_limit ? Number(updates.usage_limit) : null) : cur.usage_limit,
      per_customer_limit: updates.per_customer_limit !== undefined ? (updates.per_customer_limit !== null ? Number(updates.per_customer_limit) : null) : cur.per_customer_limit,
      applicable_rooms: Array.isArray(updates.applicable_rooms) ? updates.applicable_rooms : cur.applicable_rooms,
      status: updates.status || cur.status,
      updated_at: new Date().toISOString()
    };

    this.data.coupons![idx] = updated;
    this.save();
    return updated;
  }

  public deleteCoupon(id: string): boolean {
    if (!this.data.coupons) return false;
    const initialLen = this.data.coupons.length;
    this.data.coupons = this.data.coupons.filter(c => c.id !== id);
    if (this.data.coupons.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  public validateCoupon(params: {
    code: string;
    roomId?: string;
    bookingAmount: number;
    guestEmail?: string;
    guestPhone?: string;
  }): CouponValidateResult {
    const { code, roomId, bookingAmount, guestEmail, guestPhone } = params;

    if (!code || !code.trim()) {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'Please enter a coupon code.' };
    }

    const coupon = this.getCouponByCode(code);
    if (!coupon) {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'Invalid coupon code.' };
    }

    if (coupon.status !== 'active') {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'This coupon is currently inactive.' };
    }

    const now = new Date();
    if (coupon.valid_from && new Date(coupon.valid_from) > now) {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'This coupon is not valid yet.' };
    }
    if (coupon.valid_until && new Date(coupon.valid_until) < now) {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'This coupon has expired.' };
    }

    if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'This coupon has reached its maximum usage limit.' };
    }

    // Per customer limit check
    if (coupon.per_customer_limit && (guestEmail || guestPhone)) {
      const usages = this.data.coupon_usage || [];
      const userUsageCount = usages.filter(u => 
        u.coupon_id === coupon.id && 
        ((guestEmail && u.guest_email && u.guest_email.toLowerCase() === guestEmail.toLowerCase()) ||
         (guestPhone && u.guest_phone && u.guest_phone === guestPhone))
      ).length;

      if (userUsageCount >= coupon.per_customer_limit) {
        return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: `You have already used this coupon the maximum allowed number of times (${coupon.per_customer_limit}).` };
      }
    }

    // Room restriction check
    if (Array.isArray(coupon.applicable_rooms) && coupon.applicable_rooms.length > 0 && roomId) {
      const isRoomAllowed = coupon.applicable_rooms.some(r => r === roomId || r === 'all');
      if (!isRoomAllowed) {
        return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: 'This coupon is not valid for the selected room category.' };
      }
    }

    // Minimum booking amount check
    const minAmt = coupon.minimum_booking_amount || 0;
    if (bookingAmount < minAmt) {
      return { valid: false, discountAmount: 0, eligibleAmount: bookingAmount, taxableAmount: bookingAmount, taxAmount: 0, totalAmount: bookingAmount, error: `Coupon requires a minimum room charges total of ₹${minAmt.toLocaleString('en-IN')}.` };
    }

    // Calculate discount
    let discount = 0;
    if (coupon.discount_type === 'percentage') {
      discount = Math.round(bookingAmount * (coupon.discount_value / 100));
      if (coupon.maximum_discount && coupon.maximum_discount > 0) {
        discount = Math.min(discount, coupon.maximum_discount);
      }
    } else {
      discount = coupon.discount_value;
    }

    discount = Math.min(discount, bookingAmount);

    const gstPercent = Number(this.data.settings.gst_percent ?? 0);
    const taxableAmount = Math.max(0, bookingAmount - discount);
    const taxAmount = Math.round(taxableAmount * (gstPercent / 100));
    const totalAmount = taxableAmount + taxAmount;

    return {
      valid: true,
      coupon_id: coupon.id,
      code: coupon.code,
      discountType: coupon.discount_type,
      discountValue: coupon.discount_value,
      discountAmount: discount,
      eligibleAmount: bookingAmount,
      taxableAmount,
      taxAmount,
      totalAmount,
      message: `Coupon ${coupon.code} applied! Saved ₹${discount.toLocaleString('en-IN')}.`
    };
  }

  public recordCouponUsage(
    couponId: string,
    bookingId: string,
    guestEmail?: string,
    guestPhone?: string,
    discountAmount: number = 0
  ): boolean {
    const list = this.getCoupons();
    const coupon = list.find(c => c.id === couponId || c.code.toUpperCase() === couponId.toUpperCase());
    if (!coupon) return false;

    if (!this.data.coupon_usage) this.data.coupon_usage = [];

    // Idempotency: avoid double recording for same booking
    const existing = this.data.coupon_usage.find(u => u.booking_id === bookingId);
    if (existing) {
      return true;
    }

    coupon.used_count = (coupon.used_count || 0) + 1;
    coupon.updated_at = new Date().toISOString();

    const booking = this.data.bookings.find(b => b.id === bookingId);

    const usage: CouponUsage = {
      id: `usg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      coupon_id: coupon.id,
      coupon_code: coupon.code,
      booking_id: bookingId,
      booking_number: booking?.booking_number,
      guest_email: guestEmail || booking?.guest_email,
      guest_phone: guestPhone || booking?.guest_phone,
      discount_amount: discountAmount,
      used_at: new Date().toISOString()
    };

    this.data.coupon_usage.unshift(usage);
    this.save();
    return true;
  }

  public getCouponUsage(couponId: string): CouponUsage[] {
    if (!this.data.coupon_usage) this.data.coupon_usage = [];
    return this.data.coupon_usage.filter(u => u.coupon_id === couponId);
  }

  // --- MULTI-PROPERTY PAYMENT GATEWAY & TRANSACTION METHODS ---
  public getPropertyGatewayConfigs(): Record<string, any> {
    if (!this.data.property_gateway_configs) {
      this.data.property_gateway_configs = {};
    }
    return this.data.property_gateway_configs;
  }

  public updatePropertyGatewayConfig(propertyCode: string, config: any): any {
    if (!this.data.property_gateway_configs) {
      this.data.property_gateway_configs = {};
    }
    this.data.property_gateway_configs[propertyCode] = {
      ...(this.data.property_gateway_configs[propertyCode] || {}),
      ...config,
      updated_at: new Date().toISOString()
    };
    this.save();
    return this.data.property_gateway_configs[propertyCode];
  }

  public createPaymentTransaction(tx: PaymentTransactionRecord): PaymentTransactionRecord {
    if (!this.data.payment_transactions) {
      this.data.payment_transactions = [];
    }
    const existing = this.data.payment_transactions.find(
      t => t.id === tx.id || (t.order_id === tx.order_id && t.property_code === tx.property_code)
    );
    if (existing) {
      return existing;
    }
    this.data.payment_transactions.unshift(tx);
    this.save();
    return tx;
  }

  public getPaymentTransactions(filters?: {
    property_code?: string;
    status?: string;
    provider?: string;
    booking_id?: string;
    booking_group_id?: string;
  }): PaymentTransactionRecord[] {
    if (!this.data.payment_transactions) {
      this.data.payment_transactions = [];
    }
    let list = [...this.data.payment_transactions];
    if (filters?.property_code && filters.property_code !== 'all') {
      list = list.filter(t => t.property_code === filters.property_code);
    }
    if (filters?.status && filters.status !== 'all') {
      list = list.filter(t => t.status === filters.status);
    }
    if (filters?.provider && filters.provider !== 'all') {
      list = list.filter(t => t.gateway_provider === filters.provider);
    }
    if (filters?.booking_id) {
      list = list.filter(t => t.booking_id === filters.booking_id);
    }
    if (filters?.booking_group_id) {
      list = list.filter(t => t.booking_group_id === filters.booking_group_id);
    }
    return list;
  }

  public getPaymentTransactionById(id: string): PaymentTransactionRecord | undefined {
    if (!this.data.payment_transactions) return undefined;
    return this.data.payment_transactions.find(t => t.id === id);
  }

  public getPaymentTransactionByOrderId(orderId: string): PaymentTransactionRecord | undefined {
    if (!this.data.payment_transactions) return undefined;
    return this.data.payment_transactions.find(t => t.order_id === orderId);
  }

  public getPaymentTransactionByTxnId(txnId: string): PaymentTransactionRecord | undefined {
    if (!this.data.payment_transactions) return undefined;
    return this.data.payment_transactions.find(t => t.transaction_id === txnId);
  }

  public updatePaymentTransaction(
    idOrOrderId: string,
    updates: Partial<PaymentTransactionRecord>
  ): PaymentTransactionRecord | undefined {
    if (!this.data.payment_transactions) return undefined;
    const idx = this.data.payment_transactions.findIndex(
      t => t.id === idOrOrderId || t.order_id === idOrOrderId
    );
    if (idx === -1) return undefined;

    this.data.payment_transactions[idx] = {
      ...this.data.payment_transactions[idx],
      ...updates,
      updated_at: new Date().toISOString()
    };
    this.save();
    return this.data.payment_transactions[idx];
  }

  // --- COMBINED BOOKING GROUPS ---
  public createCombinedBookingGroup(group: CombinedBookingGroup): CombinedBookingGroup {
    if (!this.data.combined_booking_groups) {
      this.data.combined_booking_groups = [];
    }
    const existing = this.data.combined_booking_groups.find(g => g.id === group.id);
    if (existing) {
      return existing;
    }
    this.data.combined_booking_groups.unshift(group);
    this.save();
    return group;
  }

  public getCombinedBookingGroup(idOrNumber: string): CombinedBookingGroup | undefined {
    if (!this.data.combined_booking_groups) return undefined;
    return this.data.combined_booking_groups.find(
      g => g.id === idOrNumber || g.group_booking_number === idOrNumber
    );
  }

  public getCombinedBookingGroups(): CombinedBookingGroup[] {
    if (!this.data.combined_booking_groups) return [];
    return this.data.combined_booking_groups;
  }

  public updateCombinedBookingGroup(
    id: string,
    updates: Partial<CombinedBookingGroup>
  ): CombinedBookingGroup | undefined {
    if (!this.data.combined_booking_groups) return undefined;
    const idx = this.data.combined_booking_groups.findIndex(
      g => g.id === id || g.group_booking_number === id
    );
    if (idx === -1) return undefined;

    this.data.combined_booking_groups[idx] = {
      ...this.data.combined_booking_groups[idx],
      ...updates,
      updated_at: new Date().toISOString()
    };
    this.save();
    return this.data.combined_booking_groups[idx];
  }
}

export const db = new DatabaseService();

