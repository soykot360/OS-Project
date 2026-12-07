# Dashboard code

[সেটআপ গাইডের সদস্য ৫](../setup/README.md#dashboard-install) `index.html` ও `dns.js`-কে Ubuntu-র `/opt/campus-dns-dashboard/`-এ কপি করে। Dashboard-এর dropdown-এ শুধু মূল ল্যাব ডোমেইন `campus.test` আর `library.test` থাকে। প্রতিটিতে চারটি record type test করা যায়।

## [index.html](index.html)

| অংশ | কাজ |
|---|---|
| [লাইন ৮–৯০](index.html#L8-L90) | Layout, form, ফলাফলের table ও loading animation-এর CSS। |
| [লাইন ১০৬–১২৬](index.html#L106-L126) | মূল ডোমেইন, `A`, `AAAA`, `CNAME`, `MX`, DNSSEC checkbox ও **Run lookup**। |
| [লাইন ১২৮–১৬১](index.html#L128-L161) | Status, উত্তর, TTL, loading indicator এবং DNSSEC details। |
| [লাইন ১৬৪–১৮১](index.html#L164-L181) | DNS JavaScript load করে এবং form ও result element-গুলোর reference রাখে। |
| [লাইন ১৮৭–২২২](index.html#L187-L222) | DNS উত্তর থেকে result table তৈরি করে। |
| [লাইন ২২৪–২৬২](index.html#L224-L262) | একবার manual lookup চালায় এবং loading, ফল বা error দেখায়। |
| [লাইন ২৬৪–২৭৯](index.html#L264-L279) | Form submit পড়ে। `CNAME` নিলে নির্বাচিত ডোমেইনের `www` alias query করে। |
| [লাইন ২৮১–২৮৮](index.html#L281-L288) | DNS response copy button। |

## [dns.js](dns.js)

| অংশ | কাজ |
|---|---|
| [লাইন ১–২৬](dns.js#L1-L26) | Record type number ও DNS query encoder। DNSSEC checkbox চালু থাকলে query-তে DO bit যোগ হয়। |
| [লাইন ২৮–১০১](dns.js#L28-L101) | BIND-এর response header, compressed DNS name ও record value পড়ে। উত্তর ছাড়াও authority section-এর SOA, NS ও RRSIG পড়তে পারে। |
| [লাইন ১০৩–১৩৩](dns.js#L103-L133) | Answer, authority, additional ও status code আলাদা করে। |
| [লাইন ১৩৫](dns.js#L135) থেকে | `POST /dns-query` পাঠায়, BIND-এর ফল decode করে, তারপর dashboard-এর result তৈরি করে। |

Browser-এর request [Nginx site](../config/nginx/README.md) হয়ে BIND-এ যায়। `RRSIG received` দেখালে BIND signature পাঠিয়েছে। Public trust anchor দিয়ে signature যাচাই করতে [সদস্য ৪-এর delv command](../setup/README.md#dnssec) চালাও।
