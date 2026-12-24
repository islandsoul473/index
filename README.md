# Island Soul Taxi & Tours · v0.9.4

[Plan a route](https://islandsoul473.github.io/index/#explore) · [Driver portal](https://islandsoul473.github.io/index/#driver) · [Appwrite site](https://islandsoul473.appwrite.network/)

## Guest guide

1. Use Sign in to sign in with Google or an email code before requesting a ride if you want it in your history. Guest requests stay separate, even when the email matches a later login.
2. Select a map pin or use the list. Add stops, move them up, then check custom tour times. Lines show order only. Check access, journey duration, pickup details and entrance fees with the driver.
3. Select a date and time. A plus indicates more departures on a day with a hold. Keep the request reference. No online payment is collected. A signed-in guest can withdraw their own pending request in My trips.
4. Switch between English, French and Spanish for the core guest interface. Custom text, driver tools and some notices stay in English.

5. After the driver completes the trip, open My trips and choose Write a review. Each account can publish one rating and comment per own completed trip. The latest 12 reviews show the tour title without account details. All ratings count toward the average.

6. Select the signed-in name or circular photo for account details and My trips. Change your display name or choose a JPG, PNG or WebP up to 5 MB. The private 160-pixel crop is saved in Appwrite account preferences. Drivers can use their public portrait as the initial image. Removing the private photo restores the silhouette without changing the public portrait. The booking API remains at v0.9.1.

## Operator guide

- Appwrite project owners approve each trusted driver in Auth → Users by adding the driver label to the selected account after verifying its identity. Remove the label to revoke access. Public registration creates a customer account only. Only approved drivers can edit shared business details. The eight editable example services belong to the original operator. Check the sample durations and guest limits before advertising. The artwork and photos are illustrative.
- Complete Profile & vehicle. Use a direct HTTPS photo URL. A vehicle's seats cap its driver's tours. Edit pages changes shared contact information, introduction, cover and About text. Each driver edits only their own tours.
- Choose Add tour to set the category, image, duration, capacity and price per group in XCD. Blank pricing means a quote is needed. Hide a service by clearing Show on website.
- Trips run from 06:00 to 20:00 Grenada time on half-hour starts, up to a year ahead. A 30-minute buffer separates trips. Pending requests hold time until reviewed. Existing full-day records stay in place. Block or reopen an empty day in My calendar. Open views refresh every 30 seconds.
- Check My requests, contact the guest directly and set a quote before accepting if the price is blank. Start and complete the trip in the dashboard. Declining or cancelling frees the time while retaining the record. Transactions with recorded money require separate manual reconciliation before a cancellation.
- Use Record payment only for money actually received offline. Quotes, invoices and cumulative receipts support Print / Save PDF. Guest documents appear in signed-in trip history. The dashboard summarises completed trips and money collected by trip date. No automatic customer email, reminders, refunds or online checkout are enabled.

## Deployment and verification

Run node test.mjs for mocked function tests and node auth-test.mjs for mocked Google callback and email-code session exchange tests and node --check public/app.js. Run node build.mjs after changing public/index.html. GitHub Pages serves the root index from main with assets in public. Appwrite Sites uses the public folder in a separate static deployment. Deploy api/main.js and api/package.json together as the booking function on Node 22. Keep execution logs off and configure allowed web hosts and OAuth in Appwrite. No secret keys belong in Git.

TablesDB database island uses private table records with required string payload (12000). Row read and write scopes are required. Immutable events use one unique ID per driver, day and revision. A competing write fails and the calendar must be refreshed. Existing records are read alongside the new events. Keep all booking events together. Do not revert to a pre-v0.9 backend on this data. The present implementation scans all records and should be indexed and paginated by driver and date before high-volume use. Set a retention policy and monitor for unwanted anonymous submissions.

Map tiles © OpenStreetMap contributors. The interactive map uses Leaflet 1.9.4 with a sketch fallback. Stops are approximate planning points. The map does not calculate road directions.

