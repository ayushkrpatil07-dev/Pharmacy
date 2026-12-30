# Aushadhi Market

A starter multi-pharmacy marketplace built with React, Express, and MongoDB. Customers can browse a sample medicine catalog and pharmacies; the API exposes read-only catalog endpoints. The sample listings and prices are fictional and are for development only.

> **Compliance note:** No specific Maharashtra Government notification was provided. This project does not claim regulatory compliance and does not implement rule-specific medicine sales, prescription review, dispensing, or delivery workflows. Verify applicable requirements with official Maharashtra FDA/Government sources and qualified counsel before using this for real transactions.

## Project structure

```text
client/   React + Vite customer catalog
server/   Express API, Mongoose models, and sample-data seeder
```

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB (local or hosted)

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` if needed.

3. Start MongoDB, load the fictional sample catalog, then run the app:

   ```sh
   npm run seed
   npm run dev
   ```

   The Vite app is at `http://localhost:5173`; the API is at `http://localhost:4000`.

## API

- `GET /api/health` — service and database status
- `GET /api/pharmacies?city=Pune` — active pharmacies, optionally filtered by city
- `GET /api/medicines?q=paracetamol&category=Pain%20relief&pharmacyId=<id>` — active sample catalog

Catalog endpoints are read-only. Authentication, pharmacy administration, prescription handling, orders, payments, and delivery are not implemented yet; do not use this starter for real medicine sales or patient data.

## Checks

```sh
npm test
npm run build
```
