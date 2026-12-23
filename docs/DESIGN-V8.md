# BookingPro V8 — Home redesign

Homepage: only the hero with a functioning quick booking widget and a compact contacts section.
The original V7 reference colors, shapes and headline have been retained while deleting marketing sections.
All public branding says **BookingPro**. No invented address, phone, logos or client photos.

## Security and truthfulness

The public "demo" ribbon is removed as requested, but the **test-data/privacy notice inside the hosted portfolio booking flow** is retained to prevent collection of real personal data. Production deployment still requires genuine contact details, configured backend, and a tailored privacy policy.

## Scope

- `app/(public)/page.tsx`: hero+contacts only.
- `components/public/Header.tsx`: remove public ribbon; simplify navigation.
- `app/(public)/layout.tsx`: fixed product branding and minimal footer.
- `lib/data.ts`: initial local fallback brand BookingPro, no pretend address; existing persisted local database must be edited separately in CRM if it has NORTH STUDIO saved.
- `app/organic.css`: screenshot-inspired spacing, sage blob, cream paper, rounded booking card.
- Booking API, auth and privacy safeguards unchanged.
