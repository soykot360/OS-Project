# DNS record type ও কাজ

Dashboard-এর **Domain name** ও **Record type** থেকে নিচের নমুনাগুলো বেছে **Run lookup** চাপো। প্রথম টেবিলের রেকর্ডগুলো সরাসরি ল্যাবের zone file-এ আছে।

## ল্যাবে থাকা রেকর্ড

| Type | কী কাজ করে | ডেমোতে যে নাম ও উত্তর দেখাবে |
|---|---|---|
| `A` | Host-এর IPv4 ঠিকানা দেয়। | `portal.campus.test` → `192.0.2.10` |
| `AAAA` | Host-এর IPv6 ঠিকানা দেয়। | `catalog.library.test` → `2001:db8::30` |
| `CNAME` | একটি alias-কে আসল DNS নামে পাঠায়। | `www.library.test` → `catalog.library.test.` |
| `MX` | ডোমেইনের incoming mail server ও priority জানায়। ছোট priority আগে চেষ্টা করা হয়। | `campus.test` → `10 mail.campus.test.` |
| `NS` | জোনের authoritative name server জানায়। | `library.test` → `ns1.campus.test.` |
| `SOA` | জোনের primary server, contact, serial এবং refresh ও expiry সময় রাখে। | `campus.test` → `ns1.campus.test.`, `hostmaster.campus.test.` ও serial |
| `TXT` | সাধারণ text বা service verification-এর তথ্য রাখে। | `library.test` → `"Library DNS Lab"` |
| `SRV` | নির্দিষ্ট service-এর host, port, priority ও weight জানায়। | `_sip._tcp.campus.test` → `10 5 5060 portal.campus.test.` |
| `CAA` | কোন certificate authority ডোমেইনের certificate ইস্যু করতে পারবে জানায়। | `campus.test` → `0 issue ";"`, যা issuance নিষিদ্ধ করে |

## Terminal-এ reverse lookup

`PTR` IP থেকে host name দেয়। Ubuntu Terminal-এ চালাও। উত্তর `catalog.library.test.` আসবে।

```bash
dig @127.0.0.1 -x 192.0.2.30 +short
```

## DNSSEC রেকর্ড

| Type | কী কাজ করে |
|---|---|
| `DNSKEY` | Signature যাচাইয়ের public key প্রকাশ করে। `campus.test` বা `library.test` দিয়ে দেখো। |
| `RRSIG` | একই name ও type-এর DNS record set-এর digital signature রাখে। `portal.campus.test`-এর `A` query-তে **Request DNSSEC records** চালিয়ে raw output-এ দেখো। |
| `NSEC` | পরের নাম ও বর্তমান নামের type list দিয়ে প্রমাণ করে কোনো নাম বা রেকর্ড নেই। |
| `NSEC3` | DNS নামের hash ব্যবহার করে নাম বা রেকর্ড না থাকার প্রমাণ দেয়। |
| `NSEC3PARAM` | জোনের NSEC3 chain তৈরির parameter রাখে। |
| `DS` | Parent zone-এ child zone-এর DNSKEY-এর digest রাখে। |
| `CDS` | Child zone থেকে parent-কে প্রস্তাবিত DS data জানায়। |
| `CDNSKEY` | Child zone থেকে parent-কে DS তৈরির জন্য প্রস্তাবিত public DNSKEY জানায়। |

ল্যাবের trust anchor স্থানীয় মেশিনে বসানো হয়। Signature যাচাই করে Terminal-এ `fully validated` দেখাতে [সেটআপের DNSSEC ধাপ](README.md#dnssec) অনুসরণ করো। Server-এর signing policy এবং parent delegation অনুযায়ী DNSSEC type-গুলোর উত্তর বদলায়।

## অন্য যে রেকর্ডগুলো query করা যায়

| Type | কী কাজ করে |
|---|---|
| `CERT` | Digital certificate বা certificate revocation list প্রকাশ করে। |
| `CSYNC` | Child zone-এর কোন delegation record parent zone-এ sync করা দরকার জানায়। |
| `DHCID` | DHCP client-এর পরিচয়ের digest রাখে, যাতে dynamic DNS update-এ নাম নিয়ে দ্বন্দ্ব সামলানো যায়। |
| `DNAME` | একটি DNS নামের নিচের নামগুলোকে অন্য subtree-তে নির্দেশ করে। |
| `HINFO` | Host-এর CPU ও operating system-এর বিবরণ দেয়। |
| `HTTPS` | HTTPS endpoint-এর বিকল্প ঠিকানা ও connection parameter জানায়। |
| `IPSECKEY` | IPsec-এর public key ও প্রয়োজনে gateway প্রকাশ করে। |
| `LOC` | Latitude, longitude ও altitude দিয়ে ভৌগোলিক অবস্থান জানায়। |
| `NAPTR` | নাম বদলানোর নিয়ম ও service discovery-এর পরের lookup জানায়। |
| `OPENPGPKEY` | ইমেইল ঠিকানার জন্য OpenPGP public key প্রকাশ করে। |
| `RP` | ডোমেইনের দায়িত্বপ্রাপ্ত ব্যক্তির mailbox ও সংশ্লিষ্ট TXT নাম জানায়। |
| `SMIMEA` | ইমেইল পরিচয়ের সঙ্গে S/MIME certificate বা key-এর সম্পর্ক প্রকাশ করে। |
| `SSHFP` | SSH server-এর host key fingerprint প্রকাশ করে। |
| `SVCB` | কোনো service-এর target ও connection parameter প্রকাশ করে। |
| `TLSA` | TLS service-এর certificate বা key-কে DNS নাম ও port-এর সঙ্গে যুক্ত করে। |
| `URI` | একটি DNS নামের সঙ্গে এক বা একাধিক URI, priority ও weight যুক্ত করে। |
| `ZONEMD` | Zone data-এর digest প্রকাশ করে, যাতে zone content যাচাই করা যায়। |

**Custom TYPE number** থেকে `257` দিয়ে `campus.test` lookup করলে `CAA`-এর উত্তর দেখতে পাবে। অন্য type-এর নম্বর IANA তালিকায় দেখো। [IANA DNS RR TYPE registry](https://www.iana.org/assignments/dns-parameters/dns-parameters.xhtml#dns-parameters-4)

## Query status, transport ও port

- `NOERROR` ও ০ answer দেখালে নামটি থাকতে পারে কিন্তু চাওয়া type-এর রেকর্ড সেখানে নেই। যেমন `portal.campus.test`-এ `SSHFP` lookup।
- `NXDOMAIN` মানে authoritative server জানিয়েছে নামটি জোনে নেই। যেমন `missing.campus.test`।
- `REFUSED` মানে server query নিতে অস্বীকার করেছে। লোকাল ডেমোতে BIND শুধু নিজের configured zone-এর authoritative উত্তর দেয়।
- সাধারণ lookup-এ **UDP 53** দিয়ে শুরু করো। বড় বা truncated response এবং TCP connectivity যাচাইয়ের জন্য **TCP 53** বেছে নাও। নিচের `dig` কমান্ডে দুটো transport পরীক্ষা করা যায়। [RFC 7766](https://www.rfc-editor.org/rfc/rfc7766)
- Browser **HTTP 8080**-এ DNS message পাঠায়। Nginx সেটি BIND-এর loopback **8053**-এ পৌঁছে দেয়। `SRV` উত্তরের `5060` হলো ঘোষিত SIP service-এর port।

```bash
dig @127.0.0.1 library.test. TXT +notcp +short
dig @127.0.0.1 library.test. TXT +tcp +short
```

BIND কিছু কম ব্যবহৃত type ফেরালে dashboard সেই record-এর raw hex value দেখায়। পূর্ণ DNS text format দেখতে Terminal-এ `dig` দিয়ে একই query চালাও।
