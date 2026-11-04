# Working on Paro mobile

How to run, check and release the app. What Paro is and what it does is in
the [README](README.md).

## Running it

You need Node, an [Expo](https://expo.dev) account and an Android phone. No
Android SDK is needed; the app is built in the cloud.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the Supabase URL and anon
   key. They are the same as the website's, in the web repo's `.env.local` or
   the Supabase dashboard.

3. Build the development app once and install it on your phone:

   ```bash
   npx eas-cli login
   npx eas-cli build --profile development --platform android
   ```

   Open the link it prints on your phone and install the APK. You only need a
   new build when a package with native code is added or `app.json` changes.

4. Start the dev server and open the Paro app on your phone, on the same Wi-Fi:

   ```bash
   npx expo start
   ```

   Saved changes show up on the phone straight away.

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint, with Expo's rules
npm test            # Jest, for the pure logic in src/lib
```

GitHub runs all three on every push and pull request
(`.github/workflows/ci.yml`), so a broken change shows up there before an EAS
build is spent on it.

## Working on it

- Small fixes can go straight to `main`. Anything bigger goes on its own
  branch and a pull request, so `main` can always be released
- Update Expo packages together with `npx expo install --check`, not one by
  one: Expo's packages have to match each other

## Releasing

1. Raise `version` in `app.json` for anything users will notice (`1.1.0`,
   `1.2.0`, ...). The build number goes up by itself on every EAS build
2. Add the release to `CHANGELOG.md`. The same words go in the Play Store
   release notes
3. Build and upload:

   ```bash
   npx eas-cli build --profile production --platform android
   ```

   Put the `.aab` on Internal testing first, check it on a phone, then
   promote it to the closed test or to Production
4. Tag the commit that was built, so it is always clear what code is live:

   ```bash
   git tag -a v1.1.0-build12 <commit> -m "1.1.0 (build 12)"
   git push origin --tags
   ```

## How it's organised

```
src/
  app/          screens, one file per route (Expo Router)
  components/   shared pieces: cards, the grid, buttons, forms
  hooks/        sign in, likes and saves, copying a prompt
  services/     every call to Supabase, in one place
  lib/          the Supabase client, sharing, offline cache, drafts, and
                pure logic with tests in lib/__tests__
  constants/    colors, fonts, spacing, tags and AI tools
  types/        database types generated from Supabase
```

Screens never talk to Supabase directly; they go through `src/services/`,
which also turns database rows into the shapes the screens use.

## The backend

The app and [the website](https://github.com/paro-studio/web) share one
Supabase project, and the backend lives in the web repo: migrations, storage
rules and Edge Functions. This repo has none of its own.

- The app uses the public anon key only. Row Level Security and column grants
  decide what it can do, exactly as for the website. The service role key
  never goes in this repo or the app
- When the web repo changes the database, regenerate the types here:

  ```bash
  npx supabase gen types typescript --project-id ctcqtgepqokecmnwijiq \
    > src/types/database.types.ts
  ```

  That command overwrites the file even if it fails, so check it afterwards.
