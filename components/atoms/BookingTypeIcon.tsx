import { ShoppingBag, Hotel, Ticket } from 'lucide-react';

/** Booking type as a line icon (MSJ-390), in place of the 🛍️ 🏨 🐪 emojis. */
export default function BookingTypeIcon({ type, className = 'w-5 h-5' }: { type: string; className?: string }) {
  const Icon = type === 'bazaar' ? ShoppingBag : type === 'hotel' ? Hotel : Ticket;
  return <Icon className={`${className} text-gold-deep`} aria-hidden="true" strokeWidth={1.75} />;
}
