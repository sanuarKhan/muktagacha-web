export type UserRole = "BUYER" | "VENDOR" | "PROVIDER" | "ADMIN" | "RIDER";
export type Vertical = "MARKETPLACE" | "PHARMACY" | "SERVICES" | "EDUCATION";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "OUT_FOR_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";
export type PaymentMethod = "CASH_ON_DELIVERY" | "BKASH" | "NAGAD" | "SKODEPAY" | "WALLET";
export type PaymentVerificationStatus =
  | "NOT_SUBMITTED"
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "REJECTED";

export interface User {
  id: string;
  phone: string;
  fullName: string;
  role: UserRole;
  area?: string | null;
  ward?: string | null;
  createdAt?: string;
}

export type VerificationStatus = "UNVERIFIED" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";

export interface Organization {
  id: string;
  ownerUserId?: string;
  name: string;
  logoUrl?: string | null;
  vertical: Vertical;
  area?: string | null;
  ward?: string | null;
  deliveryRadiusKm?: string | null;
  approvalStatus: ApprovalStatus;
  // Admin's reason when the shop was rejected (shown to the vendor)
  approvalNote?: string | null;
  createdAt: string;
  bkashNumber?: string | null;
  nagadNumber?: string | null;
  cloudinaryCloudName?: string | null;
  skodePayEnabled?: boolean;
  latitude?: string | null;
  longitude?: string | null;
  verificationStatus?: VerificationStatus;
  tradeLicenseUrl?: string | null;
  nidUrl?: string | null;
  verificationNote?: string | null;
  verifiedAt?: string | null;
  avgRating?: string | null;
  reviewCount?: number;
  // Public shop page (/shop/<slug>)
  slug?: string | null;
  bannerUrl?: string | null;
  tagline?: string | null;
  description?: string | null;
  facebookUrl?: string | null;
  whatsappNumber?: string | null;
}

export interface ShopReview {
  id: string;
  organizationId: string;
  buyerId: string;
  buyer?: { fullName: string };
  orderId?: string | null;
  serviceRequestId?: string | null;
  rating: number;
  comment?: string | null;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  vertical: Vertical;
  parentId?: string | null;
  children?: Category[];
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: string;
  url: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  sku?: string | null;
  optionValues: Record<string, string>;
  priceOverride?: string | null;
  // null = stock not tracked (always available)
  stockCount: number | null;
  isActive: boolean;
}

export interface Product {
  id: string;
  organizationId: string;
  categoryId?: string | null;
  category?: Category | null;
  name: string;
  slug: string;
  description?: string | null;
  basePrice: string;
  hasVariants: boolean;
  // products without options; null = not tracked (always available)
  stockCount?: number | null;
  requiresPrescription?: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  organization?: Organization;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId?: string | null;
  product?: Product;
  variant?: ProductVariant | null;
  quantity: number;
  price: string;
}

export type PrescriptionStatus = "NOT_REQUIRED" | "PENDING_UPLOAD" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export type EscrowStatus = "NOT_APPLICABLE" | "HELD" | "RELEASED" | "REFUNDED";

export interface Order {
  id: string;
  buyerId: string;
  organizationId: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentTrxId?: string | null;
  paymentVerification: PaymentVerificationStatus;
  paymentVerifiedAt?: string | null;
  riderId?: string | null;
  rider?: { fullName: string; phone: string } | null;
  deliveryNote?: string | null;
  deliveredAt?: string | null;
  deliveryLatitude?: string | null;
  deliveryLongitude?: string | null;
  deliveryAddressText?: string | null;
  isGift?: boolean;
  recipientId?: string | null;
  recipient?: User | null;
  giftMessage?: string | null;
  giftSenderAnonymous?: boolean;
  requiresPrescription?: boolean;
  prescriptionImageUrl?: string | null;
  prescriptionStatus?: PrescriptionStatus;
  prescriptionRejectionNote?: string | null;
  createdAt: string;
  items: OrderItem[];
  organization?: Organization;
  buyer?: User;
  shopReview?: ShopReview | null;
  escrowStatus?: EscrowStatus;
  buyerConfirmedAt?: string | null;
  deliveryMethod?: DeliveryMethod;
  // Latest courier parcel (backend includes at most one, newest first).
  shipments?: ShipmentSummary[];
}

// ---- Nationwide courier delivery -------------------------------------------
export type CourierProviderId = "STEADFAST" | "PATHAO" | "REDX";
export type DeliveryMethod = "LOCAL_RIDER" | "COURIER";
export type ShipmentStatus =
  | "PENDING"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "ON_HOLD"
  | "DELIVERED"
  | "PARTIAL_DELIVERED"
  | "RETURNING"
  | "RETURNED"
  | "CANCELLED"
  | "UNKNOWN";

export interface ShipmentSummary {
  id: string;
  provider: CourierProviderId;
  consignmentId?: string | null;
  trackingCode?: string | null;
  status: ShipmentStatus;
  codAmount?: string | number | null;
  createdAt: string;
}

export interface ShipmentEvent {
  at: string;
  status: ShipmentStatus;
  rawStatus?: string;
  source?: string;
  message?: string | null;
}

export interface Shipment extends ShipmentSummary {
  orderId?: string;
  organizationId?: string;
  providerLabel: string;
  invoice?: string;
  rawStatus?: string | null;
  deliveryCharge?: number | null;
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  weightKg?: number | null;
  note?: string | null;
  meta?: Record<string, unknown> | null;
  events: ShipmentEvent[];
  trackingUrl?: string | null;
  isFinal?: boolean;
  credentialSource?: "SHOP" | "PLATFORM";
  lastSyncedAt?: string | null;
  deliveredAt?: string | null;
  organization?: { id: string; name: string };
}

export interface CourierProviderInfo {
  id: CourierProviderId;
  label: string;
  capabilities: { cancel: boolean; quote: boolean; locations: boolean; sandbox: boolean };
  credentialFields: { key: string; label: string; secret: boolean; optional?: boolean }[];
  platformAvailable: boolean;
  beta: boolean;
}

export interface CourierAccount {
  id: string;
  organizationId: string;
  provider: CourierProviderId;
  keyHint?: string | null;
  defaultStoreId?: string | null;
  isActive: boolean;
  webhookToken: string;
  webhookPath: string;
  webhookUrl?: string | null;
  lastTestedAt?: string | null;
  lastTestOk?: boolean | null;
  lastTestMessage?: string | null;
}

export interface LocationOption {
  id: number | string;
  name: string;
  extra?: Record<string, unknown>;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface CloudinaryUploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
}

export interface MarketingContact {
  id: string;
  organizationId: string;
  phone: string;
  name?: string | null;
  createdAt: string;
}

export type CampaignStatus = "DRAFT" | "SENDING" | "SENT" | "FAILED";

export interface MarketingCampaign {
  id: string;
  organizationId: string;
  message: string;
  status: CampaignStatus;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
  sentAt?: string | null;
}

export interface RiderProfile {
  id: string;
  userId: string;
  vehicleType?: string | null;
  coverageArea?: string | null;
  approvalStatus: ApprovalStatus;
  avgRating?: string | null;
  completedDeliveries: number;
  createdAt: string;
  user?: User;
}

// ───────────────────────── Chat ─────────────────────────

export interface ChatUser {
  id: string;
  fullName: string;
  role: UserRole;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  sender?: ChatUser;
  body: string;
  readAt?: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  organizationId: string;
  organization?: { id: string; name: string; logoUrl?: string | null };
  buyerId: string;
  buyer?: ChatUser;
  // which side I am on: "customer" (I messaged the shop) or "shop" (I own it)
  side?: "customer" | "shop";
  messages?: Message[];
  createdAt: string;
  updatedAt: string;
}

export interface ShopQuestionReply {
  id: string;
  questionId: string;
  authorId: string;
  author?: ChatUser;
  body: string;
  score: number;
  isAnonymous?: boolean;
  myVote?: "UP" | "DOWN" | null;
  createdAt: string;
}

export interface ShopQuestion {
  id: string;
  organizationId: string;
  askerId: string;
  asker?: ChatUser;
  body: string;
  isAnonymous?: boolean;
  replies: ShopQuestionReply[];
  createdAt: string;
}

export type GroupRole = "OWNER" | "MODERATOR" | "MEMBER";

export interface Group {
  id: string;
  name: string;
  description?: string | null;
  area?: string | null;
  ward?: string | null;
  creatorId: string;
  creator?: ChatUser;
  createdAt: string;
  _count?: { members: number; topics: number };
  topics?: GroupTopic[];
  isPrivate?: boolean;
  // set on "My groups" and on the group page (null = not a member)
  myRole?: "OWNER" | "MODERATOR" | "MEMBER" | null;
}

export interface GroupTopic {
  id: string;
  groupId: string;
  name: string;
  creatorId: string;
  creator?: ChatUser;
  createdAt: string;
  ownerPostsOnly?: boolean;
  _count?: { posts: number };
}

export interface GroupPost {
  id: string;
  topicId: string;
  authorId: string;
  author?: ChatUser;
  body: string;
  isAnonymous?: boolean;
  attachmentKind?: "IMAGE" | "PDF" | null;
  attachmentRef?: string | null;
  attachmentName?: string | null;
  createdAt: string;
}

export type ServiceRequestStatus =
  | "REQUESTED"
  | "QUOTED"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "DECLINED"
  | "CANCELLED";

export interface ServiceRequest {
  id: string;
  buyerId: string;
  buyer?: User;
  organizationId: string;
  organization?: Organization;
  categoryId?: string | null;
  category?: Category | null;
  description: string;
  photoUrl?: string | null;
  addressText?: string | null;
  preferredTime?: string | null;
  status: ServiceRequestStatus;
  quotedPrice?: string | null;
  quoteNote?: string | null;
  quotedAt?: string | null;
  paymentMethod?: PaymentMethod | null;
  paymentVerification?: PaymentVerificationStatus;
  paymentTrxId?: string | null;
  createdAt: string;
  completedAt?: string | null;
  shopReview?: ShopReview | null;
  escrowStatus?: EscrowStatus;
  buyerConfirmedAt?: string | null;
}

export type BookingSlotStatus = "OPEN" | "BOOKED" | "CANCELLED" | "COMPLETED";

export interface SlotBookingStudent {
  id: string;
  fullName: string;
  phone: string;
}

export interface SlotBooking {
  id: string;
  slotId: string;
  slot?: BookingSlot;
  studentId: string;
  student?: SlotBookingStudent;
  note?: string | null;
  paymentMethod?: PaymentMethod | null;
  paymentVerification?: PaymentVerificationStatus;
  paymentTrxId?: string | null;
  escrowStatus?: EscrowStatus;
  buyerConfirmedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  shopReview?: ShopReview | null;
}

export interface BookingSlot {
  id: string;
  organizationId: string;
  organization?: Organization;
  categoryId?: string | null;
  category?: Category | null;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  price: string;
  isOnline: boolean;
  meetingLink?: string | null;
  location?: string | null;
  status: BookingSlotStatus;
  createdAt: string;
  booking?: SlotBooking | null;
}

export type WalletTopupStatus = "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
export type WalletTransactionType = "TOPUP" | "SPEND" | "REFUND";

export interface WalletTransaction {
  id: string;
  walletId: string;
  type: WalletTransactionType;
  amount: string;
  orderId?: string | null;
  serviceRequestId?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface WalletTopup {
  id: string;
  walletId: string;
  wallet?: { user?: { fullName: string; phone: string } };
  amount: string;
  method: PaymentMethod;
  trxId?: string | null;
  status: WalletTopupStatus;
  createdAt: string;
}
