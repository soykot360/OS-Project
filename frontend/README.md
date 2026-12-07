# Dashboard-এর কোড কী করে

[Ubuntu সেটআপ গাইড](../setup/README.md) অনুযায়ী BIND ও Nginx চালু হলে browser থেকে domain ও record type বেছে lookup করা যায়। এই ফোল্ডারের দুইটি runtime ফাইল সরাসরি Ubuntu-তে কপি হয়।

| ফাইল | কাজ | Ubuntu-তে চালু কপি |
|---|---|---|
| [index.html](index.html) | পেজ, CSS, lookup form, loading animation ও ফলাফলের টেবিল | `/opt/campus-dns-dashboard/index.html` |
| [dns.js](dns.js) | DNS query বানায়, BIND-এ পাঠায় এবং DNS response পড়ে | `/opt/campus-dns-dashboard/dns.js` |

## Run lookup চাপলে

1. [Form submit handler](index.html#L337) থেকে নাম, record type এবং DNSSEC checkbox-এর মান নেওয়া হয়। যেমন `catalog.library.test`, `A`।
2. [encodeQuery](dns.js#L36) নাম ও type-কে DNS message-এ লিখে। `A`-এর type নম্বর `1`। **Request DNSSEC records** চালু থাকলে DNS message-এ DO bit যোগ হয়।
3. [lookupBind](dns.js#L179) browser থেকে `POST /dns-query` পাঠায়। Request ও response-এর media type `application/dns-message`।
4. [Nginx config](../config/nginx/README.md) browser-এর request loopback port `8053`-এ BIND-এর কাছে পৌঁছে দেয়। BIND তার চালু zone data দেখে response বানায়।
5. [decodeReply](dns.js#L49) response-এর status, records, TTL ও value পড়ে। [renderResult](index.html#L246) পেজে উত্তর লেখে। এই উদাহরণে `A` রেকর্ডের value `192.0.2.30`।

## `index.html`-এর কোন অংশ কোথায়

| কোড | কাজ |
|---|---|
| [লাইন ৮–৯৬](index.html#L8-L96) | CSS। পেজের layout, form, table, mobile layout এবং loading animation। `prefers-reduced-motion` চালু থাকলে animation কমানো হয়। |
| [লাইন ৯৯–১১১](index.html#L99-L111) | পেজের header, title ও lookup section-এর শুরু। |
| [লাইন ১১২–১৭৫](index.html#L112-L175) | Domain ও record type dropdown, custom name এবং numeric type field, DNSSEC ও auto-refresh checkbox। `data-reverse` দেওয়া IP বেছে নিলে type `PTR` হয়। |
| [লাইন ১৭৬–১৮৪](index.html#L176-L184) | Quick lookup button। `data-domain` ও `data-type` থেকে form ভরে একই lookup চালায়। |
| [লাইন ১৮৬–২২০](index.html#L186-L220) | Status, server, query time, answer count, loading indicator, result table এবং DNSSEC details। |
| [লাইন ২২২–২৩৯](index.html#L222-L239) | `dns.js` load করে এবং form ও result element-গুলোর reference রাখে। |
| [লাইন ২৪১–২৮১](index.html#L241-L281) | `showMessage` ও `renderResult` status এবং answer row দেখায়। DNS values `textContent` দিয়ে লেখা হয়। |
| [লাইন ২৮৩–৩৩৫](index.html#L283-L335) | `lookup` loading state দেখায়, নতুন manual lookup এলে আগের request থামায় এবং success বা error-এর পর form আবার সক্রিয় করে। |
| [লাইন ৩৩৭–৩৬৬](index.html#L337-L366) | Submit handler ও dropdown বদলালে custom field দেখানোর নিয়ম। |
| [লাইন ৩৬৮–৩৮৯](index.html#L368-L389) | Auto-refresh, preset ও copy button। Auto-refresh চালু থাকলে খোলা পেজে শেষ পাঠানো query প্রতি ৫ সেকেন্ডে আবার যায়। |

## `dns.js`-এর কোন অংশ কোথায়

| কোড | কাজ |
|---|---|
| [লাইন ১–১২](dns.js#L1-L12) | DNS type ও type number-এর তালিকা, status নাম এবং text encoder ও decoder। [রেকর্ড গাইডে](../setup/records.md) প্রত্যেক type-এর কাজ আছে। |
| [লাইন ১৪–৩৪](dns.js#L14-L34) | `queryName` input স্বাভাবিক করে। `PTR` lookup-এ IPv4-কে `in-addr.arpa` এবং IPv6-কে `ip6.arpa` নামে রূপান্তর করে। |
| [লাইন ৩৬–৪৭](dns.js#L36-L47) | `encodeQuery` header, question ও DNSSEC চাওয়ার option তৈরি করে। `Custom TYPE number` দিয়ে IANA নম্বর ব্যবহার করা যায়। |
| [লাইন ৪৯–৮২](dns.js#L49-L82) | `decodeReply` response header দেখে। ভেতরের `readName` label ও DNS compression pointer পড়ে পূর্ণ নাম বের করে। |
| [লাইন ৮৪–১৪৫](dns.js#L84-L145) | `valueFor` উত্তরকে record type অনুযায়ী পড়ে। যেমন `A`-এর চার byte থেকে IPv4, `MX` থেকে priority ও mail host। আলাদা formatter নেই এমন type-এর value hex-এ আসে। |
| [লাইন ১৪৭–১৭৭](dns.js#L147-L177) | Answer, authority ও additional sections পড়ে। Header ও EDNS data থেকে status code এবং authoritative flag বের করে। |
| [লাইন ১৭৯–২০৬](dns.js#L179-L206) | `lookupBind` request পাঠায়, HTTP response type চেক করে, DNS message decode করে এবং UI-তে দেখানোর data তৈরি করে। |

## কী পরিবর্তন করতে কোন ফাইল খুলবে

| কাজ | যেখানে পরিবর্তন করবে | তারপর যা করবে |
|---|---|---|
| পেজের লেখা, রং বা layout বদলানো | [index.html](index.html) | সেটআপ গাইডের ধাপ ৭ অনুযায়ী HTML কপি করে browser reload করো। |
| Dropdown-এ আগে থেকেই থাকা একটি DNS নাম দেখানো | [index.html-এর domain list](index.html#L114-L135) | নতুন `option` বসাও। আগে **Enter a custom domain or IP** দিয়ে সেই নাম query করে দেখতে পারো। |
| নতুন host বা IP যোগ করা | [BIND zone file](../config/bind/README.md) | সংশ্লিষ্ট চালু zone file পরিবর্তন করে SOA serial বাড়াও, `named-checkconf -z` ও `rndc reload` চালাও। Browser-এ নতুন lookup করো। |
| কোনো record value-এর দেখানোর format বদলানো | [dns.js-এর valueFor](dns.js#L84) | ধাপ ৭ অনুযায়ী JavaScript কপি করে একই type-এর query চালাও। |
| Dashboard port বা BIND-এর upstream ঠিকানা বদলানো | [Nginx config](../config/nginx/README.md) এবং প্রয়োজনে [BIND options](../config/bind/campus-dns.options.conf) | দুই পাশের upstream port মিলিয়ে `sudo nginx -t` এবং ধাপ ৮-এর checks চালাও। |

Browser-এ `RRSIG received` মানে BIND signature ফেরত দিয়েছে। Signature trust anchor দিয়ে যাচাই করতে [সেটআপ গাইডের DNSSEC ধাপ](../setup/README.md#dnssec) অনুযায়ী `delv` চালাও।
