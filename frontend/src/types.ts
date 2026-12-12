/** Backend se aane wala event. */
export interface EventItem {
  id: number
  code: string
  name: string
  venue: string
  category: string
  dateTime: string
  price: number
  seatsAvailable: number
}

/** Backend se aane wali booking. Event wali fields sirf "My Bookings" me aati hain. */
export interface Booking {
  id: number
  eventId: number
  tickets: number
  totalPrice: number
  status: 'confirmed' | 'cancelled'
  bookedAt: string
  eventCode?: string
  eventName?: string
  eventVenue?: string
  eventDateTime?: string
}