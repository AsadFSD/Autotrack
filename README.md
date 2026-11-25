# AutoTrack

AutoTrack is a web application for vehicle owners, repair workshops, and administrators to manage vehicle service history, ownership transfers, maintenance bookings, and roadside emergency requests.

## Project Structure

```
AutoTrack/
├── client/
├── server/
└── README.md
```

- `client`: React frontend (Vite, Redux Toolkit, React Router, Tailwind CSS, Leaflet, Socket.IO Client)
- `server`: Node.js and Express backend with PostgreSQL and Socket.IO

## Main Features

- **Vehicle Garage**: Register vehicles with VIN, license plate, make, model, year, and mileage.
- **Service Records**: Log completed services and repairs. Selecting a vehicle loads its current mileage automatically, and the service type and parts replaced or repaired are required before saving.
- **Ownership Transfer**: Transfer a vehicle to another user by `@username` or email while keeping its service history.
- **Maintenance Booking**: Book workshop appointments, send or respond to counter-offers, and receive overdue service reminders.
- **Emergency Roadside Help**: Request roadside help for flat tires, dead batteries, fuel delivery, overheating, or towing with live status updates.
- **Admin Panel**: Manage users, workshops, bookings, staff flags, and activity logs.

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- npm (v9 or higher)

## Setup Instructions

### 1. Database Setup

Start PostgreSQL and create a new database:

```sql
CREATE DATABASE "autotrack_1.3";
```

### 2. Backend Setup

1. Go to the `server` folder:
   ```bash
   cd server
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Update `server/.env` with your local PostgreSQL details:
   ```env
   PORT=5000
   NODE_ENV=development
   DB_HOST=127.0.0.1
   DB_PORT=5432
   DB_USER=postgres
   DB_PASSWORD=your_postgres_password
   DB_NAME=autotrack_1.3
   DATABASE_URL=postgresql://postgres:your_postgres_password@127.0.0.1:5432/autotrack_1.3
   JWT_SECRET=autotrack_jwt_secret_key_super_secure_2026
   JWT_REFRESH_SECRET=autotrack_jwt_refresh_secret_key_super_secure_2026
   CLIENT_URL=http://localhost:5173
   ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   ```

4. Run the database migrations:
   ```
   npm run migrate
   ```

5. Seed the demo data:
   ```
   npm run seed
   ```

6. Start the backend server:
   ```
   npm run dev
   ```
   The backend runs on `http://localhost:5000`.

### 3. Frontend Setup

1. Open a new terminal and go to the `client` folder:
   ```
   cd client
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Make sure `client/.env` has:
   ```env
   VITE_API_URL=/api
   VITE_SOCKET_URL=
   ```

4. Start the frontend:
   ```
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

## Demo Accounts

- **Admin**
  - Username: `@admin`
  - Email: `admin@autotrack.local`
  - Password: `Admin@12345`

- **Vehicle Owner**
  - Username: `@owner1`
  - Email: `owner1@autotrack.local`
  - Password: `Owner@12345`

- **Service Center**
  - Username: `@service1`
  - Email: `service1@autotrack.local`
  - Password: `Service@12345`