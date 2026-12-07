# Local ও Public কনফিগ

| মোড | BIND | Nginx |
|---|---|---|
| **Local** (ডিফল্ট) | `127.0.0.1:53`, UDP/TCP | `127.0.0.1:8080` |
| **Public** | Loopback ও নির্বাচিত server interface-এ UDP/TCP `53`। দূরের client `campus.test` query করতে পারে। | Loopback ও নির্বাচিত interface-এ HTTP `8080`। |

একই [BIND options](bind/campus-dns.options.conf) ও [Nginx site config](nginx/campus-dns-dashboard.conf)-এ দুই মোডের লাইন আছে। BIND-এর dashboard endpoint `8053` দুই মোডেই loopback-এ থাকে। BIND recursion ও zone transfer বন্ধ রাখে এবং পুনরাবৃত্ত UDP response-এর হার সীমিত করে। [ISC BIND response rate limiting](https://bind9.readthedocs.io/en/v9.18.30/reference.html)

## Local মোড

[সেটআপ গাইড](../setup/README.md)-এর সদস্য ১–৫-এর ধাপ শেষ করো। BIND ও Nginx-এর config-এ **Local mode** সক্রিয় রাখো। একই মেশিনের browser-এ [127.0.0.1:8080](http://127.0.0.1:8080/) খোলো।

Server আলাদা হলে এই local dashboard SSH tunnel দিয়েও দেখা যায়। Client-এ `USER` ও `SERVER_IP` নিজের ঠিকানা দিয়ে বদলে চালাও।

```bash
ssh -o ExitOnForwardFailure=yes -N -L 127.0.0.1:18081:127.0.0.1:8080 USER@SERVER_IP
```

Terminal খোলা রেখে client-এর browser-এ [127.0.0.1:18081](http://127.0.0.1:18081/) খোলো।

<a name="public-mode"></a>

## Public মোড

প্রথমে Local মোডে কাজ করছে কি না দেখে নাও। Server-এ `ip -4 -br addr` চালাও।

| নাম | কী বসবে |
|---|---|
| `LISTEN_IP` | Server-এর যে interface-এ request আসবে তার IPv4। VPS-এর public IP যদি NAT দিয়ে আসে, এই মানটি সাধারণত VM-এর private IPv4। |
| `SERVER_IP` | বাইরে থেকে client যে public IPv4-এ পৌঁছাবে। সরাসরি LAN-এ পরীক্ষা করলে server-এর LAN IPv4। |

Config-এ `192.0.2.50` হলো উদাহরণ। ওই জায়গায় `LISTEN_IP` বসাও।

1. **BIND** — `sudo nano /etc/bind/campus-dns.options.conf` চালাও। **Local mode**-এর `listen-on` ও `allow-query`-এ `//` যোগ করো। **Public mode**-এ ওই দুইটি লাইনের `//` সরাও ও interface IP বসাও। `allow-query { any; };` ল্যাবের authoritative records বাইরে থেকে query করতে দেয়।

2. **Nginx** — `sudo nano /etc/nginx/sites-available/campus-dns-dashboard` চালাও। Public অংশের `listen 192.0.2.50:8080;` থেকে `#` সরিয়ে interface IP বসাও। Loopback listener সক্রিয় রাখো। আগের আলাদা access snippet ব্যবহার করলে পুরোনো `include` লাইন সরাও। Dashboard endpoint প্রতি client IP-এর lookup rate সীমিত করে। [NGINX request limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)

3. **জোনের name server ঠিকানা বসাও।** `sudo nano /var/lib/bind/campus-dns/db.campus.test` চালিয়ে `ns1 IN A`-এর ঠিকানায় `SERVER_IP` দাও এবং SOA serial এক বাড়াও। এতে client জোনের name server-এর ব্যবহারযোগ্য ঠিকানা পাবে। `campus.test`-এর ডেমো `A`-এর মান `192.0.2.10` রাখতে পারো।

4. **Config যাচাই করে reload দাও।**

   ```bash
   sudo named-checkconf -z
   sudo nginx -t
   ```

   দুইটি check সফল হলে চালাও।

   ```bash
   sudo rndc reconfig
   sudo rndc reload campus.test
   sudo systemctl reload nginx
   sudo ss -lntu 'sport = :53 or sport = :8080'
   ```

5. **Port খুলে দাও।** Existing host firewall ও VPS provider firewall-এ Public DNS-এর জন্য UDP/TCP `53` এবং dashboard-এর জন্য TCP `8080` allow করো। Router বা VPS NAT থাকলে public port-গুলো server interface-এ forward করো। UFW চালু থাকলে উদাহরণটি `LISTEN_IP` দিয়ে চালাও। [Ubuntu firewall guide](https://ubuntu.com/server/docs/how-to/security/firewalls/)

   ```bash
   sudo ufw allow to LISTEN_IP port 53 proto udp
   sudo ufw allow to LISTEN_IP port 53 proto tcp
   sudo ufw allow to LISTEN_IP port 8080 proto tcp
   sudo ufw status numbered
   ```

6. **অন্য মেশিন থেকে পরীক্ষা করো।** নিচের উদাহরণে public `SERVER_IP` বসাও।

   ```bash
   SERVER_IP=192.0.2.50
   dig @"$SERVER_IP" campus.test. A +notcp +short
   dig @"$SERVER_IP" campus.test. A +tcp +short
   dig @"$SERVER_IP" ns1.campus.test. A +short
   curl -fsSI "http://$SERVER_IP:8080/"
   ```

   প্রথম দুটি DNS query-তে `192.0.2.10`, `ns1` query-তে server IP এবং HTTP-তে `200 OK` দেখবে। Browser-এ `http://SERVER_IP:8080/` খুলে চারটি lookup দেখাও। DNSSEC যাচাই করতে client-এ `campus-trust.conf` নিয়ে [সদস্য ৪-এর delv কমান্ড](../setup/README.md#dnssec)-এ `@127.0.0.1`-এর জায়গায় server address বসাও।

`campus.test` একটি ল্যাবের নাম। বাইরে থেকে `dig @SERVER_IP` দিয়ে এই authoritative server-কে সরাসরি query করা যায়। [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)

### আবার Local মোডে ফেরা

BIND-এর Public দুইটি লাইন ও Nginx-এর Public listener comment করো। BIND-এর Local দুইটি লাইন সক্রিয় করে config check ও reload দাও। চালু zone file-এ `ns1` আবার `127.0.0.1` করে serial বাড়িয়ে জোন reload করো। এরপর এই ল্যাবের জন্য যোগ করা public firewall ও NAT rules সরাও।
