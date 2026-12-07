# Nginx config-এর ব্যাখ্যা

[Dashboard site config](campus-dns-dashboard.conf) চালু হয় `/etc/nginx/sites-available/campus-dns-dashboard` থেকে। `sites-enabled`-এর symlink বসানোর ধাপ [সদস্য ৫-এর setup](../../setup/README.md#dashboard-install)-এ আছে।

| লাইন | কাজ |
|---|---|
| [১](campus-dns-dashboard.conf#L1) | DNS lookup-এর HTTP request rate client IP অনুযায়ী গোনে। |
| [৩–৫](campus-dns-dashboard.conf#L3-L5) | Site block ও local listener `127.0.0.1:8080`। |
| [৭–৮](campus-dns-dashboard.conf#L7-L8) | Public listener। Interface IP বসিয়ে এই লাইন uncomment করো। [মোড বদলানোর ধাপ](../README.md#public-mode) |
| [৯–১০](campus-dns-dashboard.conf#L9-L10) | Site-এর নাম ও HTML/JavaScript-এর directory। |
| [১২](campus-dns-dashboard.conf#L12) | Browser-কে ঘোষিত content type ব্যবহার করতে বলে। |
| [১৪–১৭](campus-dns-dashboard.conf#L14-L17) | মূল URL-এ `index.html` পাঠায়। |
| [১৯–২১](campus-dns-dashboard.conf#L19-L21) | Browser-এর `dns.js` পাঠায়। |
| [২৪–২৮](campus-dns-dashboard.conf#L24-L28) | DNS endpoint-এ POST নেয়। Request body এবং lookup rate সীমিত করে। |
| [২৯–৩০](campus-dns-dashboard.conf#L29-L30) | DNS message BIND-এর loopback HTTP/2 endpoint `127.0.0.1:8053`-এ পাঠায়। |
| [৩৩–৩৬](campus-dns-dashboard.conf#L33-L36) | অন্য URL-এ `404`। |

Dashboard `8080`-এ এবং Terminal-এর DNS query BIND-এর UDP/TCP `53`-এ যায়। Nginx-এর upstream port `8053` server-এর ভেতরে থাকে। [Nginx request limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
