# Dashboard-এর কোড কী করে

[Ubuntu সেটআপ গাইড](../setup/README.md) অনুযায়ী BIND ও Nginx চালু হলে browser থেকে domain ও record type বেছে lookup করা যায়। এই ফোল্ডারের দুইটি runtime ফাইল সরাসরি Ubuntu-তে কপি হয়।

| ফাইল | কাজ | Ubuntu-তে চালু কপি |
|---|---|---|
| [index.html](index.html) | পেজ, CSS, lookup form, loading animation ও ফলাফলের টেবিল | `/opt/campus-dns-dashboard/index.html` |
| [dns.js](dns.js) | DNS query বানায়, BIND-এ পাঠায় এবং DNS response পড়ে | `/opt/campus-dns-dashboard/dns.js` |

## Run lookup চাপলে

1. [Form submit handler](index.html#L330) থেকে নাম, record type এবং DNSSEC checkbox-এর মান নেওয়া হয়। যেমন `catalog.library.test`, `A`।
2. [encodeQuery](dns.js#L24) নাম ও type-কে DNS message-এ লিখে। `A`-এর type নম্বর `1`। **Request DNSSEC records** চালু থাকলে DNS message-এ DO bit যোগ হয়।
3. [lookupBind](dns.js#L167) browser থেকে `POST /dns-query` পাঠায়। Request ও response-এর media type `application/dns-message`।
4. [Nginx config](../config/nginx/README.md) browser-এর request loopback port `8053`-এ BIND-এর কাছে পৌঁছে দেয়। BIND তার চালু zone data দেখে response বানায়।
5. [decodeReply](dns.js#L37) response-এর status, records, TTL ও value পড়ে। [renderResult](index.html#L239) পেজে উত্তর লেখে। এই উদাহরণে `A` রেকর্ডের value `192.0.2.30`।

## `index.html`-এর কোন অংশ কোথায়

| কোড | কাজ |
|---|---|
| [লাইন ৮–৯৬](index.html#L8-L96) | CSS। পেজের layout, form, table, mobile layout এবং loading animation। `prefers-reduced-motion` চালু থাকলে animation কমানো হয়। |
| [লাইন ৯৯–১১১](index.html#L99-L111) | পেজের header, title ও lookup section-এর শুরু। |
| [লাইন ১১২–১৬৯](index.html#L112-L169) | Domain ও record type dropdown, custom name এবং numeric type field, DNSSEC ও auto-refresh checkbox। |
| [লাইন ১৭০–১৭৭](index.html#L170-L177) | Quick lookup button। `data-domain` ও `data-type` থেকে form ভরে একই lookup চালায়। |
| [লাইন ১৭৯–২১৩](index.html#L179-L213) | Status, server, query time, answer count, loading indicator, result table এবং DNSSEC details। |
| [লাইন ২১৫–২৩২](index.html#L215-L232) | `dns.js` load করে এবং form ও result element-গুলোর reference রাখে। |
| [লাইন ২৩৪–২৭৪](index.html#L234-L274) | `showMessage` ও `renderResult` status এবং answer row দেখায়। DNS values `textContent` দিয়ে লেখা হয়। |
| [লাইন ২৭৬–৩২৮](index.html#L276-L328) | `lookup` loading state দেখায়, নতুন manual lookup এলে আগের request থামায় এবং success বা error-এর পর form আবার সক্রিয় করে। |
| [লাইন ৩৩০–৩৫৫](index.html#L330-L355) | Submit handler ও dropdown বদলালে custom field দেখানোর নিয়ম। |
| [লাইন ৩৫৭–৩৭৮](index.html#L357-L378) | Auto-refresh, preset ও copy button। Auto-refresh চালু থাকলে খোলা পেজে শেষ পাঠানো query প্রতি ৫ সেকেন্ডে আবার যায়। |

## `dns.js`-এর কোন অংশ কোথায়

| কোড | কাজ |
|---|---|
| [লাইন ১–১২](dns.js#L1-L12) | DNS type ও type number-এর তালিকা, status নাম এবং text encoder ও decoder। [রেকর্ড গাইডে](../setup/records.md) প্রত্যেক type-এর কাজ আছে। |
| [লাইন ১৪–২২](dns.js#L14-L22) | `queryName` domain spelling যাচাই করে, uppercase অক্ষর ছোট করে এবং শেষের dot সরায়। |
| [লাইন ২৪–৩৫](dns.js#L24-L35) | `encodeQuery` header, question ও DNSSEC চাওয়ার option তৈরি করে। `Custom TYPE number` দিয়ে IANA নম্বর ব্যবহার করা যায়। |
| [লাইন ৩৭–৭০](dns.js#L37-L70) | `decodeReply` response header দেখে। ভেতরের `readName` label ও DNS compression pointer পড়ে পূর্ণ নাম বের করে। |
| [লাইন ৭২–১৩৩](dns.js#L72-L133) | `valueFor` উত্তরকে record type অনুযায়ী পড়ে। যেমন `A`-এর চার byte থেকে IPv4, `MX` থেকে priority ও mail host। আলাদা formatter নেই এমন type-এর value hex-এ আসে। |
| [লাইন ১৩৫–১৬৫](dns.js#L135-L165) | Answer, authority ও additional sections পড়ে। Header ও EDNS data থেকে status code এবং authoritative flag বের করে। |
| [লাইন ১৬৭–১৯৪](dns.js#L167-L194) | `lookupBind` request পাঠায়, HTTP response type চেক করে, DNS message decode করে এবং UI-তে দেখানোর data তৈরি করে। |

## কী পরিবর্তন করতে কোন ফাইল খুলবে

| কাজ | যেখানে পরিবর্তন করবে | তারপর যা করবে |
|---|---|---|
| পেজের লেখা, রং বা layout বদলানো | [index.html](index.html) | সেটআপ গাইডের ধাপ ৭ অনুযায়ী HTML কপি করে browser reload করো। |
| Dropdown-এ আগে থেকেই থাকা একটি DNS নাম দেখানো | [index.html-এর domain list](index.html#L114-L129) | নতুন `option` বসাও। আগে **Enter a custom domain** দিয়ে সেই নাম query করে দেখতে পারো। |
| নতুন host বা IP যোগ করা | [BIND zone file](../config/bind/README.md) | সংশ্লিষ্ট চালু zone file পরিবর্তন করে SOA serial বাড়াও, `named-checkconf -z` ও `rndc reload` চালাও। Browser-এ নতুন lookup করো। |
| কোনো record value-এর দেখানোর format বদলানো | [dns.js-এর valueFor](dns.js#L72) | ধাপ ৭ অনুযায়ী JavaScript কপি করে একই type-এর query চালাও। |
| Dashboard port বা BIND-এর upstream ঠিকানা বদলানো | [Nginx config](../config/nginx/README.md) এবং প্রয়োজনে [BIND options](../config/bind/campus-dns.options.conf) | দুই পাশের upstream port মিলিয়ে `sudo nginx -t` এবং ধাপ ৮-এর checks চালাও। |

Browser-এ `RRSIG received` মানে BIND signature ফেরত দিয়েছে। Signature trust anchor দিয়ে যাচাই করতে [সেটআপ গাইডের DNSSEC ধাপ](../setup/README.md#dnssec) অনুযায়ী `delv` চালাও।
