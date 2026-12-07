# Nginx config-এর লাইন ধরে ব্যাখ্যা

Repo-র [campus-dns-dashboard.conf](campus-dns-dashboard.conf) Ubuntu-তে `/etc/nginx/sites-available/campus-dns-dashboard` হিসেবে কপি হয়। `/etc/nginx/sites-enabled/campus-dns-dashboard` symlink দিয়ে site চালু হয়। নির্দিষ্ট copy ও enable command [সেটআপ গাইডের ধাপ ৭](../../setup/README.md#dashboard-install)-এ আছে।

| লাইন | Directive বা block | কাজ |
|---|---|---|
| [1](campus-dns-dashboard.conf#L1) | `server` | Dashboard site-এর config শুরু করে। |
| [৩](campus-dns-dashboard.conf#L3) | `listen 127.0.0.1:8080` | Dashboard-এর HTTP port `8080`। Loopback হওয়ায় একই মেশিন বা SSH tunnel দিয়ে খোলা যায়। |
| [৫–১০](campus-dns-dashboard.conf#L5-L10) | **Direct remote access** | Private interface ও অনুমোদিত client বসিয়ে চারটি directive একসঙ্গে uncomment করো। |
| [11](campus-dns-dashboard.conf#L11) | `server_name` | স্থানীয় IP ও `localhost` নাম এই site-এর সঙ্গে মেলায়। |
| [12](campus-dns-dashboard.conf#L12) | `root` | Dashboard-এর HTML ও JavaScript কোন ডিরেক্টরি থেকে পড়বে বলে। |
| [14](campus-dns-dashboard.conf#L14) | `add_header X-Content-Type-Options nosniff always` | Browser-কে response-এর ঘোষিত content type অনুসরণ করতে বলে। |
| [16–19](campus-dns-dashboard.conf#L16-L19) | `location = /` | মূল URL-এ `index.html` দেয়। ফাইল না পেলে HTTP `404`। `expires -1` browser-কে cached কপি আবার চেক করতে বলে। |
| [21–23](campus-dns-dashboard.conf#L21-L23) | `location = /dns.js` | Browser-কে DNS message তৈরি ও পড়ার JavaScript দেয়। |
| [26–27](campus-dns-dashboard.conf#L26-L27) | `location = /dns-query`, `limit_except POST` | এই path দিয়ে browser-এর binary DNS message গ্রহণ করে। এখানে `POST` method চালু। |
| [28](campus-dns-dashboard.conf#L28) | `client_max_body_size 4k` | DNS query request body সর্বোচ্চ ৪ KiB রাখে। |
| [29](campus-dns-dashboard.conf#L29) | `grpc_pass grpc://127.0.0.1:8053` | Nginx-এর HTTP/2 upstream ব্যবহার করে binary DNS message BIND listener-এ পাঠায়। BIND-এর [options ফাইলে](../bind/campus-dns.options.conf#L12) এই port চালু আছে। |
| [30](campus-dns-dashboard.conf#L30) | `grpc_read_timeout 5s` | BIND থেকে পরপর দুইটি read-এর মধ্যে সর্বোচ্চ ৫ সেকেন্ড অপেক্ষা করে। |
| [33–36](campus-dns-dashboard.conf#L33-L36) | শেষ `location /` ও `return 404` | অন্য path-এ `404` দেয় ও site block শেষ করে। |

Private LAN বা VPN থেকে সরাসরি dashboard খুলতে [একই ফাইলের remote block](../README.md#direct-dashboard) সক্রিয় করো। VPS-এ SSH tunnel দিয়েও এই site খোলা যায়।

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
