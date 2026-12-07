# Dashboard code

[সেটআপ গাইডের সদস্য ৫](../setup/README.md#dashboard-install) `index.html` ও `dns.js`-কে Ubuntu-র `/opt/campus-dns-dashboard/`-এ কপি করে। Dashboard একটাই ল্যাব ডোমেইন `campus.test` দেখায় এবং চারটি record type হাতে test করা যায়।

## [index.html](index.html)

| অংশ | কাজ |
|---|---|
| [লাইন ৮–৯০](index.html#L8-L90) | Layout, form, ফলাফলের table ও loading animation-এর CSS। |
| [লাইন ১০৬–১২৩](index.html#L106-L123) | মূল ডোমেইন, `A`, `AAAA`, `CNAME`, `MX`, DNSSEC checkbox ও **Run lookup**। |
| [লাইন ১২৫–১৫৮](index.html#L125-L158) | Status, উত্তর, TTL, loading indicator এবং DNSSEC details। |
| [লাইন ১৬১–১৭৭](index.html#L161-L177) | DNS JavaScript load করে এবং form ও result element-গুলোর reference রাখে। |
| [লাইন ১৮৩–২১৮](index.html#L183-L218) | DNS উত্তর থেকে result table তৈরি করে। |
| [লাইন ২২০–২৫৮](index.html#L220-L258) | একবার manual lookup চালায় এবং loading, ফল বা error দেখায়। |
| [লাইন ২৬০–২৭১](index.html#L260-L271) | Form submit পড়ে। `CNAME` নিলে alias `www.campus.test` query করে। |
| [লাইন ২৭৩–২৮০](index.html#L273-L280) | DNS response copy button। |

## [dns.js](dns.js)

| অংশ | কাজ |
|---|---|
| [লাইন ১–২৬](dns.js#L1-L26) | Record type number ও DNS query encoder। DNSSEC checkbox চালু থাকলে query-তে DO bit যোগ হয়। |
| [লাইন ২৮–১০১](dns.js#L28-L101) | BIND-এর response header, compressed DNS name ও record value পড়ে। উত্তর ছাড়াও authority section-এর SOA, NS ও RRSIG পড়তে পারে। |
| [লাইন ১০৩–১৩৩](dns.js#L103-L133) | Answer, authority, additional ও status code আলাদা করে। |
| [লাইন ১৩৫](dns.js#L135) থেকে | `POST /dns-query` পাঠায়, BIND-এর ফল decode করে, তারপর dashboard-এর result তৈরি করে। |

Browser-এর request [Nginx site](../config/nginx/README.md) হয়ে BIND-এ যায়। `RRSIG received` দেখালে BIND signature পাঠিয়েছে। Public trust anchor দিয়ে signature যাচাই করতে [সদস্য ৪-এর delv command](../setup/README.md#dnssec) চালাও।
