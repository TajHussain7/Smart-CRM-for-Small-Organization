# Workspace subscriptions

Deploy the backend before the web and mobile clients. Both clients use the authenticated subscription API.

## Assign a Super Admin

1. Sign in with the intended verified, non-demo account. Use the account's own GET /api/v1/auth/me response and copy data.userId. Do not use the workspace ID.
2. In the backend environment, set SUPER_ADMIN_IDS to the approved admin ID or a comma-separated list of approved IDs. Restart the backend. Keep this server-side. Leave it empty to deny platform management to all accounts.
3. Check GET /api/v1/subscriptions/me for superAdmin=true. A Super Admin can manage all non-demo schools. Demo accounts and accounts in workspaces whose name contains "demo" are excluded as an extra safeguard. The demo sign-in itself only opens a workspace with isDemo set to true, never one matched by name.

## Manage access

On web use Subscription in the sidebar. On mobile open Subscription from the workspace menu. A Super Admin sees the users who created workspaces, sets the Basic monthly price and manages each plan. A Super Admin has no access to the students, staff, fees or other records of any workspace except their own, where they work like any other admin.

New workspaces get a 14-day free trial with every module after email verification. Existing workspaces keep their module flags under LEGACY until a plan is assigned. BASIC is the only paid plan and includes School, Gym and Barber. Stored STANDARD and PREMIUM records from earlier versions are treated as BASIC and keep their expiry date. This is manual activation without automatic billing or payment collection.

Activation replaces the current term immediately. Renewal adds 1 or 12 calendar months to the later of now and the current expiry. Month-end dates use the last valid day of the new month. Suspension does not stop the clock. Resume restores access only before expiry. Expiry is enforced at request time. Account sign-in, profile and plan details remain accessible. A suspended or expired Super Admin retains platform administration access.

## API

All paths below use /api/v1 and Bearer authentication. GET /subscriptions/me is available to the signed-in workspace. Remaining routes require a Super Admin.

- GET /subscriptions lists each workspace name, creation date, owner name and email, plan, status, expiry and revision.
- PUT /subscriptions/price accepts monthlyPrice in whole PKR. Every signed-in workspace sees it in GET /subscriptions/me, where it is null until set. The 12-month term costs 12 times the monthly price. The price is for display; payment is collected outside the app.
- PATCH /subscriptions/{workspaceId} accepts action and the latest numeric revision. ACTIVATE requires plan (BASIC) and months. RENEW requires months. SUSPEND, RESUME and EXPIRE take neither. Refresh after a 409 conflict.

## Teacher attendance

Each workspace admin marks their own teachers under Teacher Attendance on web and mobile. The workspace comes from the access token, so no workspace ID is sent, and the workspace must have active School access.

- GET /school/teacher-attendance?date=YYYY-MM-DD returns teachers and daily records.
- POST /school/teacher-attendance accepts date and records, each with teacherId, status and optional notes up to 500 characters. It marks new entries and updates existing ones. A unique database index limits each teacher to one record per day. Ensure the index exists before accepting writes when automatic index creation is disabled.
- DELETE /school/teacher-attendance/{id} permanently removes that entry. The teacher profile remains intact.

Valid attendance values are PRESENT, ABSENT, LATE and LEAVE.
