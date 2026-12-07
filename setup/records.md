# চারটি DNS record

ল্যাবের মূল জোন `campus.test` ও `library.test`। Dashboard-এ মূল জোন ও চারটি type-এর একটি বেছে **Run lookup** চাপো। অন্য মেশিনের Terminal থেকে একই query চালাও। উদাহরণের `203.0.113.10` server-এর public IPv4 দিয়ে বদলাও।

| Type | কী কাজ করে | Query | ফল |
|---|---|---|---|
| `A` | IPv4 ঠিকানা দেয়। | `campus.test.` বা `library.test.` | Zone file-এ বসানো public IPv4 |
| `AAAA` | IPv6 ঠিকানা দেয়। | `campus.test.` বা `library.test.` | `2001:db8::10` বা `2001:db8::30` |
| `CNAME` | একটি alias-কে আসল domain name-এ পাঠায়। | `www.campus.test.` বা `www.library.test.` | নিজের মূল ডোমেইন |
| `MX` | Incoming mail কোন host-এ যাবে জানায়। কম priority সংখ্যা আগে নেওয়া হয়। | `campus.test.` বা `library.test.` | `10 mail.campus.test.` বা `10 mail.library.test.` |

```bash
SERVER_IP=203.0.113.10
dig @"$SERVER_IP" campus.test. A +short
dig @"$SERVER_IP" campus.test. AAAA +short
dig @"$SERVER_IP" www.campus.test. CNAME +short
dig @"$SERVER_IP" campus.test. MX +short
```

`library.test` পরীক্ষা করতে এই চারটি কমান্ডে `campus.test`-এর জায়গায় `library.test` বসাও।

BIND-এর zone file-এ `SOA` জোনের তথ্য ও serial রাখে। `NS` authoritative name server জানায়। `ns1` এবং `mail`-এর `A` রেকর্ড সেই দুই host-এর ঠিকানা দেয়। DNSSEC চালু থাকায় BIND signature ও key records নিজেই প্রকাশ করে। [Zone file guide](../config/bind/README.md) · [IANA DNS record types](https://www.iana.org/assignments/dns-parameters/dns-parameters.xhtml#dns-parameters-4)
