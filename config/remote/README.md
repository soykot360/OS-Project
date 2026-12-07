# LAN, VPN ও VPS-এর কনফিগ

Ubuntu server-এ প্রথমে [মূল সেটআপের ধাপ ১–৮](../../setup/README.md) শেষ করো। তারপর নিজের পরিবেশ অনুযায়ী নিচের উপায় বেছে নাও।

| পরিবেশ | দূরের মেশিন থেকে DNS | দূরের browser থেকে dashboard |
|---|---|---|
| একই LAN বা private VPN | অনুমোদিত client থেকে server-এর private IP-তে UDP/TCP `53` | SSH tunnel অথবা অনুমোদিত client থেকে private IP-তে HTTP `8080` |
| Remote VPS | উপলব্ধ হলে private/VPN IP-তে UDP/TCP `53`। Public IP দরকার হলে provider ও host firewall-এ নির্দিষ্ট client IP দাও। | SSH tunnel। Tunnel Ubuntu server-এর loopback dashboard-এ পৌঁছায়। |

| Repo-র নমুনা ফাইল | কী কাজ করে |
|---|---|
| [campus-dns.options.conf](campus-dns.options.conf) | BIND-এর port `53` server-এর interface-এও শোনে। অনুমোদিত client ও localhost থেকে query নেয়। Port `8053` loopback-এ থাকে। |
| [campus-dns-dashboard-access.conf](campus-dns-dashboard-access.conf) | Nginx-এর localhost listener-এর পাশাপাশি private IP-তে `8080` যোগ করে। IP allowlist পেজ, JavaScript ও lookup endpoint-এ প্রযোজ্য। |

দুই ফাইলে `192.168.1.50` হলো server-এর interface IP এবং `192.168.1.60` হলো অনুমোদিত client-এর IP। এগুলোর জায়গায় নিজের ঠিকানা বসাবে। VPN বা LAN subnet অনুমোদন করতে চাইলে client-এর জায়গায় তার CIDR দাও।

## দূরের client থেকে BIND query

[নেটওয়ার্ক মোডের সম্পূর্ণ ধাপ](../../setup/README.md#network-mode) অনুসরণ করো। সেখানে তিনটি ঠিকানা বের করা, firewall সেট করা, বিদ্যমান BIND options-এ দুইটি লাইন edit করা এবং অন্য মেশিন থেকে DNS ও DNSSEC পরীক্ষা করা আছে।

## Remote dashboard দিয়ে শুরু করতে SSH tunnel

Client-এর Terminal-এ চালাও। `USER` ও `SERVER_IP`-এর জায়গায় remote server-এর SSH username ও ঠিকানা বসাও।

```bash
ssh -o ExitOnForwardFailure=yes -N -L 127.0.0.1:18081:127.0.0.1:8080 USER@SERVER_IP
```

Terminal খোলা রেখে client-এর browser-এ [127.0.0.1:18081](http://127.0.0.1:18081/) খোলো। এই পদ্ধতিতে firewall-এ dashboard port যোগ করার দরকার নেই।

<a name="direct-dashboard"></a>

## Private LAN বা VPN-এ সরাসরি dashboard

Server-এর LAN বা VPN interface-এ port `8080` চালু করতে নিচের ধাপগুলো অনুসরণ করো।

1. **Firewall-এ নির্দিষ্ট client-কে অনুমতি দাও।** Server-এ `CLIENT_IP` ও `LISTEN_IP` নিজের মান দিয়ে বদলাও। UFW দিয়ে firewall চালালে কমান্ডটি দাও। Provider firewall থাকলে একই client ও private destination সেখানে বসাও।

   ```bash
   sudo ufw allow from CLIENT_IP to LISTEN_IP port 8080 proto tcp
   sudo ufw status numbered
   ```

2. **নতুন Nginx snippet তৈরি করো।** Server-এ `OS-Project` ফোল্ডার থেকে কপি করো। Nano-তে server-এর private interface IP ও অনুমোদিত client IP বদলাও। একাধিক client হলে প্রত্যেকের জন্য আলাদা `allow` লাইন `deny all;`-এর আগে দাও।

   ```bash
   sudo install -m 644 config/remote/campus-dns-dashboard-access.conf /etc/nginx/snippets/campus-dns-dashboard-access.conf
   sudo nano /etc/nginx/snippets/campus-dns-dashboard-access.conf
   ```

3. **বিদ্যমান dashboard site-এ এক লাইন যোগ করো।** `/etc/nginx/sites-available/campus-dns-dashboard` খোলো। `listen 127.0.0.1:8080;`-এর পরের লাইনে, `server` ব্লকের ভেতরে, এই `include` যোগ করে সেভ করো। [Nginx access module](https://nginx.org/en/docs/http/ngx_http_access_module.html)

   ```bash
   sudo nano /etc/nginx/sites-available/campus-dns-dashboard
   ```

   ```nginx
   include /etc/nginx/snippets/campus-dns-dashboard-access.conf;
   ```

4. **Config যাচাই ও reload করো।**

   ```bash
   sudo nginx -t
   sudo systemctl reload nginx
   sudo ss -ltn 'sport = :8080'
   ```

   `127.0.0.1:8080` এবং server-এর private IP-র `8080` দুটোই দেখা যাবে।

5. **Client থেকে খুলে lookup দেখো।** নিজের server-এর private IP দিয়ে নিচের উদাহরণ বদলাও। Browser-এ একই URL খুলে `catalog.library.test`-এর `A` query দিলে `192.0.2.30` আসবে।

   ```bash
   curl -fsSI http://192.168.1.50:8080/
   ```

অনুমতি নেই এমন মেশিন থেকে firewall request আটকে দিতে পারে। Request Nginx পর্যন্ত পৌঁছালে `403 Forbidden` আসবে। Localhost সবসময় allowlist-এ থাকে।

পরে dashboard আবার শুধু localhost-এ রাখতে site config থেকে যোগ করা `include` লাইন সরাও, `nginx -t` চালিয়ে reload করো এবং এই ল্যাবের জন্য যোগ করা `8080/tcp` firewall rule সরাও। সাধারণ frontend update করতে HTML ও JavaScript কপি করো। Nginx site config পুনরায় কপি করলে এই optional `include` লাইনটি ফিরিয়ে দাও।
