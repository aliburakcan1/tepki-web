# **App Name**: Tepki

## Core Features:

- Firebase Authentication: User authentication via Firebase, including email/password and Google login with nickname support.
- Video Search: Search and display videos with support for pagination and query parameters.
- Search results include a `has_more` pagination flag and backend metadata; totals may be approximate, and keyword fallback is disclosed when semantic search is unavailable.
- Favorite Videos: Allow logged-in users to add and manage favorite videos on their profile page, implementing optimistic UI updates.
- Content Pages: Display popular, random, and recently added videos.
- Video Card Integration: Embed video from the the Twitter API using publish.twitter.com, with supporting metadata fetched from the mock API.
- Infinite Scroll Tag Cloud: Display video tags and counts via an infinitely scrolling, widget-like tag cloud.  Use larger text size for tags with greater counts, based on the mocked API data.
- Cookie-based Activity Tracking: Track user behavior with cookies.

## Style Guidelines:

- Primary color: Vivid crimson (#D1002B), inspired by X's brand identity and visual energy. Avoids literal associations with video, while creating a strong memorable brand.
- Background color: Very light desaturated red (#F2D4D9) for a bright but gentle backdrop.
- Accent color: Muted violet (#8F6AC4) to complement the primary hue while distinguishing interactive elements. User's existing selection of teal is specifically excluded due to overuse in many applications.
- Font pairing: 'Space Grotesk' (sans-serif) for headlines and short content, and 'Inter' (sans-serif) for body text. The two combine to give the app a computerized and objective aesthetic, which suits an app focused on curating technical information.
- Simple icons for actions (download, share, add to favorites), following the existing style.
- Grid layout for displaying videos, creating a clean, organized, engaging interface.
- Use subtle animations for page transitions and button hovers, providing user feedback and enhancing the sense of reactivity.