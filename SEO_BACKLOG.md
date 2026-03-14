# SEO Optimization Backlog for MoroccoSoJourn

This document outlines the changes required to improve the search engine ranking of the MoroccoSoJourn platform.

## 1. Technical SEO (High Priority)
- [ ] **Implement Client-Side Routing:** Migrate from state-based tab switching to `react-router-dom`.
    - Routes: `/`, `/destinations`, `/destinations/:cityId`, `/planner`, `/bazaar`, `/roadmap`.
- [ ] **Dynamic Metadata Management:** Integrate `react-helmet-async` to update page titles and meta descriptions per route.
- [ ] **Sitemap Generation:** Create a `sitemap.xml` to help crawlers discover all destinations.
- [ ] **Robots.txt:** Add `robots.txt` to guide crawlers.
- [ ] **Canonical Tags:** Ensure each page has a canonical URL to avoid duplicate content issues.
- [ ] **Structured Data (JSON-LD):** Implement Schema.org tags for:
    - `TravelAgency` (on Home)
    - `Place` and `TouristAttraction` (on Destination pages)
    - `BreadcrumbList`

## 2. Content & On-Page SEO (High Priority)
- [ ] **Semantic HTML Audit:**
    - Ensure one `<h1>` per page.
    - Proper heading hierarchy (`<h2>`, `<h3>`).
- [ ] **Keyword Optimization:**
    - Update copy to include high-volume keywords: "Morocco AI Travel Guide", "Marrakech Itinerary Planner", "Best Riads in Fez".
- [ ] **Image Optimization:**
    - Ensure all `<img>` and `SmartImage` components have descriptive `alt` text.
    - Implement lazy loading for off-screen images.
- [ ] **Destination Detail Pages:** Expand the current modal-based destination view into dedicated pages with more descriptive text (300+ words per city).

## 3. Performance & Experience
- [ ] **Core Web Vitals:** Optimize LCP (Largest Contentful Paint) by preloading hero images.
- [ ] **Mobile Optimization:** Audit touch targets and responsive layouts (already quite good, but needs verification).

## 4. Social & Off-Page
- [ ] **Open Graph Tags:** Add OG tags for Facebook/LinkedIn sharing.
- [ ] **Twitter Cards:** Add metadata for Twitter sharing.
- [ ] **Favicon & Manifest:** Ensure high-quality icons and a `manifest.json`.
