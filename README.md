# [<img src="https://s3.internetdata.io/internetdata-public/brand/mark.svg" alt="InternetData" height="28"/>](https://internetdata.io/?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin) InternetData for Supabase Auth

[![license](https://img.shields.io/github/license/internetdata/supabase-plugin)](LICENSE)

Decide who can open an account in your [Supabase](https://supabase.com) project by where they connect from: only the countries you serve, no Tor or VPNs, none of the networks your spam comes from. It's an Edge Function that Supabase Auth calls before it creates a user, and it looks the person's IP address up with [InternetData](https://internetdata.io/?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin).

## Getting Started

You need a project linked with `supabase link` and a key from [app.internetdata.io](https://app.internetdata.io/?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin).

### Deploy the function

Copy it in, tell it what to refuse, and deploy it. This one takes sign-ups from Germany, Austria and Switzerland:

```console
git clone --depth 1 https://github.com/internetdata/supabase-plugin
mkdir -p supabase/functions
cp -r supabase-plugin/supabase/functions/before-user-created supabase/functions/
supabase secrets set INTERNETDATA_API_KEY=<your key> INTERNETDATA_ALLOW_COUNTRIES=DE,AT,CH
supabase functions deploy before-user-created --no-verify-jwt
```

### Add the hook

In the dashboard, open **Authentication** > **Hooks** and add a **Before User Created** hook of type HTTPS, with the URL `https://<project-ref>.supabase.co/functions/v1/before-user-created`. Generate a secret there, and give it to the function before you save the hook:

```console
supabase secrets set BEFORE_USER_CREATED_HOOK_SECRET='v1,whsec_<the secret>'
```

### Turn on IP address forwarding

Turn on **Enable IP address forwarding** under **Authentication** > **Rate Limits**. Without it Supabase takes the IP address from a header that anyone can write, and a sign-up from anywhere can say it's from Berlin. The same switch by API, with [an access token](https://supabase.com/dashboard/account/tokens):

```console
curl -X PATCH https://api.supabase.com/v1/projects/<project-ref>/config/auth \
  -H 'Authorization: Bearer <your access token>' -H 'Content-Type: application/json' \
  -d '{"security_sb_forwarded_for_enabled": true}'
```

Now sign up from a country that isn't on your list. `supabase.auth.signUp` returns an error with the status `403` and a message you can show as it is:

```text
Sign-ups from your country aren't accepted here.
```

## Settings

Set each with `supabase secrets set NAME=value`. Lists take commas.

| Secret | What it does |
| --- | --- |
| `INTERNETDATA_API_KEY` | Your key. Nobody is checked without one. |
| `INTERNETDATA_ALLOW_COUNTRIES` | The only countries that can sign up, as two-letter codes. |
| `INTERNETDATA_REFUSE_COUNTRIES` | Countries that can't. Set this or the one above. |
| `INTERNETDATA_REFUSE_NETWORKS` | Networks that can't, by AS number, such as `AS14061,AS16276`. [Look up an IP address](https://internetdata.io/?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin) from your spam to find its network. |
| `INTERNETDATA_REFUSE` | Connections to refuse: `vpn`, `tor`, `proxy`, `phoneproxy`, `relay` or `hosting`. It's `vpn,tor,proxy` until you set it, and `none` turns all of it off. |
| `INTERNETDATA_NEVER_CHECK` | IP addresses that always get in, such as your own servers. It takes no ranges. |
| `BEFORE_USER_CREATED_HOOK_SECRET` | The secret you generated with the hook. |

Two of the connections catch ordinary people too:

- `relay` is iCloud Private Relay and services like it. Many iPhone users have it on, and it reports a location in their own country, so your country list still works for them.
- `phoneproxy` is a proxy on a mobile carrier's IP address. Thousands of phones share one, and a proxy app on any of them marks it for all. So does a public proxy there. Datacenter and ISP proxies always count as `proxy`.

## What your key covers

Countries, networks, Tor and relays work with every key. VPNs, proxies and hosting depend on yours, and [the API reference](https://docs.internetdata.io/api/?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin) lists what each one answers. If you refuse something your key doesn't cover, those sign-ups get in and the function's log says what it couldn't tell:

```text
allowed 73.15.1.2, unknown on this key: vpn, proxy
```

## Who isn't checked

- **People who already have an account.** The hook runs once, before a user is created, whichever way they sign up.
- **Users you create with `auth.admin.createUser`.** Supabase doesn't call the hook for those.
- **People who sign up through your own backend.** Supabase sees your server's IP address and checks that. Pass theirs on in `Sb-Forwarded-For`, [as Supabase describes](https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding). Invites come from your server too, and its IP address belongs in `INTERNETDATA_NEVER_CHECK`. A private one such as `10.0.0.5` always gets in, and the log says so.
- **Anyone, while a lookup fails.** The function waits three seconds for our API, then logs a line starting with `InternetData` and lets the person in. Search the log for that word now and then, since a key that was deleted looks the same.

The function doesn't start with a setting it can't read, such as a country code that doesn't exist, and then Supabase refuses every sign-up. Try one yourself after you change a secret.

## What it sends

Our API at `https://api.internetdata.io` gets the IP address of each new user, your key, and `internetdata-supabase/<version>` as the User-Agent. Their email address and the rest of the sign-up stay in your project. [Our privacy policy](https://internetdata.io/privacy?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin) says what we keep, and you can write to support@internetdata.io.

## Other Libraries

There are official InternetData client libraries available for many languages including PHP, Python, Go, Java, and Ruby. See our GitHub at https://github.com/internetdata for more.

## About InternetData

Geolocation, anonymity, ownership, network, service and domain data for any IP address, AS or domain, by API or as databases you download.

[<picture><source media="(prefers-color-scheme: dark)" srcset="https://s3.internetdata.io/internetdata-public/brand/logo-dark.svg"><img src="https://s3.internetdata.io/internetdata-public/brand/logo.svg" alt="InternetData" height="40"/></picture>](https://internetdata.io/?utm_source=readme&utm_medium=referral&utm_campaign=supabase-plugin)

## License

This project is licensed under the [MIT License](LICENSE).
