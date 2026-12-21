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

## 3. A test calendar
1. On a computer, open Google Calendar > **Other calendars +** > Create new calendar. Name it "Family Test".
2. Open its settings > **Shared with** (specific people) > add the `calendar-app` email with **Make changes to events**.
3. Under **Integrate calendar**, copy the **Calendar ID**.

Your real family calendar gets the same sharing later, after phase 1 is approved.

## 4. Connect the app
Give Claude the **project ID** and the **Calendar ID**. Claude can then fill in these files and deploy:
- `.env.local` (copy of `.env.example`)
- `functions/.env` (copy of `functions/.env.example`)

## 5. Set up the wall screen
On the wall, open https://family-calendar-23f1b.web.app/?wall once and sign in. That turns on the touch keyboard there.
