# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## 1.0.2 - 2027-01-01

### Fixes

- Let in a public proxy on a mobile carrier's IP address by default, as a residential or mobile proxy there already was. Thousands of phones share the address, and one in nine public proxies is on one. The function's log names each. To keep refusing them, add `phoneproxy` to `INTERNETDATA_REFUSE` ([`54692cb`](https://github.com/internetdata/supabase-plugin/commit/54692cba0414d3c8c9b200443978f84b158d241c))

## 1.0.1 - 2026-12-27

### Fixes

- Stop on an address with a leading zero in `INTERNETDATA_NEVER_CHECK`. `203.0.113.010` was read as `203.0.113.8`, so that address skipped the check and yours didn't ([`6ffacc0`](https://github.com/internetdata/supabase-plugin/commit/6ffacc01fff6dd587596b3b5e58c7f04590e4f12))
- Take a hook secret pasted with a space after `v1,whsec_`, which failed every sign-up ([`6ffacc0`](https://github.com/internetdata/supabase-plugin/commit/6ffacc01fff6dd587596b3b5e58c7f04590e4f12))

## 1.0.0 - 2026-12-27

### Features

- Refuse sign-ups to a Supabase project that come through a VPN, Tor or a proxy, from Auth's Before User Created hook ([`4e23236`](https://github.com/internetdata/supabase-plugin/commit/4e23236ab1b522d28c3e830cffe4298009480ee9))
- Take sign-ups from the countries you name alone, or refuse some, and refuse networks by their AS number ([`4d7f131`](https://github.com/internetdata/supabase-plugin/commit/4d7f131bb8214b250b5ae53b2af93a2f674e9336))
- Stop on a setting that can't work, and log every sign-up that wasn't checked ([`ac11a71`](https://github.com/internetdata/supabase-plugin/commit/ac11a71b1865f09988901210bd4d5ff53a836d54))
