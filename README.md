# Campus DNS Lab

Ubuntu-তে BIND 9 দিয়ে authoritative DNS server ও DNSSEC সেটআপের OS project। ল্যাবে `campus.test`, `library.test` এবং `192.0.2.0/24`-এর reverse zone আছে। Dashboard থেকে domain ও record type বেছে BIND-এর আসল DNS response দেখা যায়। Browser-এর DNS-over-HTTP request Nginx থেকে সরাসরি BIND-এ যায়।

- [Ubuntu-তে ধাপে ধাপে সম্পূর্ণ সেটআপ](setup/README.md)
- [LAN, VPN ও VPS কনফিগ](config/remote/README.md)
- [প্রতিটি DNS record type-এর কাজ ও ডেমো query](setup/records.md)
- [BIND config ও zone file-এর লাইন ধরে ব্যাখ্যা](config/bind/README.md)
- [Nginx config-এর লাইন ধরে ব্যাখ্যা](config/nginx/README.md)
- [Dashboard-এর HTML ও JavaScript-এর কোন অংশ কী করে](frontend/README.md)

Ubuntu-র বিদ্যমান BIND config-এ শুধু প্রয়োজনীয় লাইন edit করো। প্রজেক্টের জোন, settings ও Nginx site আলাদা ফাইল হিসেবে কপি হয়।

একই Ubuntu মেশিনে BIND UDP ও TCP port `53`-এ চলে। সেটআপ শেষে Nginx dashboard [127.0.0.1:8080](http://127.0.0.1:8080/)-এ খুলবে। সম্পূর্ণ গাইডে Ubuntu-তে নেওয়া স্ক্রিনশট, পাঁচ সদস্যের ডেমো এবং LAN বা VPS-এর ধাপ আছে।

## একটি lookup কীভাবে কাজ করে

```text
Browser (index.html + dns.js)
  → POST /dns-query → Nginx (127.0.0.1:8080)
  → BIND (127.0.0.1:8053) → চালু zone data
  ← DNS response ← Nginx ← BIND
```

Terminal-এর `dig` ও `delv` সরাসরি BIND-এর `53` port ব্যবহার করে। Dashboard-এ BIND-এর DNS record ও signature দেখা যায়। Trust anchor দিয়ে signature যাচাই করে `delv`।

## Repo-র ফোল্ডার

| ফোল্ডার | যা আছে |
|---|---|
| [setup/](setup/) | Ubuntu সেটআপ, যাচাই, ডেমো ও record reference |
| [config/bind/](config/bind/) | BIND settings, তিনটি zone file ও লাইন ধরে ব্যাখ্যা |
| [config/nginx/](config/nginx/) | Port `8080`-এর Nginx site config |
| [config/remote/](config/remote/) | LAN, VPN ও VPS-এর BIND এবং dashboard কনফিগের নমুনা |
| [frontend/](frontend/) | Browser dashboard ও DNS message পড়ার JavaScript |
| [docs/images/](docs/images/) | Ubuntu সেটআপ ও ডেমোর আসল স্ক্রিনশট |
