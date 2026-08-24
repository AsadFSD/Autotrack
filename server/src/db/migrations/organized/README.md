# Organized Database Migrations

This directory contains organized and consolidated migration files for the AutoVault platform.
Each file is self-contained and can be run independently to set up specific features.

## Migration Files

### 001_counter_offer_system.sql
Creates the counter-offer system for maintenance scheduling:
- `branch_capacity` - Tracks daily slot capacity for service center branches
- `maintenance_suggestions` - Stores counter-offer suggestions for maintenance scheduling

**Features:**
- Capacity tracking with max_slots, booked_slots
- Priority scoring for suggestions
- Distance-based recommendations
- Status lifecycle (pending → accepted/rejected/expired)

### 002_scheduling_enhancements.sql
Adds scheduling-related columns to service_center_branches:
- `operating_hours` (JSONB) - Daily operating hours configuration
- `services_supported` (TEXT[]) - Array of supported service types
- `availability_status` - Current status (open/busy/closed)
- `rating` - Branch rating (0.00-5.00)

### 003_vehicle_transfer_system.sql
Creates the vehicle transfer system:
- `vehicle_transfers` - Tracks transfers between users
- Supports both registered (existing user) and unregistered (email-based) transfers
- Audit trail integration with `vehicle_ownership_history`

**Transfer Types:**
- `registered` - Transfer to existing platform user
- `unregistered` - Transfer via email invitation

### 004_service_center_management.sql
Complete service center management schema:
- `service_centers` - Main service center entities
- `service_center_branches` - Individual branch locations
- `service_center_members` - User memberships and roles

**Features:**
- Geolocation support (lat/lng)
- Multi-branch support
- Role-based access (owner, admin, manager, service, member)
- Operating hours and contact information

### 005_platform_hardening.sql
Platform-wide integrity and security improvements:
- `audit_logs` - Centralized audit trail
- VIN immutability trigger
- Standardized role constraints
- Essential performance indexes

**Security Features:**
- Prevents VIN modification after creation
- Tracks all important actions with actor, action, resource details
- IP address and user agent logging

### 006_email_notifications.sql
Email and notification system:
- `email_logs` - Email sending history and status tracking
- `email_preferences` - User email notification preferences
- `notifications.payload` - Enhanced notification data structure

**Features:**
- Email delivery tracking (pending/sent/failed)
- Granular user preferences (maintenance, transfers, marketing, updates)
- JSONB payload for rich notification data

### 007_service_records_enhancement.sql
Comprehensive service record tracking:
- Cost tracking (`service_cost`)
- Parts inventory (`parts_used` JSONB)
- Warranty information (`warranty_months`, `warranty_miles`)
- Customer approval workflow
- Photo attachments and invoices

## Usage

### Running All Migrations

To apply all organized migrations in order:

```bash
cd /workspace/server/src/db/migrations/organized
for f in *.sql; do
  echo "Applying $f..."
  psql -U your_user -d your_database -f "$f"
done
```

### Running Individual Migrations

```bash
psql -U your_user -d your_database -f 001_counter_offer_system.sql
```

## Migration Order

The migrations are numbered to be applied in order:
1. Counter-Offer System (foundational tables)
2. Scheduling Enhancements (extends branches)
3. Vehicle Transfer System (standalone feature)
4. Service Center Management (core infrastructure)
5. Platform Hardening (security & integrity)
6. Email Notifications (communication layer)
7. Service Records Enhancement (feature completeness)

## Notes

- All migrations use `IF NOT EXISTS` patterns for idempotency
- All migrations are wrapped in transactions (`BEGIN`/`COMMIT`)
- Indexes are created with `IF NOT EXISTS` to prevent errors on re-runs
- Constraints are dropped and re-added to handle upgrades

## Legacy Migrations

The original migration files remain in the parent directory for reference.
The organized migrations consolidate and deduplicate the legacy files.
