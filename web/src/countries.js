// Countries and their international dialling codes (ITU-T E.164).
// `len` = national number length (without the country code) where it is fixed and well known,
// used for friendlier validation. Countries without `len` accept 4 to 13 national digits.
export const COUNTRIES = [
  { iso: 'AF', name: 'Afghanistan', dial: '93', len: 9 },
  { iso: 'AL', name: 'Albania', dial: '355' },
  { iso: 'DZ', name: 'Algeria', dial: '213', len: 9 },
  { iso: 'AS', name: 'American Samoa', dial: '1', len: 10 },
  { iso: 'AD', name: 'Andorra', dial: '376' },
  { iso: 'AO', name: 'Angola', dial: '244', len: 9 },
  { iso: 'AI', name: 'Anguilla', dial: '1', len: 10 },
  { iso: 'AG', name: 'Antigua and Barbuda', dial: '1', len: 10 },
  { iso: 'AR', name: 'Argentina', dial: '54' },
  { iso: 'AM', name: 'Armenia', dial: '374', len: 8 },
  { iso: 'AW', name: 'Aruba', dial: '297', len: 7 },
  { iso: 'AU', name: 'Australia', dial: '61', len: 9 },
  { iso: 'AT', name: 'Austria', dial: '43' },
  { iso: 'AZ', name: 'Azerbaijan', dial: '994', len: 9 },
  { iso: 'BS', name: 'Bahamas', dial: '1', len: 10 },
  { iso: 'BH', name: 'Bahrain', dial: '973', len: 8 },
  { iso: 'BD', name: 'Bangladesh', dial: '880', len: 10 },
  { iso: 'BB', name: 'Barbados', dial: '1', len: 10 },
  { iso: 'BY', name: 'Belarus', dial: '375', len: 9 },
  { iso: 'BE', name: 'Belgium', dial: '32', len: 9 },
  { iso: 'BZ', name: 'Belize', dial: '501', len: 7 },
  { iso: 'BJ', name: 'Benin', dial: '229' },
  { iso: 'BM', name: 'Bermuda', dial: '1', len: 10 },
  { iso: 'BT', name: 'Bhutan', dial: '975' },
  { iso: 'BO', name: 'Bolivia', dial: '591', len: 8 },
  { iso: 'BA', name: 'Bosnia and Herzegovina', dial: '387' },
  { iso: 'BW', name: 'Botswana', dial: '267' },
  { iso: 'BR', name: 'Brazil', dial: '55' },
  { iso: 'VG', name: 'British Virgin Islands', dial: '1', len: 10 },
  { iso: 'BN', name: 'Brunei', dial: '673', len: 7 },
  { iso: 'BG', name: 'Bulgaria', dial: '359' },
  { iso: 'BF', name: 'Burkina Faso', dial: '226', len: 8 },
  { iso: 'BI', name: 'Burundi', dial: '257', len: 8 },
  { iso: 'KH', name: 'Cambodia', dial: '855' },
  { iso: 'CM', name: 'Cameroon', dial: '237', len: 9 },
  { iso: 'CA', name: 'Canada', dial: '1', len: 10 },
  { iso: 'CV', name: 'Cape Verde', dial: '238', len: 7 },
  { iso: 'KY', name: 'Cayman Islands', dial: '1', len: 10 },
  { iso: 'CF', name: 'Central African Republic', dial: '236', len: 8 },
  { iso: 'TD', name: 'Chad', dial: '235', len: 8 },
  { iso: 'CL', name: 'Chile', dial: '56', len: 9 },
  { iso: 'CN', name: 'China', dial: '86', len: 11 },
  { iso: 'CO', name: 'Colombia', dial: '57', len: 10 },
  { iso: 'KM', name: 'Comoros', dial: '269', len: 7 },
  { iso: 'CG', name: 'Congo', dial: '242', len: 9 },
  { iso: 'CD', name: 'Congo (DRC)', dial: '243', len: 9 },
  { iso: 'CK', name: 'Cook Islands', dial: '682' },
  { iso: 'CR', name: 'Costa Rica', dial: '506', len: 8 },
  { iso: 'CI', name: 'Côte d’Ivoire', dial: '225', len: 10 },
  { iso: 'HR', name: 'Croatia', dial: '385' },
  { iso: 'CU', name: 'Cuba', dial: '53' },
  { iso: 'CW', name: 'Curaçao', dial: '599' },
  { iso: 'CY', name: 'Cyprus', dial: '357', len: 8 },
  { iso: 'CZ', name: 'Czechia', dial: '420', len: 9 },
  { iso: 'DK', name: 'Denmark', dial: '45', len: 8 },
  { iso: 'DJ', name: 'Djibouti', dial: '253', len: 8 },
  { iso: 'DM', name: 'Dominica', dial: '1', len: 10 },
  { iso: 'DO', name: 'Dominican Republic', dial: '1', len: 10 },
  { iso: 'EC', name: 'Ecuador', dial: '593' },
  { iso: 'EG', name: 'Egypt', dial: '20', len: 10 },
  { iso: 'SV', name: 'El Salvador', dial: '503', len: 8 },
  { iso: 'GQ', name: 'Equatorial Guinea', dial: '240', len: 9 },
  { iso: 'ER', name: 'Eritrea', dial: '291' },
  { iso: 'EE', name: 'Estonia', dial: '372' },
  { iso: 'SZ', name: 'Eswatini', dial: '268', len: 8 },
  { iso: 'ET', name: 'Ethiopia', dial: '251', len: 9 },
  { iso: 'FK', name: 'Falkland Islands', dial: '500' },
  { iso: 'FO', name: 'Faroe Islands', dial: '298', len: 6 },
  { iso: 'FJ', name: 'Fiji', dial: '679', len: 7 },
  { iso: 'FI', name: 'Finland', dial: '358' },
  { iso: 'FR', name: 'France', dial: '33', len: 9 },
  { iso: 'GF', name: 'French Guiana', dial: '594', len: 9 },
  { iso: 'PF', name: 'French Polynesia', dial: '689' },
  { iso: 'GA', name: 'Gabon', dial: '241' },
  { iso: 'GM', name: 'Gambia', dial: '220', len: 7 },
  { iso: 'GE', name: 'Georgia', dial: '995', len: 9 },
  { iso: 'DE', name: 'Germany', dial: '49' },
  { iso: 'GH', name: 'Ghana', dial: '233', len: 9 },
  { iso: 'GI', name: 'Gibraltar', dial: '350', len: 8 },
  { iso: 'GR', name: 'Greece', dial: '30', len: 10 },
  { iso: 'GL', name: 'Greenland', dial: '299', len: 6 },
  { iso: 'GD', name: 'Grenada', dial: '1', len: 10 },
  { iso: 'GP', name: 'Guadeloupe', dial: '590', len: 9 },
  { iso: 'GU', name: 'Guam', dial: '1', len: 10 },
  { iso: 'GT', name: 'Guatemala', dial: '502', len: 8 },
  { iso: 'GG', name: 'Guernsey', dial: '44', len: 10 },
  { iso: 'GN', name: 'Guinea', dial: '224', len: 9 },
  { iso: 'GW', name: 'Guinea-Bissau', dial: '245' },
  { iso: 'GY', name: 'Guyana', dial: '592', len: 7 },
  { iso: 'HT', name: 'Haiti', dial: '509', len: 8 },
  { iso: 'HN', name: 'Honduras', dial: '504', len: 8 },
  { iso: 'HK', name: 'Hong Kong', dial: '852', len: 8 },
  { iso: 'HU', name: 'Hungary', dial: '36', len: 9 },
  { iso: 'IS', name: 'Iceland', dial: '354', len: 7 },
  { iso: 'IN', name: 'India', dial: '91', len: 10 },
  { iso: 'ID', name: 'Indonesia', dial: '62' },
  { iso: 'IR', name: 'Iran', dial: '98', len: 10 },
  { iso: 'IQ', name: 'Iraq', dial: '964', len: 10 },
  { iso: 'IE', name: 'Ireland', dial: '353', len: 9 },
  { iso: 'IM', name: 'Isle of Man', dial: '44', len: 10 },
  { iso: 'IL', name: 'Israel', dial: '972', len: 9 },
  { iso: 'IT', name: 'Italy', dial: '39' },
  { iso: 'JM', name: 'Jamaica', dial: '1', len: 10 },
  { iso: 'JP', name: 'Japan', dial: '81', len: 10 },
  { iso: 'JE', name: 'Jersey', dial: '44', len: 10 },
  { iso: 'JO', name: 'Jordan', dial: '962', len: 9 },
  { iso: 'KZ', name: 'Kazakhstan', dial: '7', len: 10 },
  { iso: 'KE', name: 'Kenya', dial: '254', len: 9 },
  { iso: 'KI', name: 'Kiribati', dial: '686' },
  { iso: 'XK', name: 'Kosovo', dial: '383' },
  { iso: 'KW', name: 'Kuwait', dial: '965', len: 8 },
  { iso: 'KG', name: 'Kyrgyzstan', dial: '996', len: 9 },
  { iso: 'LA', name: 'Laos', dial: '856' },
  { iso: 'LV', name: 'Latvia', dial: '371', len: 8 },
  { iso: 'LB', name: 'Lebanon', dial: '961' },
  { iso: 'LS', name: 'Lesotho', dial: '266', len: 8 },
  { iso: 'LR', name: 'Liberia', dial: '231' },
  { iso: 'LY', name: 'Libya', dial: '218' },
  { iso: 'LI', name: 'Liechtenstein', dial: '423' },
  { iso: 'LT', name: 'Lithuania', dial: '370', len: 8 },
  { iso: 'LU', name: 'Luxembourg', dial: '352' },
  { iso: 'MO', name: 'Macau', dial: '853', len: 8 },
  { iso: 'MG', name: 'Madagascar', dial: '261', len: 9 },
  { iso: 'MW', name: 'Malawi', dial: '265' },
  { iso: 'MY', name: 'Malaysia', dial: '60' },
  { iso: 'MV', name: 'Maldives', dial: '960', len: 7 },
  { iso: 'ML', name: 'Mali', dial: '223', len: 8 },
  { iso: 'MT', name: 'Malta', dial: '356', len: 8 },
  { iso: 'MH', name: 'Marshall Islands', dial: '692', len: 7 },
  { iso: 'MQ', name: 'Martinique', dial: '596', len: 9 },
  { iso: 'MR', name: 'Mauritania', dial: '222', len: 8 },
  { iso: 'MU', name: 'Mauritius', dial: '230', len: 8 },
  { iso: 'YT', name: 'Mayotte', dial: '262', len: 9 },
  { iso: 'MX', name: 'Mexico', dial: '52', len: 10 },
  { iso: 'FM', name: 'Micronesia', dial: '691', len: 7 },
  { iso: 'MD', name: 'Moldova', dial: '373', len: 8 },
  { iso: 'MC', name: 'Monaco', dial: '377' },
  { iso: 'MN', name: 'Mongolia', dial: '976', len: 8 },
  { iso: 'ME', name: 'Montenegro', dial: '382' },
  { iso: 'MS', name: 'Montserrat', dial: '1', len: 10 },
  { iso: 'MA', name: 'Morocco', dial: '212', len: 9 },
  { iso: 'MZ', name: 'Mozambique', dial: '258', len: 9 },
  { iso: 'MM', name: 'Myanmar', dial: '95' },
  { iso: 'NA', name: 'Namibia', dial: '264' },
  { iso: 'NR', name: 'Nauru', dial: '674', len: 7 },
  { iso: 'NP', name: 'Nepal', dial: '977', len: 10 },
  { iso: 'NL', name: 'Netherlands', dial: '31', len: 9 },
  { iso: 'NC', name: 'New Caledonia', dial: '687', len: 6 },
  { iso: 'NZ', name: 'New Zealand', dial: '64' },
  { iso: 'NI', name: 'Nicaragua', dial: '505', len: 8 },
  { iso: 'NE', name: 'Niger', dial: '227', len: 8 },
  { iso: 'NG', name: 'Nigeria', dial: '234', len: 10 },
  { iso: 'KP', name: 'North Korea', dial: '850' },
  { iso: 'MK', name: 'North Macedonia', dial: '389', len: 8 },
  { iso: 'MP', name: 'Northern Mariana Islands', dial: '1', len: 10 },
  { iso: 'NO', name: 'Norway', dial: '47', len: 8 },
  { iso: 'OM', name: 'Oman', dial: '968', len: 8 },
  { iso: 'PK', name: 'Pakistan', dial: '92', len: 10 },
  { iso: 'PW', name: 'Palau', dial: '680', len: 7 },
  { iso: 'PS', name: 'Palestine', dial: '970', len: 9 },
  { iso: 'PA', name: 'Panama', dial: '507' },
  { iso: 'PG', name: 'Papua New Guinea', dial: '675' },
  { iso: 'PY', name: 'Paraguay', dial: '595', len: 9 },
  { iso: 'PE', name: 'Peru', dial: '51', len: 9 },
  { iso: 'PH', name: 'Philippines', dial: '63', len: 10 },
  { iso: 'PL', name: 'Poland', dial: '48', len: 9 },
  { iso: 'PT', name: 'Portugal', dial: '351', len: 9 },
  { iso: 'PR', name: 'Puerto Rico', dial: '1', len: 10 },
  { iso: 'QA', name: 'Qatar', dial: '974', len: 8 },
  { iso: 'RE', name: 'Réunion', dial: '262', len: 9 },
  { iso: 'RO', name: 'Romania', dial: '40', len: 9 },
  { iso: 'RU', name: 'Russia', dial: '7', len: 10 },
  { iso: 'RW', name: 'Rwanda', dial: '250', len: 9 },
  { iso: 'KN', name: 'Saint Kitts and Nevis', dial: '1', len: 10 },
  { iso: 'LC', name: 'Saint Lucia', dial: '1', len: 10 },
  { iso: 'VC', name: 'Saint Vincent and the Grenadines', dial: '1', len: 10 },
  { iso: 'WS', name: 'Samoa', dial: '685' },
  { iso: 'SM', name: 'San Marino', dial: '378' },
  { iso: 'ST', name: 'São Tomé and Príncipe', dial: '239', len: 7 },
  { iso: 'SA', name: 'Saudi Arabia', dial: '966', len: 9 },
  { iso: 'SN', name: 'Senegal', dial: '221', len: 9 },
  { iso: 'RS', name: 'Serbia', dial: '381' },
  { iso: 'SC', name: 'Seychelles', dial: '248', len: 7 },
  { iso: 'SL', name: 'Sierra Leone', dial: '232', len: 8 },
  { iso: 'SG', name: 'Singapore', dial: '65', len: 8 },
  { iso: 'SX', name: 'Sint Maarten', dial: '1', len: 10 },
  { iso: 'SK', name: 'Slovakia', dial: '421', len: 9 },
  { iso: 'SI', name: 'Slovenia', dial: '386', len: 8 },
  { iso: 'SB', name: 'Solomon Islands', dial: '677' },
  { iso: 'SO', name: 'Somalia', dial: '252' },
  { iso: 'ZA', name: 'South Africa', dial: '27', len: 9 },
  { iso: 'KR', name: 'South Korea', dial: '82' },
  { iso: 'SS', name: 'South Sudan', dial: '211', len: 9 },
  { iso: 'ES', name: 'Spain', dial: '34', len: 9 },
  { iso: 'LK', name: 'Sri Lanka', dial: '94', len: 9 },
  { iso: 'SD', name: 'Sudan', dial: '249', len: 9 },
  { iso: 'SR', name: 'Suriname', dial: '597' },
  { iso: 'SE', name: 'Sweden', dial: '46' },
  { iso: 'CH', name: 'Switzerland', dial: '41', len: 9 },
  { iso: 'SY', name: 'Syria', dial: '963', len: 9 },
  { iso: 'TW', name: 'Taiwan', dial: '886', len: 9 },
  { iso: 'TJ', name: 'Tajikistan', dial: '992', len: 9 },
  { iso: 'TZ', name: 'Tanzania', dial: '255', len: 9 },
  { iso: 'TH', name: 'Thailand', dial: '66', len: 9 },
  { iso: 'TL', name: 'Timor-Leste', dial: '670' },
  { iso: 'TG', name: 'Togo', dial: '228', len: 8 },
  { iso: 'TO', name: 'Tonga', dial: '676' },
  { iso: 'TT', name: 'Trinidad and Tobago', dial: '1', len: 10 },
  { iso: 'TN', name: 'Tunisia', dial: '216', len: 8 },
  { iso: 'TR', name: 'Türkiye', dial: '90', len: 10 },
  { iso: 'TM', name: 'Turkmenistan', dial: '993', len: 8 },
  { iso: 'TC', name: 'Turks and Caicos Islands', dial: '1', len: 10 },
  { iso: 'TV', name: 'Tuvalu', dial: '688' },
  { iso: 'VI', name: 'U.S. Virgin Islands', dial: '1', len: 10 },
  { iso: 'UG', name: 'Uganda', dial: '256', len: 9 },
  { iso: 'UA', name: 'Ukraine', dial: '380', len: 9 },
  { iso: 'AE', name: 'United Arab Emirates', dial: '971', len: 9 },
  { iso: 'GB', name: 'United Kingdom', dial: '44', len: 10 },
  { iso: 'US', name: 'United States', dial: '1', len: 10 },
  { iso: 'UY', name: 'Uruguay', dial: '598' },
  { iso: 'UZ', name: 'Uzbekistan', dial: '998', len: 9 },
  { iso: 'VU', name: 'Vanuatu', dial: '678' },
  { iso: 'VA', name: 'Vatican City', dial: '39' },
  { iso: 'VE', name: 'Venezuela', dial: '58', len: 10 },
  { iso: 'VN', name: 'Vietnam', dial: '84', len: 9 },
  { iso: 'YE', name: 'Yemen', dial: '967', len: 9 },
  { iso: 'ZM', name: 'Zambia', dial: '260', len: 9 },
  { iso: 'ZW', name: 'Zimbabwe', dial: '263', len: 9 },
];

const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c]));
export const countryByIso = (iso) => BY_ISO.get(String(iso || '').toUpperCase());

// Time zones for places where the browser language often lacks a region (e.g. en-US in India).
const ZONE_TO_ISO = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD', 'Asia/Kathmandu': 'NP',
  'Asia/Colombo': 'LK', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW',
  'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH', 'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR',
  'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Taipei': 'TW', 'Europe/London': 'GB', 'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL',
  'Europe/Istanbul': 'TR', 'Europe/Moscow': 'RU', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Africa/Cairo': 'EG',
  'Africa/Johannesburg': 'ZA', 'America/Sao_Paulo': 'BR', 'America/Mexico_City': 'MX', 'America/Toronto': 'CA',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Pacific/Auckland': 'NZ',
};

const STORAGE_KEY = 'ss-country';
const MAIN_FOR_SHARED_CODE = new Set(['US', 'RU', 'GB', 'IT', 'FR']);

/** Remembered choice, else the time zone, else the browser language region, else India. */
export function detectCountry() {
  try {
    const saved = countryByIso(localStorage.getItem(STORAGE_KEY));
    if (saved) return saved;
  } catch {
    /* private mode */
  }
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (countryByIso(ZONE_TO_ISO[zone])) return countryByIso(ZONE_TO_ISO[zone]);
  } catch {
    /* no Intl */
  }
  for (const lang of navigator.languages || [navigator.language]) {
    const region = /-([A-Z]{2})\b/i.exec(lang || '')?.[1];
    if (countryByIso(region)) return countryByIso(region);
  }
  return countryByIso('IN');
}

export function rememberCountry(country) {
  try {
    localStorage.setItem(STORAGE_KEY, country.iso);
  } catch {
    /* private mode */
  }
}

/** Search by name, ISO code or dial code ("ind", "in", "+91", "91"). */
export function searchCountries(query) {
  const q = query.trim().toLowerCase().replace(/^\+/, '');
  if (!q) return COUNTRIES;
  const digits = /^\d+$/.test(q);
  const starts = [];
  const contains = [];
  for (const c of COUNTRIES) {
    if (digits) {
      if (c.dial.startsWith(q)) starts.push(c);
      continue;
    }
    const name = c.name.toLowerCase();
    if (name.startsWith(q) || c.iso.toLowerCase() === q) starts.push(c);
    else if (name.includes(q)) contains.push(c);
  }
  // For a dial-code search, show exact matches first, and the main country for shared codes.
  const rank = (c) => (c.dial === q ? 0 : 1) * 10 + (MAIN_FOR_SHARED_CODE.has(c.iso) ? 0 : 1);
  return digits ? starts.sort((a, b) => a.dial.length - b.dial.length || rank(a) - rank(b)) : [...starts, ...contains];
}

/**
 * Combine the chosen country with what was typed. Returns { valid, digits, error }.
 * - "+..." or "00..." is treated as a full international number (picker ignored).
 * - A leading trunk "0" is dropped (except Italy/Vatican, where it is part of the number).
 * - If the typed number already starts with the country code and has the full length, it is used as is.
 */
export function resolvePhone(country, input) {
  const raw = String(input || '').trim();
  if (!raw) return { valid: false, error: null };
  if (/[^\d\s+\-().]/.test(raw)) return { valid: false, error: 'Use digits only.' };
  const compact = raw.replace(/[\s\-().]/g, '');

  let digits;
  if (compact.startsWith('+') || compact.startsWith('00')) {
    digits = compact.replace(/^\+|^00/, '');
    if (!/^\d+$/.test(digits)) return { valid: false, error: 'Use digits only.' };
    if (digits.length < 8 || digits.length > 15) return { valid: false, error: 'An international number has 8 to 15 digits.' };
    return { valid: true, digits };
  }
  if (!/^\d+$/.test(compact)) return { valid: false, error: 'Use digits only.' };

  let national = compact;
  if (country.len && national.length === country.dial.length + country.len && national.startsWith(country.dial)) {
    national = national.slice(country.dial.length); // typed with the country code already
  }
  if (national.startsWith('0') && !['39'].includes(country.dial)) national = national.replace(/^0+/, '');

  if (country.len) {
    if (national.length !== country.len) {
      return { valid: false, error: `Numbers in ${country.name} have ${country.len} digits after +${country.dial}.` };
    }
  } else if (national.length < 4 || national.length > 13) {
    return { valid: false, error: 'That number looks too short or too long.' };
  }
  digits = country.dial + national;
  if (digits.length > 15) return { valid: false, error: 'That number is too long.' };
  return { valid: true, digits };
}
