# Workspace subscriptions

Deploy the backend before the web and mobile clients. Both clients use the authenticated subscription API.

## Assign a Super Admin

1. Sign in with the intended verified, non-demo account. Use the account's own GET /api/v1/auth/me response and copy data.userId. Do not use the workspace ID.
2. In the backend environment, set SUPER_ADMIN_IDS to the approved admin ID or a comma-separated list of approved IDs. Restart the backend. Keep this server-side. Leave it empty to deny platform management to all accounts.
3. Check GET /api/v1/subscriptions/me for superAdmin=true. A Super Admin can manage all non-demo schools. Demo accounts and accounts in workspaces whose name contains "demo" are excluded as an extra safeguard. The demo sign-in itself only opens a workspace with isDemo set to true, never one matched by name.

## Manage access

On web use Subscription in the sidebar. On mobile open Subscription from the workspace menu. A Super Admin sees the users who created workspaces, sets the Basic monthly price and manages each plan. A Super Admin has no access to the students, staff, fees or other records of any workspace except their own, where they work like any other admin.

New workspaces get a 14-day free trial with every module after email verification. Existing workspaces keep their module flags under LEGACY until a plan is assigned. BASIC is the only paid plan and includes School, Gym and Barber. Stored STANDARD and PREMIUM records from earlier versions are treated as BASIC and keep their expiry date. This is manual activation without automatic billing or payment collection.

Paid terms follow the calendar month in APP_TIMEZONE (Asia/Karachi by default), using the server clock. Activating in January covers January and ends on 31 January at 23:59, whichever day it is activated. Each renewal covers the next month, so a January plan renewed once ends on 28 February. Renewing after expiry covers the current month. The 12-month term covers twelve calendar months counting the first. A running trial is not cut short: if it ends next month, activation covers that month. Activating Basic again replaces its current term. Suspension does not stop the clock. Resume restores access only before expiry. Expiry is enforced at request time. Account sign-in, profile and plan details remain accessible. A suspended or expired Super Admin retains platform administration access.

## Renewal reminders

The workspace owner is reminded twice before a paid plan ends: two days before, from 09:00 local time (29 January for a plan ending on 31 January), and six hours before (18:00 on the last day). Each reminder goes by email, and by WhatsApp when the owner has a phone number in their profile, and is listed under Alerts as Subscription Reminder. The job runs every five minutes; a reminder missed while the server was down is sent once it is back, as long as the plan is still running. Each one is sent once per term. Changing the expiry cancels reminders still waiting. Trials, legacy, suspended and demo workspaces get none, and there is no switch for these reminders in notification settings.

Delivery follows WHATSAPP_NOTIFICATION_PROVIDER and EMAIL_NOTIFICATION_PROVIDER; with mock nothing leaves the server. WhatsApp needs an approved utility template named crm_subscription_reminder with this body:

    [{{1}}] Dear {{2}}, the Basic plan for {{3}} ends {{4}}. Valid until: {{5}}. Please contact your Super Admin to renew it and keep your access.

## API

All paths below use /api/v1 and Bearer authentication. GET /subscriptions/me is available to the signed-in workspace. Remaining routes require a Super Admin.

- GET /subscriptions lists each workspace name, creation date, owner name and email, plan, status, expiry, revision and the expiry each term would give.
- PUT /subscriptions/price accepts monthlyPrice in whole PKR. Every signed-in workspace sees it in GET /subscriptions/me, where it is null until set. The 12-month term costs 12 times the monthly price. The price is for display; payment is collected outside the app.
- PATCH /subscriptions/{workspaceId} accepts action and the latest numeric revision. ACTIVATE requires plan (BASIC) and months. RENEW requires months. SUSPEND, RESUME and EXPIRE take neither. Refresh after a 409 conflict.

## Teacher attendance

Each workspace admin marks their own teachers under Teacher Attendance on web and mobile. The workspace comes from the access token, so no workspace ID is sent, and the workspace must have active School access.

- GET /school/teacher-attendance?date=YYYY-MM-DD returns teachers and daily records.
- POST /school/teacher-attendance accepts date and records, each with teacherId, status and optional notes up to 500 characters. It marks new entries and updates existing ones. A unique database index limits each teacher to one record per day. Ensure the index exists before accepting writes when automatic index creation is disabled.
- DELETE /school/teacher-attendance/{id} permanently removes that entry. The teacher profile remains intact.

Valid attendance values are PRESENT, ABSENT, LATE and LEAVE.
