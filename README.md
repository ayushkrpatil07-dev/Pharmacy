# PharmaConnect

A React, Express, and MongoDB application for a pharmacy's medicine catalogue. Access requires an account; the application supports one administrator and multiple customer accounts. The interface uses light-blue/off-white surfaces with black text.

> **Safety and compliance notice:** This project does not establish pharmacy, pharmacist, prescription, data-protection, tax, or other regulatory compliance. It does not process customer orders or online payments, and a prescription review status does not authorize dispensing. Verify all real pharmacy, medicine, licence, price, stock, and expiry information before entering it. Complete security, privacy, and regulatory reviews before any real-world use.

## Simplified user flow

1. **Admin:** set the shop name once if needed, then add or edit medicines using name, company, price, quantity, expiry date, and an optional image. Stock quantity and expiry are entered on the same form.
2. **Customer:** search the sign-in-gated catalogue, review company/price/stock/expiry, choose quantities, contact a pharmacy, and generate a total-price PDF.
3. **Navigation:** the admin sees only Medicines; customers see Medicine catalogue and Contact a pharmacy. Batch receipt/tracking and the other advanced operations are intentionally omitted from the simple interface.

The backend retains other protected operational routes, but they are not part of this simplified UI. Pharmacy, medicine, licence, stock, and expiry details must be accurate and independently verified.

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

By default, the seed command and API use `mongodb://127.0.0.1:27017/pharmacy_marketplace`. The seed command does not create catalog entries; it archives the known fictional pharmacy, medicine, and supplier records from earlier versions while preserving their history. The app is at `http://localhost:5173`; the API is at `http://localhost:4000`. `npm run dev` is an alias for `npm start`.

To run only the frontend from `client/`, use `npm start` there and run the API separately from the repository root with `npm run dev --workspace server`.

The local API uses a development-only JWT signing secret if `JWT_SECRET` is absent. This is intentionally unsuitable for deployment. Copy `server/.env.example` to `server/.env` and set a random secret of at least 32 characters and any hosted `MONGODB_URI`/`CLIENT_ORIGIN` overrides.

## Create the first administrator

Customer registration cannot choose a privileged role. The single administrator can be created with the local bootstrap command below, or once from the login-screen setup flow while using the local development server. A unique database index and server checks prevent a second admin account.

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

Use a unique strong password of at least 12 characters. `admin@example.test` is only an example login email; choose the address you intend to use. Enter the password only in your local shell. After signing in, the administrator can complete the one-field shop setup if needed. Customers can register their own accounts. Never put real credentials in source control or chat.

For local development, select **Admin Login**, then **Create administrator account**. Enter the first admin's name, email, and password. The form works only from a local development server, disappears after one admin exists, and the API rejects later attempts. Do not expose the development server to the internet. In production, create the first admin with the server-side bootstrap command above; public first-admin sign-up is disabled.

In the admin workspace, add medicines with a name, company, price, quantity, expiry date, and optional image. Quantity and expiry are stored directly with the medicine; there is no batch-entry screen. Medicine details remain optional; records missing a name or price are hidden drafts until both are supplied. Images (JPEG, PNG, or WebP, up to 3 MB) are stored in the ignored local `server/product-images/` directory and served only to signed-in users. Set `PRODUCT_IMAGE_DIR` and `PRIVATE_UPLOAD_DIR` to persistent storage locations before production use.

## Key API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/auth/staff`, `GET /api/auth/users`, `PATCH /api/auth/users/:id` — admin-only account management
- `GET /api/pharmacies`, `GET /api/medicines`, `GET /api/medicines/:id/image`, `POST /api/enquiries`
- `GET /api/operations/pharmacies`, `POST /api/operations/pharmacies` — admin pharmacy directory and profile creation
- `POST /api/medicine-searches` — records per-medicine search counts for customer searches
- Catalogue, pharmacy-directory, and enquiry access requires a signed-in customer or staff session as appropriate. Public auth endpoints include login, customer registration, local-development-only first-admin setup, logout, session status, and health checks.
- Customers can choose item quantities and use the browser print dialog's “Save as PDF” option to create a summary with quantities, unit prices, and a calculated total. This is a catalogue estimate, not an order or invoice.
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
4. Deploy and note the production Vercel origin. If it differs from the value configured in Render's `CLIENT_ORIGIN`, update that variable and redeploy the Render service.
5. Open the Vercel site, register a customer account, and verify login, catalogue loading, medicine images, and sign-out. Confirm the Render `/api/health` response still reports a connected database.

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
