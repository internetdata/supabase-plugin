import { Webhook } from 'standardwebhooks';

// The template's own version, held to CHANGELOG.md's newest by check.sh. The User-Agent names the brand
// first, as every InternetData client does.
export const VERSION = '1.0.1';
export const USER_AGENT = `internetdata-supabase/${VERSION}`;

const API_URL = 'https://api.internetdata.io';

// Supabase waits 5 s for the hook, then retries it. The lookup gets less, so a slow answer lets the
// sign-up through rather than failing it.
const LOOKUP_BUDGET_MS = 3000;

// The kinds of proxy a phone network's own address is listed as, by an app on one phone or a public proxy behind it.
// A datacenter or ISP proxy is a server on whatever network.
const PHONE_FLAGS = ['is_resproxy', 'is_mobproxy', 'is_pubproxy'];

// Each signal a project can refuse, with the flags that raise it and how the refusal names it.
const SIGNALS = {
  vpn: { flags: ['is_vpn'], label: 'a VPN' },
  tor: { flags: ['is_tor'], label: 'Tor' },
  relay: { flags: ['is_relay'], label: 'a privacy relay' },
  proxy: { flags: ['is_dcproxy', 'is_ispproxy', ...PHONE_FLAGS], label: 'a proxy' },
  phoneproxy: { flags: [...PHONE_FLAGS, 'is_carrier'], label: 'a proxy on a phone network' },
  hosting: { flags: ['is_hosting'], label: 'a hosting network' },
} as const;

export type Signal = keyof typeof SIGNALS;

// A relay (iCloud Private Relay, a browser's own) is a privacy feature, not a way round a ban, so it is
// allowed unless a project refuses it. So is hosting, where offices and cloud desktops sign up from.
const DEFAULT_REFUSE: Signal[] = ['vpn', 'tor', 'proxy'];

// Many addresses of iCloud Private Relay and company gateways are on hosting networks or seen in proxy pools as
// well, so neither counts against a relay: `relay` alone says what becomes of its people.
const NOT_FOR_RELAYS: Signal[] = ['hosting', 'proxy', 'phoneproxy'];

// Written out, since the language's own list names codes no answer ever has, and a project that allowed only `EU` would
// refuse everyone. `XK` is Kosovo's.
const COUNTRIES = new Set((
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY ' +
  'BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK ' +
  'FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR ' +
  'IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ' +
  'ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM ' +
  'PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF ' +
  'TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' '));

export type Settings = {
  apiKey: string;
  hookSecret: string;
  refuse: Signal[];
  countries: CountryRule | null;
  refuseNetworks: Set<number>;
  neverCheck: Set<string>;
};

// The countries a project refuses, or with `only` the ones it lets in.
export type CountryRule = { codes: Set<string>; only: boolean };

export type Rules = Pick<Settings, 'refuse' | 'countries' | 'refuseNetworks'>;

export type Lookup = Record<string, unknown>;

// What a sign-up is refused for: a signal, the country its address is in or the network it comes from.
export type Reason = Signal | 'country' | 'network';

// `allowed` is what the answer raises and the project doesn't refuse.
export type Verdict = { refuse: false; allowed: Signal[]; unknown: Reason[] } | { refuse: true; reason: Reason };

export function readSettings(get: (name: string) => string | undefined): Settings {
  const list = (value: string | undefined) => (value ?? '').split(/[\s,]+/).filter((item) => item !== '');
  const named = list(get('INTERNETDATA_REFUSE'));
  const refuse = named.length === 1 && named[0] === 'none' ? [] : named.length > 0 ? named : DEFAULT_REFUSE;
  const unknown = refuse.filter((signal) => !(signal in SIGNALS));
  if (unknown.length > 0) {
    throw new Error(
      `INTERNETDATA_REFUSE names ${unknown.join(', ')}; it takes ${Object.keys(SIGNALS).join(', ')} or none`,
    );
  }
  return {
    apiKey: (get('INTERNETDATA_API_KEY') ?? '').trim(),
    hookSecret: (get('BEFORE_USER_CREATED_HOOK_SECRET') ?? '').trim().replace(/^v1,whsec_/, '').trim(),
    refuse: refuse as Signal[],
    countries: countryRule(
      list(get('INTERNETDATA_REFUSE_COUNTRIES')),
      list(get('INTERNETDATA_ALLOW_COUNTRIES')),
    ),
    refuseNetworks: new Set(list(get('INTERNETDATA_REFUSE_NETWORKS')).map(asNumber)),
    // The project's own servers: an invite or a generated link carries the caller's address, and nothing
    // in the payload says so.
    neverCheck: new Set(list(get('INTERNETDATA_NEVER_CHECK')).map(neverChecked)),
  };
}

// A country nobody can be in would quietly refuse nobody, or with `only` everybody, so it stops the function instead.
function countryRule(refused: string[], only: string[]): CountryRule | null {
  if (refused.length > 0 && only.length > 0) {
    throw new Error('set INTERNETDATA_REFUSE_COUNTRIES or INTERNETDATA_ALLOW_COUNTRIES, not both');
  }
  const named = refused.length > 0 ? refused : only;
  const codes = named.map((code) => code.toUpperCase()).map((code) => (code === 'UK' ? 'GB' : code));
  const wrong = codes.filter((code) => !COUNTRIES.has(code));
  if (wrong.length > 0) {
    throw new Error(`${wrong.join(', ')} is no country; use two-letter codes such as DE`);
  }
  return codes.length === 0 ? null : { codes: new Set(codes), only: only.length > 0 };
}

function asNumber(item: string): number {
  const digits = /^(?:AS)?(\d{1,10})$/i.exec(item)?.[1];
  if (digits === undefined) {
    throw new Error(`INTERNETDATA_REFUSE_NETWORKS names ${item}; it takes AS numbers such as AS64500`);
  }
  return Number(digits);
}

// One address has one spelling here, however the project or Supabase writes it. Null for text that is no address, and
// for an IPv4 one with a leading zero, which the URL parser reads as another address: 010 is 8 to it.
function canonical(text: string): string | null {
  if (!text.includes(':') && !/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(text)) {
    return null;
  }
  const url = URL.parse(text.includes(':') ? `http://[${text}]` : `http://${text}`);
  return url === null ? null : url.hostname;
}

function neverChecked(item: string): string {
  const address = canonical(item);
  if (address === null) {
    throw new Error(
      `INTERNETDATA_NEVER_CHECK names ${item}; it takes whole IP addresses, with no range and no leading zero`,
    );
  }
  return address;
}

function counts(signal: Signal, answer: Lookup): boolean {
  return answer['is_relay'] !== true || !NOT_FOR_RELAYS.includes(signal);
}

// A phone network puts thousands of people behind one address, and one phone with a proxy app marks it for all of
// them, so there `proxy` leaves those kinds to `phoneproxy`.
function raises(signal: Signal, answer: Lookup): boolean {
  if (!counts(signal, answer)) {
    return false;
  }
  const phone = answer['is_carrier'] === true;
  if (signal === 'phoneproxy') {
    return phone && PHONE_FLAGS.some((flag) => answer[flag] === true);
  }
  return SIGNALS[signal].flags.some((flag) => answer[flag] === true && !(phone && PHONE_FLAGS.includes(flag)));
}

// Null where the answer names no country, which matches neither list.
function countryOf(answer: Lookup): string | null {
  const country = (answer['location'] as { country?: unknown } | undefined)?.country;
  return typeof country === 'string' && country !== '' ? country : null;
}

function asnOf(answer: Lookup): number | null {
  const asn = (answer['asn'] as { asn?: unknown } | undefined)?.asn;
  return typeof asn === 'number' ? asn : null;
}

function refusedFor(answer: Lookup, rules: Rules): Reason | undefined {
  // A signal first: somebody abroad on a VPN is told of the VPN, since the country is the VPN's and not theirs.
  const signal = rules.refuse.find((named) => raises(named, answer));
  if (signal !== undefined) {
    return signal;
  }
  const country = countryOf(answer);
  if (rules.countries !== null && country !== null && rules.countries.codes.has(country) !== rules.countries.only) {
    return 'country';
  }
  const asn = asnOf(answer);
  return asn !== null && rules.refuseNetworks.has(asn) ? 'network' : undefined;
}

// A flag the key doesn't answer is missing, never false: it is reported as unknown, and refuses nothing. A
// private or reserved address is never refused.
export function decide(answer: Lookup, rules: Rules): Verdict {
  if (answer['is_bogon'] === true) {
    return { refuse: false, allowed: [], unknown: [] };
  }
  const reason = refusedFor(answer, rules);
  if (reason !== undefined) {
    return { refuse: true, reason };
  }
  const unanswered = (signal: Signal) =>
    counts(signal, answer) && SIGNALS[signal].flags.some((flag) => answer[flag] === undefined);
  const unknown: Reason[] = rules.refuse.filter(unanswered);
  if (rules.countries !== null && countryOf(answer) === null) {
    unknown.push('country');
  }
  if (rules.refuseNetworks.size > 0 && asnOf(answer) === null) {
    unknown.push('network');
  }
  const allowed = (Object.keys(SIGNALS) as Signal[]).filter((signal) => raises(signal, answer));
  return { refuse: false, allowed, unknown };
}

export function refusal(reason: Reason): string {
  if (reason === 'country') {
    return "Sign-ups from your country aren't accepted here.";
  }
  if (reason === 'network') {
    return "Sign-ups from your network aren't accepted here. Try again from another connection.";
  }
  return `Sign-ups through ${SIGNALS[reason].label} aren't accepted here. Try again without it.`;
}

// Any failure of ours answers null, which lets the sign-up through.
export async function lookup(ip: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<Lookup | null> {
  try {
    const response = await fetchImpl(`${API_URL}/${encodeURIComponent(ip)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(LOOKUP_BUDGET_MS),
    });
    if (!response.ok) {
      console.error(`InternetData answered ${response.status} for ${ip}: ${await response.text()}`);
      return null;
    }
    const answer: unknown = await response.json();
    if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) {
      console.error(`InternetData answered ${ip} with no object: ${JSON.stringify(answer)}`);
      return null;
    }
    return answer as Lookup;
  } catch (error) {
    console.error(`InternetData lookup of ${ip} failed: ${error}`);
    return null;
  }
}

// The reason as the log has it, with the country or the network that did it.
function told(reason: Reason, answer: Lookup): string {
  if (reason === 'country') {
    return `country ${countryOf(answer)}`;
  }
  return reason === 'network' ? `network AS${asnOf(answer)}` : reason;
}

const ALLOW = () => Response.json({});

// To refuse, the hook answers 200 with an error object: Supabase shows the visitor its message and status.
// A 4xx status line would reach them as "Invalid payload sent to hook" instead.
const REFUSE = (reason: Reason) => Response.json({ error: { http_code: 403, message: refusal(reason) } });

export function handler(settings: Settings, fetchImpl: typeof fetch = fetch): (request: Request) => Promise<Response> {
  const webhook = new Webhook(settings.hookSecret);
  return async (request) => {
    const body = await request.text();
    let payload: { metadata?: { ip_address?: unknown } };
    try {
      payload = webhook.verify(body, Object.fromEntries(request.headers)) as typeof payload;
    } catch {
      return Response.json({ error: 'not signed with this hook secret' }, { status: 401 });
    }
    const ip = typeof payload.metadata?.ip_address === 'string' ? payload.metadata.ip_address.trim() : '';
    if (ip === '') {
      console.error('Supabase sent no IP address, so this sign-up is not checked');
      return ALLOW();
    }
    if (settings.neverCheck.has(canonical(ip) ?? ip)) {
      return ALLOW();
    }
    if (settings.apiKey === '') {
      console.error('INTERNETDATA_API_KEY is not set, so no sign-up is checked');
      return ALLOW();
    }
    const answer = await lookup(ip, settings.apiKey, fetchImpl);
    if (answer === null) {
      return ALLOW();
    }
    if (answer['is_bogon'] === true) {
      console.error(`allowed ${ip}, not checked: it is a private address, so Supabase saw your own server or proxy`);
      return ALLOW();
    }
    const verdict = decide(answer, settings);
    if (verdict.refuse) {
      console.log(`refused ${ip}: ${told(verdict.reason, answer)}`);
      return REFUSE(verdict.reason);
    }
    if (settings.refuse.includes('proxy') && verdict.allowed.includes('phoneproxy')) {
      console.log(`allowed ${ip}: ${SIGNALS.phoneproxy.label} (phoneproxy)`);
    }
    if (verdict.unknown.length > 0) {
      console.log(`allowed ${ip}, unknown on this key: ${verdict.unknown.join(', ')}`);
    }
    return ALLOW();
  };
}
