// País según el código de llamada del número. Los nombres salen del sistema (Intl), en español
const CODIGOS = {
  1: 'US', 7: 'RU', 20: 'EG', 27: 'ZA', 30: 'GR', 31: 'NL', 32: 'BE', 33: 'FR', 34: 'ES', 36: 'HU', 39: 'IT', 40: 'RO', 41: 'CH', 43: 'AT',
  44: 'GB', 45: 'DK', 46: 'SE', 47: 'NO', 48: 'PL', 49: 'DE', 51: 'PE', 52: 'MX', 53: 'CU', 54: 'AR', 55: 'BR', 56: 'CL', 57: 'CO', 58: 'VE',
  60: 'MY', 61: 'AU', 62: 'ID', 63: 'PH', 64: 'NZ', 65: 'SG', 66: 'TH', 81: 'JP', 82: 'KR', 84: 'VN', 86: 'CN', 90: 'TR', 91: 'IN', 92: 'PK',
  93: 'AF', 94: 'LK', 95: 'MM', 98: 'IR', 211: 'SS', 212: 'MA', 213: 'DZ', 216: 'TN', 218: 'LY', 220: 'GM', 221: 'SN', 225: 'CI', 233: 'GH',
  234: 'NG', 237: 'CM', 240: 'GQ', 243: 'CD', 244: 'AO', 249: 'SD', 251: 'ET', 254: 'KE', 255: 'TZ', 256: 'UG', 260: 'ZM', 263: 'ZW',
  351: 'PT', 352: 'LU', 353: 'IE', 354: 'IS', 355: 'AL', 356: 'MT', 357: 'CY', 358: 'FI', 359: 'BG', 370: 'LT', 371: 'LV', 372: 'EE',
  373: 'MD', 374: 'AM', 375: 'BY', 376: 'AD', 377: 'MC', 380: 'UA', 381: 'RS', 382: 'ME', 385: 'HR', 386: 'SI', 387: 'BA', 389: 'MK',
  420: 'CZ', 421: 'SK', 423: 'LI', 501: 'BZ', 502: 'GT', 503: 'SV', 504: 'HN', 505: 'NI', 506: 'CR', 507: 'PA', 509: 'HT', 591: 'BO',
  592: 'GY', 593: 'EC', 595: 'PY', 597: 'SR', 598: 'UY', 852: 'HK', 880: 'BD', 886: 'TW', 961: 'LB', 962: 'JO', 963: 'SY', 964: 'IQ',
  965: 'KW', 966: 'SA', 967: 'YE', 968: 'OM', 970: 'PS', 971: 'AE', 972: 'IL', 973: 'BH', 974: 'QA', 976: 'MN', 977: 'NP', 992: 'TJ',
  993: 'TM', 994: 'AZ', 995: 'GE', 996: 'KG', 998: 'UZ'
}
// Del +1 son también varios países del Caribe
const CARIBE = { 809: 'DO', 829: 'DO', 849: 'DO', 787: 'PR', 939: 'PR', 876: 'JM', 868: 'TT' }
const CANADA = new Set([204, 226, 236, 249, 250, 289, 306, 343, 365, 403, 416, 418, 431, 437, 438, 450, 506, 514, 519, 548, 579, 581, 587, 604, 613, 639, 647, 672, 705, 709, 778, 780, 782, 807, 819, 825, 867, 873, 902, 905])

const nombres = (() => { try { return new Intl.DisplayNames(['es'], { type: 'region' }) } catch { return undefined } })()
const bandera = iso => String.fromCodePoint(...[...iso].map(l => 0x1f1a5 + l.charCodeAt(0)))

// paisDe('573001234567') -> { iso: 'CO', nombre: 'Colombia', bandera: '🇨🇴', codigo: '57' }
export function paisDe(numero) {
  if (!numero) return undefined
  let codigo = [3, 2, 1].map(n => numero.slice(0, n)).find(c => CODIGOS[c])
  if (!codigo) return undefined
  let iso = CODIGOS[codigo]
  if (codigo === '1') {
    const area = Number(numero.slice(1, 4))
    iso = CARIBE[area] ?? (CANADA.has(area) ? 'CA' : 'US')
  }
  return { iso, codigo, bandera: bandera(iso), nombre: nombres?.of(iso) ?? iso }
}

// +57 300 ••• ••67: se ve de dónde es, pero no el número completo
export function telefonoOculto(numero, completo = false) {
  const pais = paisDe(numero)
  const codigo = pais?.codigo ?? ''
  const resto = numero.slice(codigo.length)
  if (completo) return `+${codigo} ${resto.replace(/(\d{3})(?=\d)/g, '$1 ')}`.trim()
  return `+${codigo} ${resto.slice(0, 3)} ••• ••${resto.slice(-2)}`
}
