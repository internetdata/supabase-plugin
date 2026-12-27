# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## 1.0.0 - 2026-12-27

### Features

- Refuse sign-ups to a Supabase project that come through a VPN, Tor or a proxy, from Auth's Before User Created hook ([`4e23236`](https://github.com/internetdata/supabase-plugin/commit/4e23236ab1b522d28c3e830cffe4298009480ee9))
- Take sign-ups from the countries you name alone, or refuse some, and refuse networks by their AS number ([`4d7f131`](https://github.com/internetdata/supabase-plugin/commit/4d7f131bb8214b250b5ae53b2af93a2f674e9336))
- Stop on a setting that can't work, and log every sign-up that wasn't checked ([`ac11a71`](https://github.com/internetdata/supabase-plugin/commit/ac11a71b1865f09988901210bd4d5ff53a836d54))
