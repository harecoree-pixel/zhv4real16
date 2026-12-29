# ZHVSPACE — Music streaming website

A responsive music library with public streaming, Firebase-powered uploads, admin login, search and a fixed audio player. GitHub Pages hosts the frontend; Firebase stores music and metadata.

## 1. Create your Firebase project

1. Open https://console.firebase.google.com/ and create a project.
2. In **Project settings → General → Your apps**, add a **Web app** and copy its Firebase configuration.
3. Open **Authentication → Get started → Sign-in method** and enable **Email/Password**.
4. In **Authentication → Users**, add your admin user with **Add user**. Copy the user's **UID**.
5. Create a **Firestore Database** (production mode is fine).
6. Open **Storage → Get started** and create the default bucket. If Firebase asks you to choose a billing plan for Storage, follow the current Firebase requirements; Storage availability and free quotas can change.

## 2. Configure the website

1. Open `config.js`.
2. Replace all `YOUR_...` values with the Firebase web app configuration.
3. Replace `PASTE_ADMIN_USER_UID_HERE` in `config.js` with the admin user's UID.
4. In `firestore.rules`, replace `PASTE_ADMIN_USER_UID_HERE` with the same UID.
5. In `storage.rules`, replace `PASTE_ADMIN_USER_UID_HERE` with the same UID.

The Firebase web config is expected to be visible in a browser. The UID in rules is not a password. Never publish service-account keys or private credentials.

## 3. Publish Firebase security rules

In Firebase Console:
- Firestore Database → Rules: paste the contents of `firestore.rules`, then click **Publish**.
- Storage → Rules: paste the contents of `storage.rules`, then click **Publish**.

These rules allow public read access only to published song documents and public read access to audio/cover files. Only the configured admin UID can write or delete.

## 4. Test locally

Because the site uses JavaScript modules, open it through a local web server rather than double-clicking `index.html`.

Easy option: install VS Code and the **Live Server** extension, open this folder, right-click `index.html`, and choose **Open with Live Server**.

## 5. Host on GitHub Pages

1. Create a new GitHub repository, for example `zhvspace`.
2. Upload all files in this folder to the repository root (not the ZIP file itself).
3. Open repository **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose branch `main` and folder `/ (root)`, then click **Save**.
6. Wait for GitHub Pages to publish. Your site URL will look like `https://YOUR-USERNAME.github.io/zhvspace/`.

## How it works

- Admin signs in using Firebase Email/Password.
- Admin uploads an audio file and optional artwork.
- Files are uploaded to Firebase Storage; song details are saved in Firestore.
- Visitors receive live Firestore updates and can stream the public tracks.
- Admin can delete a track from the dashboard.

## Notes and limitations

- This starter allows one admin UID. To add another admin, update both Firebase rules and the app configuration.
- The 100 MB client-side audio limit and Storage rules are starter safeguards, not a guarantee of a particular free quota.
- Large audio libraries can incur Firebase Storage bandwidth/download costs. Review Firebase pricing and quotas before public launch.
- The player streams browser-supported audio formats. Actual format support depends on the visitor's browser.
- Only upload music and artwork you own or have permission to distribute.
- GitHub Pages is static hosting; Firebase provides the authentication, database and file storage backend.
