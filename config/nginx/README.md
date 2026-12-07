# Nginx config-এর ব্যাখ্যা

[Dashboard site config](campus-dns-dashboard.conf) চালু হয় `/etc/nginx/sites-available/campus-dns-dashboard` থেকে। `sites-enabled`-এর symlink বসানোর ধাপ [Dashboard setup](../../frontend/README.md#dashboard-install)-এ আছে।

| লাইন | কাজ |
|---|---|
| [১](campus-dns-dashboard.conf#L1) | DNS lookup-এর HTTP request rate client IP অনুযায়ী গোনে। |
| [৩–৫](campus-dns-dashboard.conf#L3-L5) | Site block। Public IPv4 traffic-এর dashboard port `8080`। |
| [৬](campus-dns-dashboard.conf#L6) | HTML ও JavaScript-এর directory। |
| [৮](campus-dns-dashboard.conf#L8) | Browser-কে ঘোষিত content type ব্যবহার করতে বলে। |
| [১০–১৩](campus-dns-dashboard.conf#L10-L13) | মূল URL-এ `index.html` পাঠায়। |
| [১৫–১৭](campus-dns-dashboard.conf#L15-L17) | Browser-এর `dns.js` পাঠায়। |
| [২০–২৪](campus-dns-dashboard.conf#L20-L24) | DNS endpoint-এ POST নেয়। Request body এবং lookup rate সীমিত করে। |
| [২৫–২৬](campus-dns-dashboard.conf#L25-L26) | DNS message একই server-এর BIND HTTP/2 endpoint `8053`-এ পাঠায়। |
| [২৯–৩২](campus-dns-dashboard.conf#L29-L32) | অন্য URL-এ `404`। |

Dashboard `8080`-এ এবং Terminal-এর DNS query BIND-এর UDP/TCP `53`-এ যায়। Nginx-এর upstream port `8053` server-এর ভেতরে থাকে। [Nginx request limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
