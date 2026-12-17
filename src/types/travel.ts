export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  countryCode: string;
  currencyCode: string;
  passportNumber: string;
  role: 'client' | 'manager' | string;
  registrationCompleted: boolean;
}

export interface Country {
  id: number;
  code: string;
  name: string;
  region: string;
  currencyCode: string;
  currencySymbol: string;
  visaInfo: string;
  climate: string;
  description: string;
}

export interface Hotel {
  id: number;
  countryId: number;
  name: string;
  city: string;
  stars: number;
  economyRoomName: string;
  luxuryRoomName: string;
  economyPriceUsd: number;
  luxuryPriceUsd: number;
  amenities: string;
  rating: string;
  description: string;
}

export interface Tour {
  id: number;
  countryId: number;
  hotelId: number | null;
  title: string;
  departureCity: string;
  destinationCity: string;
  durationDays: number;
  transportType: 'flight' | 'train' | 'combined' | string;
  economyPriceUsd: number;
  luxuryPriceUsd: number;
  economySeats: number;
  luxurySeats: number;
  economyPerks: string;
  luxuryPerks: string;
  departureDate: string;
  returnDate: string;
  imageUrl: string;
  description: string;
  isActive: boolean;
}

export interface Train {
  id: number;
  countryId: number;
  trainNumber: string;
  trainName: string;
  departureStation: string;
  arrivalStation: string;
  departureTime: string;
  arrivalTime: string;
  durationText: string;
  departureDate: string;
  economyPriceUsd: number;
  luxuryPriceUsd: number;
  economySeats: number;
  luxurySeats: number;
  economyPerks: string;
  luxuryPerks: string;
  imageUrl: string;
  isActive: boolean;
}

export interface PaymentInfo {
  id: number;
  bookingId: number;
  gatewayTxId: string;
  method: string;
  cardLast4: string;
  cardBrand: string;
  amountLocal: number;
  currencyCode: string;
  status: string;
  createdAt: string;
}

export interface BookingItem {
  id: number;
  bookingCode: string;
  userId: number;
  bookingType: 'tour' | 'train' | string;
  tourId: number | null;
  trainId: number | null;
  hotelId: number | null;
  cabinClass: 'economy' | 'luxury' | string;
  passengersCount: number;
  passengerNames: string;
  travelDate: string;
  currencyCode: string;
  totalAmountUsd: number;
  totalAmountLocal: number;
  status: string;
  paymentStatus: string;
  specialRequests: string;
  createdAt: string;
  tour?: Tour | null;
  train?: Train | null;
  hotel?: Hotel | null;
  payment?: PaymentInfo | null;
  client?: {
    id: number;
    uid: string;
    fullName: string;
    email: string;
    phone: string;
    countryCode: string;
  } | null;
}

export interface ReviewItem {
  id: number;
  tourId: number | null;
  trainId: number | null;
  rating: number;
  title: string;
  comment: string;
  tripClass: string;
  createdAt: string;
  authorName: string;
  authorCountry: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  bookingId: number | null;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatMessageItem {
  id: number;
  clientUid: string;
  senderUid: string;
  senderName: string;
  senderRole: 'client' | 'manager' | string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatThreadSummary {
  clientUid: string;
  clientName: string;
  clientEmail: string;
  countryCode: string;
  isOnline: boolean;
  lastMessage: ChatMessageItem;
  messagesCount: number;
}
