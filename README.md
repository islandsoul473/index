# Island Soul Taxi & Tours

[Website](https://islandsoul473.appwrite.network/) · [Driver portal](https://islandsoul473.appwrite.network/#driver)

## Driver guide

Use the driver portal with Google or an email code. The Appwrite project owner must approve each account in Auth → Users by adding the label `driver` to a verified account. Only approve trusted staff. Each driver can edit shared site content. The four initial tours belong to the primary Island Soul driver.

- **Add tour** sets the description, photo, price, duration and guest limit. Choose a supplied photo or a direct HTTPS image link. Uncheck Show on website to hide a tour.
- **Edit pages** publishes the main heading, introduction, photo, About text, contact line and WhatsApp number. Include the country code.
- **My requests** shows bookings for your tours. Contact the guest directly to agree on pricing and pickup. Acceptance changes Pending to Booked. Declining or cancelling removes the record and frees the day. Contact the guest before removal. No automated customer emails or payments.
- **My calendar** reserves one full Grenada day across all your tours. Free days can be blocked. Other drivers keep independent calendars. The public website displays blocks as Booked. Open pages refresh every 30 seconds and when refocused. Requests remain pending until a driver acts.

## Technical notes

The static Appwrite Site serves public/. The Node 22 Appwrite Function booking runs api/main.js as an ES module with no dependencies. Deploy the two folders separately. GitHub holds source and images. Direct manual deployments are independent of pushes. The site uses Appwrite Auth, email OTP, JWT and the Google OAuth provider. Register the live web hostname and the Google callback specified in the Appwrite console. Never commit credentials.

Private TablesDB database island, table records, required string payload (12000). No public database permissions. A deterministic row ID locks each driver and date. Driver approval is checked server-side. Guest availability excludes contact details. Run node test.mjs for local mocked tests. Use node --check public/app.js before release.

Review tour descriptions, vehicle capacity, pricing and photos with the operator before advertising. Photos are illustrative. Monitor public submissions for abuse and remove stale requests in the portal. For heavier traffic, add anti-spam verification and indexed per-month database queries.
