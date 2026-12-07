# Nginx config-এর লাইন ধরে ব্যাখ্যা

Repo-র [campus-dns-dashboard.conf](campus-dns-dashboard.conf) Ubuntu-তে `/etc/nginx/sites-available/campus-dns-dashboard` হিসেবে কপি হয়। `/etc/nginx/sites-enabled/campus-dns-dashboard` symlink দিয়ে site চালু হয়। নির্দিষ্ট copy ও enable command [সেটআপ গাইডের ধাপ ৭](../../setup/README.md#dashboard-install)-এ আছে।

| লাইন | Directive বা block | কাজ |
|---|---|---|
| [১](campus-dns-dashboard.conf#L1) | `server` | Dashboard site-এর config শুরু করে। |
| [২](campus-dns-dashboard.conf#L2) | `listen 127.0.0.1:8080` | Dashboard-এর HTTP port `8080`। Loopback হওয়ায় একই মেশিন বা SSH tunnel দিয়ে খোলা যায়। |
| [৩](campus-dns-dashboard.conf#L3) | `server_name` | স্থানীয় IP ও `localhost` নাম এই site-এর সঙ্গে মেলায়। |
| [৪](campus-dns-dashboard.conf#L4) | `root` | Dashboard-এর HTML ও JavaScript কোন ডিরেক্টরি থেকে পড়বে বলে। |
| [৬](campus-dns-dashboard.conf#L6) | `add_header X-Content-Type-Options nosniff always` | Browser-কে response-এর ঘোষিত content type অনুসরণ করতে বলে। |
| [৮–১১](campus-dns-dashboard.conf#L8-L11) | `location = /` | মূল URL-এ `index.html` দেয়। ফাইল না পেলে HTTP `404`। `expires -1` browser-কে cached কপি আবার চেক করতে বলে। |
| [১৩–১৫](campus-dns-dashboard.conf#L13-L15) | `location = /dns.js` | Browser-কে DNS message তৈরি ও পড়ার JavaScript দেয়। |
| [১৮–১৯](campus-dns-dashboard.conf#L18-L19) | `location = /dns-query`, `limit_except POST` | এই path দিয়ে browser-এর binary DNS message গ্রহণ করে। এখানে `POST` method চালু। |
| [২০](campus-dns-dashboard.conf#L20) | `client_max_body_size 4k` | DNS query request body সর্বোচ্চ ৪ KiB রাখে। |
| [২১](campus-dns-dashboard.conf#L21) | `grpc_pass grpc://127.0.0.1:8053` | Nginx-এর HTTP/2 upstream ব্যবহার করে binary DNS message BIND listener-এ পাঠায়। BIND-এর [options ফাইলে](../bind/campus-dns.options.conf#L2) এই port চালু আছে। |
| [২২](campus-dns-dashboard.conf#L22) | `grpc_read_timeout 5s` | BIND থেকে পরপর দুইটি read-এর মধ্যে সর্বোচ্চ ৫ সেকেন্ড অপেক্ষা করে। |
| [২৫–২৮](campus-dns-dashboard.conf#L25-L28) | শেষ `location /` ও `return 404` | অন্য path-এ `404` দেয় ও site block শেষ করে। |

Private LAN বা VPN থেকে সরাসরি dashboard খুলতে [remote Nginx snippet](../remote/README.md#direct-dashboard) যোগ করো। VPS-এ SSH tunnel দিয়েও এই site খোলা যায়।

## কোন port কোথায়

| Port | ব্যবহার |
|---|---|
| `8080` | Browser থেকে Nginx dashboard এবং DNS endpoint। |
| `8053` | Nginx থেকে BIND-এর loopback HTTP/2 listener। |
| `53` (UDP বা TCP) | Terminal-এর `dig` বা `delv` থেকে সরাসরি BIND-এর DNS listener। |

Dashboard খুলেও lookup-এ `502` এলে BIND-এর `8053` listener চেক করো। Nginx config বদলালে প্রথমে syntax যাচাই করে reload দাও।

```bash
systemctl is-active named nginx
dig @127.0.0.1 -p 8053 +http-plain catalog.library.test. A +short
sudo nginx -t
```

`dig`-এ `192.0.2.30` এলে BIND-এর HTTP listener উত্তর দিচ্ছে। Config test সফল হলে `sudo systemctl reload nginx` চালাও।
