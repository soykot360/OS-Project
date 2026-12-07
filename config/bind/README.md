# BIND ফাইলের ব্যাখ্যা

এই ল্যাবের authoritative জোন `campus.test`। [সেটআপ গাইডের সদস্য ২](../../setup/README.md#bind-config)-এর ধাপ ধরে ফাইল বসাও। Ubuntu-র বিদ্যমান দুইটি ফাইলে শুধু নির্দিষ্ট লাইন বদলাতে হয়।

| Ubuntu-র ফাইল | কী edit হবে |
|---|---|
| `/etc/bind/named.conf.options` | `options` block-এর ভেতরে `dnssec-validation no;`, `listen-on-v6 { none; };` আর `include "/etc/bind/campus-dns.options.conf";`। `delv` আলাদাভাবে signature যাচাই করে। IPv4 সংযোগ দিয়েও `AAAA` record query করা যায়। |
| `/etc/bind/named.conf.local` | ফাইলের শেষে `include "/etc/bind/campus-dns.zones.conf";`। |

## [campus-dns.options.conf](campus-dns.options.conf)

চালু কপি `/etc/bind/campus-dns.options.conf`।

| লাইন | কাজ |
|---|---|
| [১–৩](campus-dns.options.conf#L1-L3) | **Local** mode। Port `53` শুধু localhost-এ শোনে ও localhost থেকে query নেয়। |
| [৫–৮](campus-dns.options.conf#L5-L8) | **Public** mode। Server interface-এ port `53` যোগ করে এবং সব client-কে নিজের জোনের query করতে দেয়। Local-এর দুইটি লাইন comment করে Public-এর দুইটি লাইন চালু করতে হয়। |
| [১০–১১](campus-dns.options.conf#L10-L11) | BIND-এর loopback DNS-over-HTTP endpoint `8053`। Nginx এই ঠিকানায় query পাঠায়। |
| [১২](campus-dns.options.conf#L12) | Zone transfer বন্ধ। |
| [১৩](campus-dns.options.conf#L13) | Recursion বন্ধ। BIND নিজের configured জোনের authoritative উত্তর দেয়। |
| [১৪](campus-dns.options.conf#L14) | একই রকম অতিরিক্ত UDP response সীমিত করে। [ISC BIND response rate limiting](https://bind9.readthedocs.io/en/v9.18.30/reference.html) |

## [campus-dns.zones.conf](campus-dns.zones.conf)

চালু কপি `/etc/bind/campus-dns.zones.conf`।

| লাইন | কাজ |
|---|---|
| [১](campus-dns.zones.conf#L1) | `campus.test`-এর zone block শুরু। |
| [২](campus-dns.zones.conf#L2) | BIND এই জোনের primary server। |
| [৩](campus-dns.zones.conf#L3) | সার্ভারে যে source zone file পড়বে তার path। |
| [৪](campus-dns.zones.conf#L4) | DNSSEC keys-এর directory। |
| [৫](campus-dns.zones.conf#L5) | BIND-এর built-in DNSSEC signing policy। |
| [৬](campus-dns.zones.conf#L6) | BIND source file থেকে আলাদা signed copy রাখে। |
| [৭](campus-dns.zones.conf#L7) | Secondary-কে পরিবর্তনের notification পাঠানো বন্ধ। |
| [৮](campus-dns.zones.conf#L8) | Zone block শেষ। |

## [db.campus.test](db.campus.test)

চালু কপি `/var/lib/bind/campus-dns/db.campus.test`। `@` মানে জোনের মূল নাম, `IN` মানে Internet DNS class এবং নামের শেষে dot থাকলে সেটি পূর্ণ DNS নাম।

| লাইন | কাজ |
|---|---|
| [১](db.campus.test#L1) | `$ORIGIN` ছোট নামের শেষে `campus.test.` যোগ করে। |
| [২](db.campus.test#L2) | Default TTL ৬০ সেকেন্ড। |
| [৩](db.campus.test#L3) | `SOA`-তে primary name server ও contact। |
| [৪](db.campus.test#L4) | SOA serial। রেকর্ড edit করার পর এক বাড়াও। |
| [৫–৮](db.campus.test#L5-L8) | SOA-এর refresh, retry, expire ও negative cache সময়। |
| [১০](db.campus.test#L10) | `NS` দিয়ে জোনের authoritative server ঘোষণা। |
| [১১](db.campus.test#L11) | `campus.test`-এর IPv4 `A` রেকর্ড। |
| [১২](db.campus.test#L12) | `campus.test`-এর IPv6 `AAAA` রেকর্ড। |
| [১৩](db.campus.test#L13) | `campus.test`-এর mail server ও `MX` priority। |
| [১৪](db.campus.test#L14) | `www.campus.test`-কে `campus.test`-এর alias করে। |
| [১৫](db.campus.test#L15) | `ns1`-এর local IPv4। Public ডেমোতে client-এর ব্যবহারযোগ্য server IPv4 বসাতে পারো। |
| [১৬](db.campus.test#L16) | `MX`-এ বলা mail host-এর IPv4। |

রেকর্ড বদলানোর পরে `sudo named-checkconf -z` এবং `sudo rndc reload campus.test` চালাও। [চারটি query](../../setup/records.md) দিয়ে নতুন ফল দেখো। [DNSSEC যাচাই](../../setup/README.md#dnssec) trust anchor দিয়ে হয়।
