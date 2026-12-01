export const LEAD_FEE_ORE = 5000; // 50 kr i öre
export const LEAD_FEE_KR = LEAD_FEE_ORE / 100;

// The rest of the live model. The database is the source of truth for these;
// they are here so the admin pages can show them.
/** New workshops start with this many free won jobs (workshops.free_leads_remaining default). */
export const FREE_WINS_FOR_NEW_WORKSHOP = 2;
/** At most this many workshops can quote on one request (enforce_bike_response_sent_limit). */
export const MAX_QUOTES_PER_REQUEST = 3;
/** Workshops can quote for this many days (close-stale-bike-requests). */
export const QUOTE_WINDOW_DAYS = 5;
/** The customer has this many days to choose after quoting closes (bike-choice-reminders). */
export const CHOICE_WINDOW_DAYS = 5;

