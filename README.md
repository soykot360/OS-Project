# Campus DNS Lab

Ubuntu-তে BIND 9 দিয়ে একটি DNS server সেটআপের OS project। একটাই ল্যাব জোন `campus.test`। ডেমোতে `A`, `AAAA`, `CNAME`, `MX` এবং DNSSEC signature যাচাই দেখানো হবে।

- [পাঁচ সদস্যের কাজ ও ধাপে ধাপে Ubuntu setup](setup/README.md)
- [Local ও Public config](config/README.md)
- [চারটি DNS record-এর কাজ ও test command](setup/records.md)
- [BIND config ও zone file](config/bind/README.md)
- [Nginx ও dashboard code](config/nginx/README.md) · [HTML ও JavaScript](frontend/README.md)

## এই প্রজেক্টে কী শেখা হবে

| লক্ষ্য | যে কাজটি দেখাবে |
|---|---|
| DNS architecture | Client-এর query authoritative BIND কীভাবে পায় ও নিজের জোনের উত্তর দেয়। |
| Zone configuration | `campus.test` জোনটি config-এ ঘোষণা, zone file ও SOA serial পরিবর্তন, তারপর reload। |
| Record management | `A`, `AAAA`, `CNAME` ও `MX` আলাদা করে query করা। |
| DNSSEC | BIND-এর signature, public trust anchor ও `delv` দিয়ে যাচাই। |

## কোন ফোল্ডারে কী আছে

| ফোল্ডার | কাজ |
|---|---|
| [setup/](setup/) | Ubuntu setup, পাঁচ সদস্যের ভাগ, পরীক্ষার কমান্ড ও record guide |
| [config/bind/](config/bind/) | BIND options, এক জোনের config এবং zone file |
| [config/nginx/](config/nginx/) | Dashboard site config |
| [frontend/](frontend/) | Browser dashboard ও DNS message পড়ার JavaScript |
| [docs/images/](docs/images/) | Ubuntu-তে নেওয়া ডেমোর স্ক্রিনশট |

লোকাল সেটআপ শেষে [127.0.0.1:8080](http://127.0.0.1:8080/) থেকে হাতে lookup করা যাবে। Browser-এর query Nginx হয়ে BIND-এ যায়। Terminal-এর `dig` ও `delv` সরাসরি BIND-এর port `53` ব্যবহার করে।
