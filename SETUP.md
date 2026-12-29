# Setup

Steps only you can do, because they use your Google account and a card. About the names: any project name works.

## 1. Firebase project
1. Open https://console.firebase.google.com and choose **Create a project**. Name it, for example, "Family Calendar".
   Google Analytics is not needed.
2. Bottom left: **Upgrade** to the **Blaze** plan. Set a budget alert, for example $5 a month.
   (An alert emails you. It does not stop spending.)
3. **Authentication** > Get started > Sign-in method > **Google** > Enable > Save.
4. **Firestore Database** > Create database > location **us-central1** > **production mode**.
5. In Firestore, choose **Start collection**: collection ID `config`, document ID `access`. Add a field `emails` of type
   **array** with two **string** values: your two Google addresses, in lower case.

## 2. The app's own account
1. Open https://console.cloud.google.com and pick the same project at the top.
2. Search for **Google Calendar API** and choose **Enable**.
3. Go to **IAM & Admin > Service Accounts > Create service account**. Name it `calendar-app`.
   Give it one role: **Cloud Datastore User**. Do not create a key.
4. Copy its email. It looks like `calendar-app@YOUR-PROJECT.iam.gserviceaccount.com`.

## 3. The family calendar
1. On a computer, open Google Calendar > **Other calendars +** > Create new calendar. Name it "Family". The name can change later, the ID stays.
2. Open its settings > **Shared with** (specific people) > add the `calendar-app` email with **Make changes to events**.
3. Under **Integrate calendar**, copy the **Calendar ID**.

Keep the app's account in the sharing list. Without it, the app cannot read or save events.

## 4. Connect the app
Give Claude the **project ID** and the **Calendar ID**. Claude can then fill in these files and deploy:
- `.env.local` (copy of `.env.example`)
- `functions/.env` (copy of `functions/.env.example`)

## 5. Set up the wall screen
1. Write Raspberry Pi OS (64-bit, with desktop) to the card with Raspberry Pi Imager. Set the hostname `wallcalendar`, your wifi, and SSH.
2. Connect the screen with HDMI **and** its USB cable for touch. Connect the power last.
3. On the Mac, make a key and put it on the Pi:
   `ssh-keygen -t ed25519 -f ~/.ssh/wallcalendar -N ""`, then `ssh-copy-id -i ~/.ssh/wallcalendar.pub -o User=NAME wallcalendar.local`.
4. On the Pi: `sudo apt update && sudo apt install -y chromium`.
5. On the Mac: `sh pi/install.sh NAME`, with your user name on the Pi. Then restart the Pi. The calendar opens by itself.
6. Sign in with Google on the wall, one time.
