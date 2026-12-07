// Encode DNS queries and read BIND's binary HTTP responses (RFC 1035 and RFC 8484).
const DNS_TYPES = {
  A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, HINFO: 13, MX: 15, TXT: 16, RP: 17,
  AAAA: 28, LOC: 29, SRV: 33, NAPTR: 35, CERT: 37, DNAME: 39, DS: 43, SSHFP: 44,
  IPSECKEY: 45, RRSIG: 46, NSEC: 47, DNSKEY: 48, DHCID: 49, NSEC3: 50, NSEC3PARAM: 51,
  TLSA: 52, SMIMEA: 53, OPENPGPKEY: 61, CSYNC: 62, ZONEMD: 63, SVCB: 64, HTTPS: 65,
  CDNSKEY: 60, CDS: 59, URI: 256, CAA: 257,
};
const DNS_NAMES = Object.fromEntries(Object.entries(DNS_TYPES).map(([name, code]) => [code, name]));
const DNS_STATUSES = ['NOERROR', 'FORMERR', 'SERVFAIL', 'NXDOMAIN', 'NOTIMP', 'REFUSED'];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function queryName(input, type) {
  const name = input.trim().replace(/\.$/, '').toLowerCase();
  if (type === 'PTR') {
    const parts = name.split('.');
    if (parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) < 256)) {
      return `${parts.map(Number).reverse().join('.')}.in-addr.arpa`;
    }
    if (name.includes(':')) {
      const address = new URL(`http://[${name}]/`).hostname.slice(1, -1);
      const [start, end] = address.split('::');
      const left = start ? start.split(':') : [];
      const right = end ? end.split(':') : [];
      const blocks = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
      return `${blocks.map(block => block.padStart(4, '0')).join('').split('').reverse().join('.')}.ip6.arpa`;
    }
  }
  if (!name || name.length > 253 || !name.split('.').every(label => /^[a-z0-9_-]{1,63}$/.test(label))) {
    throw new Error('Enter a valid DNS name from the lab.');
  }
  return name;
}

function encodeQuery(input, type, dnssec) {
  const match = /^TYPE(\d{1,5})$/.exec(type);
  const code = match ? Number(match[1]) : DNS_TYPES[type];
  if (!Number.isInteger(code) || code < 1 || code > 65534 || [41, 249, 250, 251, 252, 253, 254, 255].includes(code)) {
    throw new Error('Choose a DNS record type or enter its IANA type number.');
  }
  const name = queryName(input, DNS_NAMES[code] || type);
  const question = name.split('.').flatMap(label => [label.length, ...encoder.encode(label)]);
  const header = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, Number(dnssec)];
  const opt = dnssec ? [0, 0, 41, 4, 208, 0, 0, 128, 0, 0, 0] : [];
  return Uint8Array.from([...header, ...question, 0, code >> 8, code & 255, 0, 1, ...opt]);
}

function decodeReply(buffer) {
  const bytes = new Uint8Array(buffer);
  const data = new DataView(buffer);
  const u16 = index => data.getUint16(index);
  const u32 = index => data.getUint32(index);
  const hex = value => [...value].map(byte => byte.toString(16).padStart(2, '0')).join('');
  const base64 = value => btoa(String.fromCharCode(...value));
  const text = (start, end) => decoder.decode(bytes.subarray(start, end));
  const typeName = value => DNS_NAMES[value] || `TYPE${value}`;
  if (bytes.length < 12 || (u16(2) & 0x8000) === 0 || u16(0) !== 0 || u16(4) !== 1) {
    throw new Error('BIND returned an invalid DNS message.');
  }

  function readName(start) {
    const labels = [];
    const visited = new Set();
    let index = start;
    let next;
    while (index < bytes.length && !visited.has(index)) {
      visited.add(index);
      const length = bytes[index++];
      if (length === 0) return { name: labels.length ? `${labels.join('.')}.` : '.', next: next ?? index };
      if ((length & 0xc0) === 0xc0 && index < bytes.length) {
        next ??= index + 1;
        index = ((length & 63) << 8) | bytes[index];
      } else if (length < 64 && index + length <= bytes.length) {
        labels.push(text(index, index + length));
        index += length;
      } else {
        break;
      }
    }
    throw new Error('BIND returned a malformed DNS name.');
  }

  function valueFor(type, start, end) {
    const part = bytes.subarray(start, end);
    const names = index => readName(index).name;
    switch (type) {
      case 'A': return part.join('.');
      case 'AAAA': {
        const blocks = Array.from({ length: 8 }, (_, i) => u16(start + i * 2).toString(16));
        let bestStart = -1;
        let bestLength = 1;
        for (let i = 0; i < blocks.length;) {
          if (blocks[i] !== '0') { i++; continue; }
          const start = i;
          while (blocks[i] === '0') i++;
          if (i - start > bestLength) {
            bestStart = start;
            bestLength = i - start;
          }
        }
        return bestStart < 0 ? blocks.join(':')
          : `${blocks.slice(0, bestStart).join(':')}::${blocks.slice(bestStart + bestLength).join(':')}`;
      }
      case 'NS': case 'CNAME': case 'PTR': case 'DNAME': return names(start);
      case 'MX': return `${u16(start)} ${names(start + 2)}`;
      case 'SRV': return `${u16(start)} ${u16(start + 2)} ${u16(start + 4)} ${names(start + 6)}`;
      case 'SOA': {
        const primary = readName(start);
        const contact = readName(primary.next);
        const numbers = Array.from({ length: 5 }, (_, i) => u32(contact.next + i * 4));
        return [primary.name, contact.name, ...numbers].join(' ');
      }
      case 'TXT': case 'HINFO': {
        const pieces = [];
        for (let i = start; i < end;) {
          const length = bytes[i++];
          if (i + length > end) throw new Error('Invalid DNS character string.');
          pieces.push(JSON.stringify(text(i, i + length)));
          i += length;
        }
        return pieces.join(' ');
      }
      case 'CAA': {
        const tagEnd = start + 2 + bytes[start + 1];
        return `${bytes[start]} ${text(start + 2, tagEnd)} ${JSON.stringify(text(tagEnd, end))}`;
      }
      case 'DNSKEY': case 'CDNSKEY':
        return `${u16(start)} ${bytes[start + 2]} ${bytes[start + 3]} ${base64(part.subarray(4))}`;
      case 'DS': case 'CDS':
        return `${u16(start)} ${bytes[start + 2]} ${bytes[start + 3]} ${hex(part.subarray(4))}`;
      case 'RRSIG': {
        const signer = readName(start + 18);
        const utc = seconds => new Date(seconds * 1000).toISOString().replace(/\D/g, '').slice(0, 14);
        return [typeName(u16(start)), bytes[start + 2], bytes[start + 3], u32(start + 4),
          utc(u32(start + 8)), utc(u32(start + 12)), u16(start + 16), signer.name,
          base64(bytes.subarray(signer.next, end))].join(' ');
      }
      case 'SSHFP': return `${bytes[start]} ${bytes[start + 1]} ${hex(part.subarray(2))}`;
      case 'TLSA': case 'SMIMEA':
        return `${bytes[start]} ${bytes[start + 1]} ${bytes[start + 2]} ${hex(part.subarray(3))}`;
      case 'URI': return `${u16(start)} ${u16(start + 2)} ${JSON.stringify(text(start + 4, end))}`;
      default: return `\\# ${part.length} ${hex(part)}`;
    }
  }

  const question = readName(12);
  let cursor = question.next + 4;
  let extendedCode = 0;
  function records(count) {
    const result = [];
    for (let i = 0; i < count; i++) {
      const { name, next } = readName(cursor);
      const code = u16(next);
      const ttl = u32(next + 4);
      const start = next + 10;
      cursor = start + u16(next + 8);
      if (cursor > bytes.length) throw new Error('BIND returned an incomplete DNS record.');
      if (code === 41) {
        extendedCode = ttl >>> 24;
      } else {
        const type = typeName(code);
        result.push({ name, ttl, type, value: valueFor(type, start, cursor) });
      }
    }
    return result;
  }
  const answer = records(u16(6));
  const authority = records(u16(8));
  const additional = records(u16(10));
  const flags = u16(2);
  const statusCode = (extendedCode << 4) | (flags & 15);
  return {
    answer, authority, additional, authoritative: Boolean(flags & 0x400),
    status: DNS_STATUSES[statusCode] || `RCODE${statusCode}`, truncated: Boolean(flags & 0x200),
  };
}

async function lookupBind(filters, signal) {
  const domain = filters.get('name');
  const type = filters.get('type');
  const dnssec = filters.get('dnssec') === 'yes';
  const started = performance.now();
  const response = await fetch('/dns-query', {
    method: 'POST', body: encodeQuery(domain, type, dnssec), signal, cache: 'no-store',
    headers: { 'Content-Type': 'application/dns-message', Accept: 'application/dns-message' },
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('application/dns-message')) {
    throw new Error(`BIND's DNS endpoint is unavailable (HTTP ${response.status}).`);
  }
  const reply = decodeReply(await response.arrayBuffer());
  const sections = [['ANSWER', reply.answer], ['AUTHORITY', reply.authority], ['ADDITIONAL', reply.additional]];
  const line = entry => `${entry.name}\t${entry.ttl}\tIN\t${entry.type}\t${entry.value}`;
  const signatures = [...reply.answer, ...reply.authority].filter(entry => entry.type === 'RRSIG');
  return {
    domain, type, status: reply.status, truncated: reply.truncated, answers: reply.answer,
    server: 'BIND 9', query_ms: Math.round(performance.now() - started),
    raw: [`;; Status: ${reply.status} · Authoritative: ${reply.authoritative ? 'yes' : 'no'}`,
      ...sections.flatMap(([title, entries]) => entries.length ? ['', `;; ${title}`, ...entries.map(line)] : []),
    ].join('\n'),
    dnssec: dnssec && {
      status: signatures.length ? 'RRSIG received' : 'No RRSIG in response',
      raw: [...signatures.map(line), '', 'Verify the signature with delv and the lab trust anchor.'].join('\n').trim(),
    },
  };
}
