# Mileage distances (MSJ-221)

Mileage claims are `distance (km) × the company's rate per km`. The amount is computed by `public.claim_mileage`
(migration 042); the browser only sends the distance and the two places.

## Where the distance comes from
1. **Typed by hand (default).** Nothing to set up. The employee enters the kilometres; finance sees them on the claim
   (`expenses.distance_km`) and approves as usual.
2. **A self-hosted OpenStreetMap router (optional).** Set `VITE_ROUTER_URL` to an OSRM-compatible server you run, e.g.
   `https://osrm.internal.example.ma`. The form then offers "Calculate the distance" (`services/perDiem.ts › routeKm`).

We never call Google Maps or another paid map API, and we do not use the public OSRM demo server: its usage policy
does not allow production traffic.

## Running OSRM
- OSRM (Open Source Routing Machine) is BSD-2-Clause licensed, so commercial use is allowed.
- Map data: OpenStreetMap extract for Morocco (Geofabrik `africa/morocco-latest.osm.pbf`), licensed ODbL: show
  "© OpenStreetMap contributors" where distances are displayed (the form does).
- Docker, car profile:
  ```sh
  docker run -t -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-extract -p /opt/car.lua /data/morocco-latest.osm.pbf
  docker run -t -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-partition /data/morocco-latest.osrm
  docker run -t -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-customize /data/morocco-latest.osrm
  docker run -t -p 5000:5000 -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-routed --algorithm mld /data/morocco-latest.osrm
  ```
- Put it behind HTTPS and add its origin to the CSP `connect-src` in `firebase.json` before setting `VITE_ROUTER_URL`.
- Cost: runs on the existing VPS (Morocco extract needs about 2 GB RAM to build). Owner decision, tracked in Jira (MSJ-95).

## Rates
No rate ships with the app. Finance enters the company's rate with its source (its own policy, or the official rate and
where it is published). The database refuses a rate without a source.
