# Paro mobile

The mobile app for [Paro Studio](https://www.parostudios.in), a gallery of AI
image prompts. Every post is an image, the exact prompt that made it, and the
AI tool it was written for, so you can copy the prompt and make something like
it yourself.

Android comes first. iOS follows once there is an Apple Developer account.

## What's in the app

- A feed of prompts in two columns, with Newest, Most copied and Following,
  and the 15 standard tags as filters
- Search across titles, tags and creators
- A page for every prompt: the image, the tool, the creator, copies, likes and
  a rating of how well the prompt actually works. Copying the prompt needs a
  Google sign in, the same as on the website
- Likes, saves, follows and ratings, with a Library for what you saved and
  liked. Saved prompts stay readable offline
- Posting, editing and deleting your own prompts, with drafts kept on the
  phone
- Profiles, settings, light and dark themes, and account deletion
- `www.parostudios.in/prompt/...` and `/profile/...` links open in the app

Browsing never needs an account.

## Built with

Expo SDK 57 with Expo Router, React Native, TypeScript, TanStack Query,
FlashList, `expo-image` and Supabase.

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

Check types with `npx tsc --noEmit`.

## How it's organised

```
src/
  app/          screens, one file per route (Expo Router)
  components/   shared pieces: cards, the grid, buttons, forms
  hooks/        sign in, likes and saves, copying a prompt
  services/     every call to Supabase, in one place
  lib/          the Supabase client, sharing, offline cache, drafts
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
