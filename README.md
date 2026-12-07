# Campus DNS Lab

Ubuntu 26.04 LTS বা 26.10-এ BIND 9 দিয়ে একটি public DNS server সেটআপের OS project। দুইটি মূল ল্যাব ডোমেইন `campus.test` ও `library.test`। ডেমোতে `A`, `AAAA`, `CNAME`, `MX` এবং DNSSEC signature যাচাই দেখানো হবে।

- [পাঁচ সদস্যের কাজ ও ধাপে ধাপে Ubuntu setup](setup/README.md)
- [Public server ও firewall config](config/README.md)
- [চারটি DNS record-এর কাজ ও test command](setup/records.md)
- [BIND config ও zone file](config/bind/README.md)
- [Dashboard setup ও HTML/JavaScript](frontend/README.md#dashboard-install) · [Nginx config](config/nginx/README.md)

## এই প্রজেক্টে কী শেখা হবে

| লক্ষ্য | যে কাজটি দেখাবে |
|---|---|
| DNS architecture | Client-এর query authoritative BIND কীভাবে পায় ও নিজের জোনের উত্তর দেয়। |
| Zone configuration | দুইটি জোন config-এ ঘোষণা, zone file ও SOA serial পরিবর্তন, তারপর reload। |
| Record management | `A`, `AAAA`, `CNAME` ও `MX` আলাদা করে query করা। |
| DNSSEC | BIND-এর signature, public trust anchor ও `delv` দিয়ে যাচাই। |

## কোন ফোল্ডারে কী আছে

| ফোল্ডার | কাজ |
|---|---|
| [setup/](setup/) | Ubuntu setup, পাঁচ সদস্যের ভাগ, পরীক্ষার কমান্ড ও record guide |
| [config/bind/](config/bind/) | BIND options, দুইটি root zone ও তাদের zone files |
| [config/nginx/](config/nginx/) | Dashboard site config |
| [frontend/](frontend/) | Browser dashboard ও DNS message পড়ার JavaScript |
| [docs/images/](docs/images/) | Ubuntu-তে নেওয়া ডেমোর স্ক্রিনশট |

সেটআপ শেষে অন্য মেশিনের browser থেকে server-এর public IPv4-র port `8080`-এ dashboard খোলো। Dropdown-এ মূল ডোমেইন বেছে lookup দাও। Browser-এর query Nginx হয়ে BIND-এ যায়। Terminal-এর `dig` ও `delv` সরাসরি BIND-এর port `53` ব্যবহার করে।
