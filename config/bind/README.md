# BIND ফাইলগুলোর লাইন ধরে ব্যাখ্যা

এই গাইডে Campus DNS Lab-এর config ও zone file ব্যাখ্যা করা হয়েছে। Forward zone দুটি `campus.test` ও `library.test`। Reverse zone `2.0.192.in-addr.arpa`। `named.conf.options` সার্ভার কীভাবে চলবে তা ঠিক করে, `named.conf.local` জোন ও DNSSEC সেট করে, আর `db.campus.test` জোনের রেকর্ড রাখে। লাইন নম্বরগুলো repo-তে থাকা মূল ফাইলের।

## `named.conf.options` — সার্ভারের সাধারণ সেটিংস

Ubuntu-তে ফাইলটি `/etc/bind/named.conf.options`-এ বসে। এটি BIND কোন ঠিকানায় শুনবে, কার query নেবে এবং recursive lookup করবে কি না তা নির্ধারণ করে। [BIND 9 Configuration Reference](https://bind9.readthedocs.io/en/v9.18.41/reference.html)

| লাইন | ফাইলে যা আছে | কী কাজ করে |
|---|---|---|
| ১ | `options {` | পুরো BIND সার্ভারে প্রযোজ্য সেটিংসের ব্লক শুরু করে। |
| ২ | `directory "/var/cache/bind";` | BIND-এর working directory সেট করে। Relative path ব্যবহার করলে BIND এই ডিরেক্টরি থেকে সেটি খোঁজে। |
| ৩ | `listen-on { 127.0.0.1; };` | BIND কেবল IPv4 loopback `127.0.0.1`-এ query শোনে। আলাদা port দেওয়া হয়নি বলে সাধারণ DNS port `53` ব্যবহার হয়। |
| ৪ | `listen-on port 8053 tls none http default { 127.0.0.1; };` | Loopback port `8053`-এ BIND-এর DNS-over-HTTP listener চালায়। Nginx dashboard এই listener-এ wire message পাঠায়। |
| ৫ | `listen-on-v6 { none; };` | IPv6 ঠিকানায় DNS query শোনা বন্ধ করে। IPv4 দিয়ে করা query-তে `AAAA` রেকর্ড পাওয়া যায়। |
| ৬ | `allow-query { 127.0.0.1; };` | `127.0.0.1` থেকে আসা DNS query অনুমোদন করে। ৩ নম্বর লাইন কোথায় শুনবে তা বলে। এই লাইন বলে কার query গ্রহণ করবে। |
| ৭ | `allow-transfer { none; };` | অন্য DNS সার্ভারে পুরো জোন বা জোনের পরিবর্তন কপি করার zone transfer বন্ধ করে। |
| ৮ | `recursion no;` | Client-এর হয়ে অন্য সার্ভার ঘুরে DNS উত্তর খোঁজার কাজ বন্ধ করে। এই ল্যাবে BIND `campus.test` জোনের authoritative উত্তর দেয়। |
| ৯ | `dnssec-validation no;` | BIND-এর resolver-এ DNSSEC validation বন্ধ রাখে। জোন signing চলে `named.conf.local`-এর policy দিয়ে, আর ডেমোতে signature যাচাই করে `delv`। |
| ১০ | `};` | `options` ব্লক শেষ করে। |

## `named.conf.local` — forward ও reverse জোন এবং DNSSEC

Ubuntu-তে ফাইলটি `/etc/bind/named.conf.local`-এ বসে। এটি BIND-কে বলে জোনের মূল রেকর্ড ও signing key কোথায় থাকবে এবং কীভাবে জোন সাইন হবে। [BIND 9 DNSSEC Guide](https://bind9.readthedocs.io/en/v9.18.41/dnssec-guide.html)

| লাইন | ফাইলে যা আছে | কী কাজ করে |
|---|---|---|
| ১ | `zone "campus.test" {` | `campus.test` জোনের সেটিংসের ব্লক শুরু করে। |
| ২ | `type primary;` | এই BIND-কে জোনের primary সার্ভার করে। এটি লোকাল zone file থেকে মূল রেকর্ড পড়ে। |
| ৩ | `file "/var/lib/bind/campus-dns/db.campus.test";` | চালু জোনের unsigned source file-এর পথ বলে। ডেমোতে IP বদলাতে এই ফাইলটিই edit করা হয়। |
| ৪ | `key-directory "/var/lib/bind/campus-dns";` | BIND এই ডিরেক্টরিতে জোনের DNSSEC key খোঁজে এবং policy অনুযায়ী তৈরি করা key রাখে। |
| ৫ | `dnssec-policy default;` | BIND-এর built-in policy দিয়ে DNSSEC key তৈরি ও পরিচালনা করে এবং জোনের রেকর্ড সাইন করে। |
| ৬ | `inline-signing yes;` | BIND-কে source zone থেকে আলাদা signed কপি বজায় রাখতে বলে। Signed কপিটি `db.campus.test.signed` হিসেবে লেখা হয়। |
| ৭ | `notify no;` | জোন পরিবর্তন হলে অন্য সার্ভারে DNS `NOTIFY` বার্তা পাঠানো বন্ধ রাখে। এই ল্যাবে শুধু primary সার্ভার আছে। |
| ৮ | `};` | `campus.test`-এর `zone` ব্লক শেষ করে। |
| ৯ | ফাঁকা লাইন | পরের জোনের ব্লক চোখে আলাদা করে। |
| ১০–১৭ | `zone "2.0.192.in-addr.arpa" { … };` | ১–৮ নম্বর লাইনের একই primary, key ও signing সেটিংস reverse IPv4 জোনে প্রয়োগ করে। ১২ নম্বর লাইন `db.192.0.2` থেকে রেকর্ড পড়ে। |
| ১৮ | ফাঁকা লাইন | পরের জোনের ব্লক চোখে আলাদা করে। |
| ১৯–২৬ | `zone "library.test" { … };` | একই authoritative ও signing সেটিংস দিয়ে `library.test` চালায়। ২১ নম্বর লাইন `db.library.test` থেকে রেকর্ড পড়ে। |

## `db.campus.test` — জোনের DNS রেকর্ড

Repo-তে এটি শুরুর zone file। Ubuntu-তে চালু কপি থাকে `/var/lib/bind/campus-dns/db.campus.test`-এ। `@` মানে জোনের মূল নাম `campus.test.` এবং `IN` মানে Internet DNS class। নামের শেষে `.` থাকলে সেটি পূর্ণ DNS নাম। `;`-এর পরের লেখা comment। [BIND 9 Zone File Guide](https://bind9.readthedocs.io/en/v9.18.41/chapter3.html)

| লাইন | ফাইলে যা আছে | কী কাজ করে |
|---|---|---|
| ১ | `$ORIGIN campus.test.` | জোনের base name সেট করে। এরপর `portal`-এর মতো ছোট নাম `portal.campus.test.` হিসেবে পড়া হয়। |
| ২ | `$TTL 60` | আলাদা TTL দেওয়া হয়নি এমন রেকর্ডের default TTL ৬০ সেকেন্ড করে। TTL বলে উত্তর কতক্ষণ cache-এ রাখা যায়। |
| ৩ | `@ IN SOA ns1.campus.test. hostmaster.campus.test. (` | জোনের `SOA` রেকর্ড শুরু করে। `ns1.campus.test.` হলো primary name server এবং `hostmaster.campus.test.` বোঝায় `hostmaster@campus.test` যোগাযোগের ঠিকানা। `(` দিয়ে SOA-র মানগুলো পরের লাইনে লেখা যায়। |
| ৪ | `1 ; serial: increase after edits` | জোনের শুরুর serial `1`। রেকর্ড বদলালে এই সংখ্যা বাড়াও, যাতে জোনের নতুন সংস্করণ বোঝা যায়। |
| ৫ | `3600 ; refresh` | Secondary DNS থাকলে প্রতি ৩৬০০ সেকেন্ড বা ১ ঘণ্টা পর primary-তে নতুন serial আছে কি না চেক করে। |
| ৬ | `600 ; retry` | Secondary-এর refresh চেক ব্যর্থ হলে ৬০০ সেকেন্ড বা ১০ মিনিট পর আবার চেষ্টা করে। |
| ৭ | `604800 ; expire` | টানা ৬০৪৮০০ সেকেন্ড বা ৭ দিন সফলভাবে refresh করতে না পারলে secondary তার পুরোনো কপি থেকে authoritative উত্তর দেওয়া বন্ধ করে। |
| ৮ | `60 ) ; negative cache TTL` | নাম বা চাওয়া রেকর্ড নেই এমন উত্তর কতক্ষণ cache করা যাবে তার SOA `MINIMUM` মান ৬০ সেকেন্ড দেয়। এই জোনের SOA TTL-ও ৬০ সেকেন্ড, তাই negative cache TTL এখানে ৬০ সেকেন্ড। `)` দিয়ে SOA শেষ হয়। |
| ৯ | ফাঁকা লাইন | SOA ও পরের রেকর্ডগুলো চোখে আলাদা করে। |
| ১০ | `@ IN NS ns1.campus.test.` | `campus.test.` জোনের authoritative name server হিসেবে `ns1.campus.test.` ঘোষণা করে। |
| ১১ | `@ IN MX 10 mail.campus.test.` | `campus.test.`-এর mail server হিসেবে `mail.campus.test.` ঘোষণা করে। `10` হলো preference। একাধিক MX থাকলে কম সংখ্যাকে আগে চেষ্টা করা হয়। |
| ১২ | `ns1 IN A 127.0.0.1` | `ns1.campus.test.`-কে এই মেশিনের IPv4 loopback ঠিকানায় নির্দেশ করে। |
| ১৩ | `portal IN A 192.0.2.10` | `portal.campus.test.`-এর IPv4 ঠিকানা দেয়। লাইভ ডেমোতে এই মানটি `192.0.2.11` করা হয়। |
| ১৪ | `portal IN AAAA 2001:db8::10` | `portal.campus.test.`-এর IPv6 ঠিকানা দেয়। |
| ১৫ | `www IN CNAME portal.campus.test.` | `www.campus.test.`-কে `portal.campus.test.`-এর alias করে। |
| ১৬ | `mail IN A 192.0.2.20` | ১১ নম্বর লাইনে যে `mail.campus.test.`-কে MX target বলা হয়েছে, তার IPv4 ঠিকানা দেয়। |
| ১৭ | `@ IN TXT "Campus DNS Lab"` | `campus.test`-এর TXT উত্তর দেয়। |
| ১৮ | `@ IN CAA 0 issue ";"` | ল্যাব জোনের certificate issuance নিষিদ্ধ করার একটি CAA উদাহরণ। |
| ১৯ | `_sip._tcp IN SRV 10 5 5060 portal.campus.test.` | SIP over TCP-এর উদাহরণ। Priority `10`, weight `5`, service port `5060`, target `portal.campus.test.`। |

৫–৭ নম্বর লাইনের SOA timer-গুলো secondary সার্ভারের জন্য। Negative caching-এর নিয়ম অনুযায়ী উত্তর কতক্ষণ cache হবে তা SOA TTL এবং `MINIMUM`-এর মধ্যে ছোট মান দিয়ে নির্ধারিত হয়। [RFC 2308](https://datatracker.ietf.org/doc/html/rfc2308)

## `db.library.test` — দ্বিতীয় forward জোন

Ubuntu-তে চালু কপি `/var/lib/bind/campus-dns/db.library.test`।

| লাইন | ফাইলে যা আছে | কী কাজ করে |
|---|---|---|
| [১](db.library.test#L1) | `$ORIGIN library.test.` | ছোট নামের শেষে `library.test.` যোগ করে। |
| [২](db.library.test#L2) | `$TTL 60` | রেকর্ডের default TTL ৬০ সেকেন্ড করে। |
| [৩](db.library.test#L3) | `@ IN SOA ns1.campus.test. hostmaster.library.test. (` | জোনের primary server ও `hostmaster@library.test` যোগাযোগের ঠিকানা ঘোষণা করে। |
| [৪](db.library.test#L4) | `1 3600 600 604800 60 )` | SOA serial এবং refresh, retry, expire ও negative cache-এর মান রাখে। রেকর্ড বদলালে এই লাইনের প্রথম সংখ্যাটি বাড়াও। |
| [৫](db.library.test#L5) | `@ IN NS ns1.campus.test.` | জোনের authoritative name server বলে। |
| [৬](db.library.test#L6) | `@ IN TXT "Library DNS Lab"` | জোনের মূল নামের TXT উত্তর দেয়। |
| [৭](db.library.test#L7) | `catalog IN A 192.0.2.30` | `catalog.library.test.`-এর IPv4 ঠিকানা। |
| [৮](db.library.test#L8) | `catalog IN AAAA 2001:db8::30` | `catalog.library.test.`-এর IPv6 ঠিকানা। |
| [৯](db.library.test#L9) | `www IN CNAME catalog.library.test.` | `www.library.test.`-কে catalog-এর alias করে। |

## `db.192.0.2` — IPv4 reverse জোন

Ubuntu-তে চালু কপি `/var/lib/bind/campus-dns/db.192.0.2`।

| লাইন | ফাইলে যা আছে | কী কাজ করে |
|---|---|---|
| [১](db.192.0.2#L1) | `$ORIGIN 2.0.192.in-addr.arpa.` | `192.0.2.0/24`-এর reverse জোন। যেমন record name `30` থেকে `30.2.0.192.in-addr.arpa.` হয়। |
| [২](db.192.0.2#L2) | `$TTL 60` | রেকর্ডের default TTL ৬০ সেকেন্ড করে। |
| [৩](db.192.0.2#L3) | `@ IN SOA ns1.campus.test. hostmaster.campus.test. (` | Reverse জোনের primary name server ও যোগাযোগের ঠিকানা ঘোষণা করে। |
| [৪](db.192.0.2#L4) | `1` | SOA serial। Reverse record বদলালে এই সংখ্যা বাড়াও। |
| [৫](db.192.0.2#L5) | `3600` | Secondary server-এর refresh interval। |
| [৬](db.192.0.2#L6) | `600` | Secondary server refresh-এ ব্যর্থ হলে আবার চেষ্টা করার interval। |
| [৭](db.192.0.2#L7) | `604800` | Refresh ব্যর্থ হতে থাকলে secondary কতক্ষণ পুরোনো জোন ধরে রাখতে পারবে। |
| [৮](db.192.0.2#L8) | `60 )` | Negative cache TTL-এর SOA মান এবং SOA block-এর শেষ। |
| [৯](db.192.0.2#L9) | ফাঁকা লাইন | SOA ও বাকি রেকর্ড আলাদা করে। |
| [১০](db.192.0.2#L10) | `@ IN NS ns1.campus.test.` | Reverse জোনের authoritative name server। |
| [১১](db.192.0.2#L11) | `10 IN PTR portal.campus.test.` | `192.0.2.10` থেকে portal-এর নাম দেয়। |
| [১২](db.192.0.2#L12) | `20 IN PTR mail.campus.test.` | `192.0.2.20` থেকে mail server-এর নাম দেয়। |
| [১৩](db.192.0.2#L13) | `30 IN PTR catalog.library.test.` | `192.0.2.30` থেকে library catalog-এর নাম দেয়। |

Reverse lookup ও dashboard-এর sample query একসঙ্গে দেখতে [রেকর্ড গাইড](../../setup/records.md) খোলো। [BIND zone file guide](https://bind9.readthedocs.io/en/v9.18.27/chapter3.html)

## রেকর্ডের পরিবর্তন কীভাবে চালু হয়

- Repo-তে `db.*` ফাইলগুলো প্রথম সেটআপের জন্য। চলমান ডেমোর data থাকে Ubuntu-র `/var/lib/bind/campus-dns/`-এ।
- যে zone file বদলাবে, সেই ফাইলের SOA serial এক বাড়াও। `sudo named-checkconf -z` সফল হলে সংশ্লিষ্ট জোনে `sudo rndc reload campus.test` বা `sudo rndc reload library.test` চালাও। Reverse zone-এর নাম `2.0.192.in-addr.arpa`।
- `dig` বা browser-এ নতুন value দেখো। DNSSEC-এর signed কপি BIND তৈরি করে। `delv`-এর trust file ও যাচাইয়ের কমান্ড [সেটআপ গাইডে](../../setup/README.md#dnssec) আছে।

## নেটওয়ার্ক মোডে কোন লাইন বদলায়

Repo-র ফাইলগুলো লোকাল ডিফল্ট রাখে। LAN বা VPS-এ client থেকে query নিতে হলে সার্ভারে বসানো কপির শুধু নিচের লাইনগুলো বদলাও। পুরো ধাপ, firewall ও client টেস্ট আছে [সেটআপ গাইড](../../setup/README.md)-এর **নেটওয়ার্ক মোড** অংশে। টেবিলের IP উদাহরণ মাত্র।

| ফাইল ও লাইন | লোকাল ডিফল্ট | নেটওয়ার্ক মোডে | উদাহরণ |
|---|---|---|---|
| `named.conf.options` লাইন ৩ | `listen-on { 127.0.0.1; };` | `listen-on { 127.0.0.1; LISTEN_IP; };` | `listen-on { 127.0.0.1; 192.168.1.50; };` |
| `named.conf.options` লাইন ৬ | `allow-query { 127.0.0.1; };` | `allow-query { 127.0.0.1; CLIENT_IP; };` | `allow-query { 127.0.0.1; 192.168.1.60; };` |
| `db.campus.test` লাইন ৪ | `1 ; serial: increase after edits` | আগের serial-এর চেয়ে এক বেশি | `2 ; serial: increase after edits` |
| `db.campus.test` লাইন ১২ | `ns1 IN A 127.0.0.1` | `ns1 IN A SERVER_IP` | `ns1 IN A 192.168.1.50` |

`LISTEN_IP` হলো সার্ভারের নিজের interface-এর ঠিকানা, যেখানে BIND শোনে। `SERVER_IP` হলো client যে ঠিকানায় query পাঠায়। LAN ও VPN-এ দুটো একই। কিছু cloud VPS-এ public IP মেশিনের ভেতরে দেখা যায় না, তখন `LISTEN_IP` হয় private ঠিকানা আর `SERVER_IP` হয় public ঠিকানা। `CLIENT_IP` একটি IP বা `192.168.1.0/24`-এর মতো subnet হতে পারে। চালু সার্ভারে `named.conf.options` বদলের পরে `sudo named-checkconf -z` ও `sudo rndc reconfig` দাও। `db.campus.test` বদলের পরে serial বাড়িয়ে `sudo named-checkconf -z` ও `sudo rndc reload campus.test` দাও।

`listen-on` ও `allow-query` দুটোতেই `127.0.0.1` থাকে, তাই সার্ভারের লোকাল ডেমোও চলতে থাকে। `recursion no;` ও `allow-transfer { none; };` বদলায় না, তাই নেটওয়ার্ক থেকেও অন্য ডোমেইনের query-তে `REFUSED` এবং zone transfer-এ `Transfer failed.` আসে। `allow-query`-র বাইরের client-এর query BIND `REFUSED` করে, আর firewall আগেই সেই packet আটকে দেয়। `portal`, `www`, `MX` ও `mail`-এর রেকর্ড উদাহরণ হিসেবে যেমন আছে তেমনই থাকে।
