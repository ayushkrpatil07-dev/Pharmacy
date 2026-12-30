# PharmaConnect

A public React storefront for one pharmacy, with an Express and MongoDB backend and a private admin workspace. Customers can browse medicines without an account; only the pharmacy administrator signs in.

> **Safety and compliance notice:** This project does not establish pharmacy, pharmacist, prescription, data-protection, tax, or other regulatory compliance. It does not process customer orders or online payments, and a prescription review status does not authorize dispensing. Verify all real pharmacy, medicine, licence, price, stock, and expiry information before entering it. Complete security, privacy, and regulatory reviews before any real-world use.

## Simplified user flow

1. **Public storefront:** visitors can search medicines and medical-store products and see the pharmacy's name, licence number, address, selected map pin, prices, stock, and last-updated date. No customer account is required.
2. **Product estimate:** visitors can select medicines or store products and quantities, then use the browser print dialog's “Save as PDF” option. This is only an estimate; the site does not accept orders or payments.
3. **Contact and prescription photo:** visitors can send a general enquiry or, with explicit consent, submit a JPEG/PNG prescription image and contact details. Prescription uploads are private and visible to the administrator only.
4. **Admin:** the single administrator signs in, maintains the one pharmacy profile, selects the shop pin on Google Maps, manages medicines and non-medicine store products, and reviews enquiries and prescription uploads.

The simplified admin sidebar exposes only the essential pharmacy workflow. Other operational routes remain protected and are not part of the public interface. Pharmacy, medicine, licence, stock, and expiry details must be accurate and independently verified.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB (local standalone)

## Run locally

From the repository root:

```sh
npm install
# Start MongoDB first
npm run seed
npm start
```

By default, the seed command and API use `mongodb://127.0.0.1:27017/pharmacy_marketplace`. The seed command does not create catalog entries; it archives the known fictional pharmacy, medicine, and supplier records from earlier versions while preserving their history. On macOS, `npm start` opens the frontend in Google Chrome. Use the `Local` URL printed by Vite if port 5173 is already occupied. Stop any earlier dev-server instance with Ctrl+C before starting another to avoid an `EADDRINUSE` error on port 4000. The API is at `http://localhost:4000`; `npm run dev` is an alias for `npm start`.

After creating the admin and pharmacy profile, `npm run seed:demo` adds 10 example medicines and 10 medical-store products to the local catalogue. It is idempotent and only connects to local MongoDB; it refuses remote database URIs. The demo prices, brands, quantities, and dates are illustrative and must be replaced or checked before real use.

To run only the frontend from `client/`, use `npm start` there and run the API separately from the repository root with `npm run dev --workspace server`.

The local API uses a development-only JWT signing secret if `JWT_SECRET` is absent. This is intentionally unsuitable for deployment. Copy `server/.env.example` to `server/.env` and set a random secret of at least 32 characters and any hosted `MONGODB_URI`/`CLIENT_ORIGIN` overrides.

## Create the first administrator

The single administrator can be created with the local bootstrap command below, or once from the setup flow while using the local development server. A unique database index and server checks prevent a second admin account. Public customer registration is not available.

```sh
export ADMIN_NAME="Pharmacy Administrator"
export ADMIN_EMAIL="admin@example.test"
printf "Admin password (12+ characters): "
read -s ADMIN_PASSWORD
printf '\n'
export ADMIN_PASSWORD
npm run bootstrap:admin
unset ADMIN_PASSWORD ADMIN_NAME ADMIN_EMAIL
```

Use a unique strong password of at least 12 characters. `admin@example.test` is only an example login email; choose the address you intend to use. Enter the password only in your local shell. After signing in, complete the pharmacy profile before adding medicines. Never put real credentials in source control or chat.

For local development, select **Admin**, then **Create the first admin**. Enter the first admin's name, email, and password. The form works only from a local development server, disappears after one admin exists, and the API rejects later attempts. Do not expose the development server to the internet. In production, create the first admin with the server-side bootstrap command above; public first-admin sign-up is disabled.

In the admin workspace, save the pharmacy's name, licence number, full address, and contact details, then select the exact shop pin in the map. Add medicines with a category, name, company, price, quantity, expiry date, and optional image. Non-medicine store products use product categories and do not require expiry dates. Products missing a name or price stay hidden as drafts. The public catalogue shows the product's last-updated date. Public product images (JPEG, PNG, or WebP, up to 3 MB) are stored in the ignored local `server/product-images/` directory. Prescription photos (JPEG/PNG, up to 5 MB) are stored separately under `server/private-uploads/` and are only served to the authenticated admin. Set `PRODUCT_IMAGE_DIR` and `PRIVATE_UPLOAD_DIR` to persistent storage locations before production use.

The interactive map uses Google Maps JavaScript API. Enable that API and billing in Google Cloud, create a browser key restricted to the site's allowed HTTP referrers and the Maps JavaScript API, then set `VITE_GOOGLE_MAPS_API_KEY` in the ignored `client/.env.local` file for local development. The key is included in frontend code, so restrict it by referrer and API; do not treat it as a server secret or put it in source control. The public “View location” button uses the saved latitude and longitude to open Google Maps at the selected pin.

## Key API routes

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/auth/staff`, `GET /api/auth/users`, `PATCH /api/auth/users/:id` — admin-only account management
- `GET /api/pharmacies`, `GET /api/medicines`, `GET /api/medicines/:id/image`, `POST /api/enquiries`, `POST /api/prescriptions`
- `GET /api/operations/pharmacies`, `POST /api/operations/pharmacies` — admin pharmacy profile and pin coordinates
- `POST /api/medicine-searches` — records per-medicine search counts for customer searches
- Catalogue, pharmacy-directory, medicine-image, and enquiry endpoints are public. Prescription-photo submissions require a name, phone number, consent, and JPEG/PNG image; uploaded health information is private and accessible only in the authenticated admin workspace. Public auth endpoints include admin login, local-development-only first-admin setup, logout, session status, and health checks. Customer registration and sign-in are not supported.
- Visitors can choose product quantities and use the browser print dialog's “Save as PDF” option to create a summary with quantities, unit prices, and a calculated total. This is a catalogue estimate, not an order or invoice.
- `/api/operations/dashboard`, `/inventory`, `/batches`, `/suppliers`, `/purchases`
- `/api/operations/enquiries`, `/prescriptions`, `/sales`, `/returns`, `/reports`, `/audit`
- `GET /api/health`

All operational routes require a session and check roles. The simplified sidebar exposes only the medicine catalogue and customer contact pages; other protected operational routes listed above remain backend-only. Medicine deletion archives the catalogue record to preserve history. Prescription and licence files are limited to PDF/JPEG/PNG and 5 MB, stored outside the public web root, and require an authorized session to download.

## Local document and data handling

Private uploads are stored under `server/private-uploads/` with restrictive local file permissions and are ignored by Git. Local uploads are not encrypted at rest, scanned for malware, managed by retention/deletion policies, or stored in private cloud storage. Do not upload real patient or identity documents.

## Backup and deployment checklist

- Back up MongoDB regularly and test restore procedures. Example:

  ```sh
  mongodump --uri="mongodb://127.0.0.1:27017/pharmacy_marketplace" --archive=pharmacy.archive.gz --gzip
  mongorestore --uri="mongodb://127.0.0.1:27017/pharmacy_marketplace" --archive=pharmacy.archive.gz --gzip
  ```

- Replace the example MongoDB URI for hosted environments and protect backup archives as sensitive data.
- Back up private uploads separately using encrypted, access-controlled storage; test retention and restore.
- Set a unique `JWT_SECRET` (32+ random characters), production `MONGODB_URI`, `CLIENT_ORIGIN`, and `NODE_ENV=production`.
- Use TLS, private object storage with encryption, malware scanning, retention/deletion controls, monitoring, and least-privilege database credentials.
- Use a MongoDB replica set and database transactions for inventory, dispensing, sales, and returns; the local standalone database does not provide production-grade transactional guarantees.
- Verify Maharashtra and applicable Indian requirements with official sources and qualified counsel; independently validate licences, pharmacist registration, prescription handling, dispensing, invoices, privacy, and audit retention.
- Complete an independent security, privacy, operational, and regulatory review before real use.

## Deploy the frontend on Vercel and API on Render

The frontend calls `/api` on the same origin. The root `vercel.json` proxies those requests to Render, which preserves the app's HTTP-only session-cookie flow. Before deploying to Vercel, replace its rewrite destination with `https://<your-service>.onrender.com/api/:path*`.

### 1. Prepare MongoDB Atlas

1. Create an Atlas project and cluster, then create a database user with a strong, unique password.
2. In **Network Access**, allow the Render service's outbound IP ranges for its selected region. Avoid opening database access to all IPs when practical.
3. Copy the application connection string and set its database name to `pharmacy_marketplace`. Keep it private; do not commit it.

### 2. Deploy the API to Render

1. Push the latest project files to the GitHub branch you plan to deploy.
2. In Render, create a **Web Service** connected to that repository and branch.
3. Set **Root Directory** to `.`, **Build Command** to `npm install`, **Start Command** to `npm run start --workspace server`, and **Health Check Path** to `/api/health`.
4. Add these environment variables in the Render dashboard:

   | Key | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | Atlas connection string |
   | `JWT_SECRET` | New random secret, at least 32 characters |
   | `CLIENT_ORIGIN` | The exact production Vercel origin, for example `https://your-project.vercel.app` |
   | `PRODUCT_IMAGE_DIR` | `/var/data/product-images` |
   | `PRIVATE_UPLOAD_DIR` | `/var/data/private-uploads` |

   Render supplies `PORT`; do not hardcode it. The server binds to `0.0.0.0`.
5. Attach a persistent disk mounted at `/var/data` before relying on uploaded medicine images or private files. Render persistent disks require a paid service plan; without persistent storage, local uploads can disappear on deploy/restart. Use private object storage instead if you do not want a Render disk.
6. Deploy and check `https://<your-service>.onrender.com/api/health`. It should return `"status":"ok"` and `"database":"connected"`.

### 3. Point Vercel at Render and deploy the frontend

1. In `vercel.json`, replace the entire rewrite destination with `https://<your-service>.onrender.com/api/:path*`, using your Render service's actual hostname.
2. Push that change to GitHub.
3. Import the same GitHub repository into Vercel. Use the repository root (`.`) as **Root Directory**. The checked-in `vercel.json` sets the install command, build command, output directory, and `/api` rewrite.
4. Add `VITE_GOOGLE_MAPS_API_KEY` in Vercel's project environment variables, restricted to the deployed site domains; redeploy after setting it.
5. Deploy and note the production Vercel origin. If it differs from the value configured in Render's `CLIENT_ORIGIN`, update that variable and redeploy the Render service.
6. Open the Vercel site and verify the public catalogue, product update dates, pharmacy details, and Google Maps pin link. Sign in to the admin workspace and verify pin selection, profile editing, and private prescription previews. Confirm the Render `/api/health` response still reports a connected database.

### 4. Create the first production admin

If you are starting with a new Atlas database, temporarily put its `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` (12-128 characters) in the ignored local `server/.env` file. Temporarily allow your current IP in Atlas Network Access, then run this from the repository root:

```sh
npm run bootstrap:admin --workspace server
```

Remove `ADMIN_PASSWORD` and the production URI from the local file when finished, and remove the temporary Atlas IP rule. The bootstrap command refuses to create a second administrator. If you migrate the existing local database with its admin account, do not bootstrap another one.

### 5. Existing local data

Atlas starts as a separate database; local accounts, shop details, medicines, and uploaded images do not appear there automatically. If you need that data, back up and migrate the MongoDB database before switching the production app to it. Migrate image/private-upload files separately to the persistent disk or private object storage, and verify the restored data before opening the site. Do not run `npm run seed` against production.

## Checks

```sh
npm test
npm run build
npm audit
```
