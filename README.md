# Pharmacy Management System — Backend API

**Vonome Software and Systems**  
Technology Stack: **NestJS | PostgreSQL | TypeORM | RESTful API**  
Version: 1.0 | 2025

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Quick Start](#quick-start)
3. [Project Structure](#project-structure)
4. [Environment Variables](#environment-variables)
5. [API Reference](#api-reference)
6. [Business Logic](#business-logic)
7. [Default Credentials](#default-credentials)
8. [Deployment](#deployment)

---

## Project Overview

Full-stack Point-of-Sale (POS) backend for pharmacies. Exposes a versioned RESTful JSON API consumed by an Angular SPA frontend. Built with NestJS, PostgreSQL, and TypeORM.

### Architecture

| Layer            | Technology           | Responsibility                                   |
| ---------------- | -------------------- | ------------------------------------------------ |
| API Gateway      | NestJS Controllers   | Route requests, validate input, return responses |
| Service Layer    | NestJS Services      | Business logic, calculations, orchestration      |
| Repository Layer | TypeORM Repositories | Database queries and entity mapping              |
| Database         | PostgreSQL           | Persistent data storage                          |

---

## Quick Start

### Prerequisites

- Node.js >= 18.x
- PostgreSQL >= 14
- npm or yarn

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/sajjadhossain67/pharmacy-backend.git
cd pharmacy-backend

# 2. Install dependencies
npm install

# 3. Copy and configure environment
cp .env.example .env
# Edit .env with your DB credentials and JWT secrets

# 4. Create PostgreSQL database
psql -U postgres -c "CREATE DATABASE pharmacy_db;"

# 5. Start development server (auto-syncs schema)
npm run start:dev

# 6. (Optional) Seed with sample data
npm run seed

# API available at: http://localhost:3000/api/v1
```

### Windows Quick Start (PowerShell)

```powershell
# 1. Install dependencies
npm install

# 2. Create .env from template
Copy-Item .env.example .env

# 3. Create database (if PostgreSQL tools are available)
psql -U postgres -c "CREATE DATABASE pharmacy_db;"

# 4. Run backend
npm run start:dev
```

Local URLs:

- Backend API: `http://localhost:3000/api/v1`
- Angular frontend (expected): `http://localhost:4200`

### NPM Scripts

| Script             | Command                                 | Description                 |
| ------------------ | --------------------------------------- | --------------------------- |
| Dev server         | `npm run start:dev`                     | Start with hot-reload       |
| Production build   | `npm run build`                         | Compile TypeScript to /dist |
| Production start   | `npm run start:prod`                    | Run compiled build          |
| Generate migration | `npm run migration:generate -- -n Name` | Auto-generate migration     |
| Run migrations     | `npm run migration:run`                 | Apply pending migrations    |
| Revert migration   | `npm run migration:revert`              | Rollback last migration     |
| Seed database      | `npm run seed`                          | Insert sample data          |
| Run tests          | `npm run test`                          | Execute unit tests (Jest)   |
| Run e2e tests      | `npm run test:e2e`                      | Execute end-to-end tests    |

---

## Project Structure

```
pharmacy-backend/
├── src/
│   ├── app.module.ts              # Root module
│   ├── main.ts                    # Bootstrap entry point
│   │
│   ├── config/
│   │   └── database.config.ts    # TypeORM config
│   │
│   ├── common/
│   │   ├── filters/               # Global exception filter
│   │   ├── guards/                # JWT auth guard
│   │   ├── interceptors/          # Response transform interceptor
│   │   └── dto/                   # Shared DTOs (pagination)
│   │
│   ├── auth/                      # JWT authentication module
│   │   ├── entities/user.entity.ts
│   │   ├── strategies/jwt.strategy.ts
│   │   ├── dto/auth.dto.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   └── auth.module.ts
│   │
│   ├── medicines/                 # Medicine catalog module
│   │   ├── entities/medicine.entity.ts
│   │   ├── dto/
│   │   ├── medicines.controller.ts
│   │   ├── medicines.service.ts
│   │   └── medicines.module.ts
│   │
│   ├── customers/                 # Customer management module
│   │   ├── entities/customer.entity.ts
│   │   ├── dto/
│   │   ├── customers.controller.ts
│   │   ├── customers.service.ts
│   │   └── customers.module.ts
│   │
│   ├── orders/                    # Order + cart module
│   │   ├── entities/
│   │   │   ├── order.entity.ts
│   │   │   └── order-item.entity.ts
│   │   ├── dto/
│   │   ├── orders.controller.ts
│   │   ├── orders.service.ts
│   │   └── orders.module.ts
│   │
│   ├── payments/                  # Payment processing module
│   │   ├── entities/payment.entity.ts
│   │   ├── dto/
│   │   ├── payments.controller.ts
│   │   ├── payments.service.ts
│   │   └── payments.module.ts
│   │
│   └── database/
│       └── seed.ts                # Sample data seeder
│
├── .env.example
├── .gitignore
├── nest-cli.json
├── package.json
├── tsconfig.json
└── README.md
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```env
NODE_ENV=development
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=pharmacy_user
DB_PASSWORD=your_secure_password
DB_NAME=pharmacy_db

JWT_SECRET=your_very_long_random_secret_key_here_minimum_64_characters
JWT_EXPIRES_IN=1h
JWT_REFRESH_SECRET=another_long_random_secret_for_refresh_tokens
JWT_REFRESH_EXPIRES_IN=7d
```

---

## API Reference

**Base URL:** `http://localhost:3000/api/v1`  
All endpoints except `/auth/login` require a Bearer JWT token.

### Response Envelope

**Success:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Request completed successfully",
  "data": {}
}
```

**Paginated:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": [],
  "meta": { "total": 250, "page": 1, "limit": 20, "totalPages": 13 }
}
```

**Error:**

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [
    { "field": "phone", "message": "phone must be a valid phone number" }
  ]
}
```

---

### Authentication

| Method | Endpoint        | Auth | Description               |
| ------ | --------------- | ---- | ------------------------- |
| POST   | `/auth/login`   | No   | Login, returns JWT tokens |
| POST   | `/auth/refresh` | Yes  | Refresh access token      |
| GET    | `/auth/profile` | Yes  | Get current user info     |

**Login Request:**

```json
{ "username": "admin", "password": "admin123" }
```

**Login Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Request completed successfully",
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "eyJ...",
    "expires_in": 3600,
    "token_type": "Bearer",
    "user": {
      "id": "uuid",
      "username": "admin",
      "full_name": "System Admin",
      "role": "admin"
    }
  }
}
```

### Frontend Integration Notes

- Base API URL: `http://localhost:3000/api/v1`
- Login endpoint: `POST /auth/login`
- Use `access_token` in header: `Authorization: Bearer <access_token>`
- Read token from: `loginResponse.data.data.access_token`
- Read role from: `loginResponse.data.data.user.role`

Example flow:

```ts
const loginResponse = await axios.post("/auth/login", credentials);
const accessToken = loginResponse.data.data.access_token;
const refreshToken = loginResponse.data.data.refresh_token;
const role = loginResponse.data.data.user.role;

if (role === "admin") {
  // Enable admin menu/actions in the UI
}
```

Admin-only medicine endpoints (require JWT + admin role):

- `POST /medicines`
- `PATCH /medicines/:id`
- `DELETE /medicines/:id`

All authenticated users can still access medicine read endpoints:

- `GET /medicines`
- `GET /medicines/:id`
- `GET /medicines/barcode/:code`

---

### Medicines

| Method | Endpoint                   | Description                    |
| ------ | -------------------------- | ------------------------------ |
| GET    | `/medicines`               | List with filters & pagination |
| GET    | `/medicines/:id`           | Get by ID                      |
| GET    | `/medicines/barcode/:code` | Get by barcode                 |
| POST   | `/medicines`               | Create new                     |
| PATCH  | `/medicines/:id`           | Update                         |
| DELETE | `/medicines/:id`           | Soft-delete                    |

**Query Parameters for GET /medicines:**

| Param        | Type    | Description                   | Example                  |
| ------------ | ------- | ----------------------------- | ------------------------ |
| search       | string  | Name, generic, or barcode     | `?search=para`           |
| brand        | string  | Filter by brand               | `?brand=Square`          |
| category     | string  | Filter by category            | `?category=Antibiotic`   |
| stock_status | string  | `all\|in_stock\|out_of_stock` | `?stock_status=in_stock` |
| has_discount | boolean | Has active discount           | `?has_discount=true`     |
| page         | number  | Page number (default: 1)      | `?page=2`                |
| limit        | number  | Items per page (max: 100)     | `?limit=50`              |

---

### Customers

| Method | Endpoint         | Description                   |
| ------ | ---------------- | ----------------------------- |
| GET    | `/customers`     | List with search & pagination |
| GET    | `/customers/:id` | Get by ID                     |
| POST   | `/customers`     | Create new                    |
| PATCH  | `/customers/:id` | Update                        |
| DELETE | `/customers/:id` | Soft-delete                   |

---

### Orders

| Method | Endpoint              | Description               |
| ------ | --------------------- | ------------------------- |
| GET    | `/orders`             | List with filters         |
| GET    | `/orders/:id`         | Get full order with items |
| POST   | `/orders`             | Create draft order        |
| PATCH  | `/orders/:id`         | Update draft order        |
| POST   | `/orders/:id/confirm` | Confirm & deduct stock    |
| POST   | `/orders/:id/return`  | Return & restore stock    |
| DELETE | `/orders/:id`         | Cancel draft order        |

**Create Order Request:**

```json
{
  "customer_id": "uuid-optional",
  "items": [
    {
      "medicine_id": "uuid",
      "unit": "Pcs",
      "price": 1.5,
      "quantity": 10,
      "discount_percent": 5
    }
  ],
  "adjustment": 0,
  "notes": "Optional note"
}
```

---

### Payments

| Method | Endpoint                   | Description           |
| ------ | -------------------------- | --------------------- |
| GET    | `/payments`                | List all payments     |
| GET    | `/payments/:id`            | Get by ID             |
| POST   | `/payments`                | Process payment       |
| GET    | `/payments/order/:orderId` | Payments for an order |

**Process Payment Request:**

```json
{
  "order_id": "uuid",
  "payment_method": "cash",
  "input_amount": 100.0
}
```

---

## Business Logic

### Order Total Calculation

```
subtotal      = Σ (price × quantity)
discount_total = Σ (price × quantity × discount_percent / 100)
vat_total      = Σ ((price × quantity − line_discount) × vat_percent / 100)
total          = subtotal − discount_total + vat_total + adjustment
```

### Payment Change / Due

```
paid_amount   = min(input_amount, order.total)
return_amount = max(0, input_amount − order.total)   // change returned
due_amount    = max(0, order.total − input_amount)   // remaining unpaid
status        = due_amount === 0 ? 'completed' : 'pending'
```

### Order Number Format

```
ORD-YYYYMMDD-XXXX
e.g. ORD-20250226-0001
```

### Stock Management

- **Confirm order** → stock decremented per item
- **Return order** → stock restored per item
- Insufficient stock throws `400 Bad Request`

---

## Default Credentials

| Username | Password   | Role  |
| -------- | ---------- | ----- |
| `admin`  | `admin123` | admin |
| `staff`  | `staff123` | staff |

> ⚠️ Change these immediately in any production deployment.

---

## Deployment

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Use strong, randomly generated `JWT_SECRET` (minimum 64 characters)
- [ ] Enable HTTPS via Nginx or Caddy reverse proxy
- [ ] Set `FRONTEND_URL` to your Angular domain for CORS
- [ ] Configure PostgreSQL with dedicated non-superuser account
- [ ] Set `synchronize: false` in TypeORM — use migrations only
- [ ] Set up PM2 or systemd for process management
- [ ] Configure log rotation
- [ ] Schedule daily `pg_dump` backups

### Recommended Hosting

| Service      | Type               | Notes                                |
| ------------ | ------------------ | ------------------------------------ |
| Railway.app  | PaaS               | Easy NestJS + PostgreSQL, free tier  |
| Render.com   | PaaS               | Auto-deploy from GitHub              |
| Supabase     | Managed PostgreSQL | Free managed Postgres with dashboard |
| DigitalOcean | VPS                | Full control, from $6/month          |

---

_Vonome Software and Systems | Block B, 2218, Rd no. 3, 13 Shagufta Housing, Dhaka 1216 | 09606-007000_
