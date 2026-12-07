# একই config দিয়ে লোকাল ও রিমোট সেটআপ

Ubuntu server-এ প্রথমে [মূল সেটআপের ধাপ ১–৮](../setup/README.md) শেষ করো। BIND ও Nginx-এর একই ফাইলে দুই মোডের লাইন আছে। প্রথমবার লোকাল মোড চালু থাকে। প্রয়োজন হলে সার্ভারে বসানো কপির comment খুলে রিমোট মোড চালু করো।

| কাজ | Repo-র ফাইল | সার্ভারে যে ফাইল edit করবে |
|---|---|---|
| BIND listener ও অনুমোদিত DNS client | [campus-dns.options.conf](bind/campus-dns.options.conf) | `/etc/bind/campus-dns.options.conf` |
| Nginx dashboard listener ও অনুমোদিত browser | [campus-dns-dashboard.conf](nginx/campus-dns-dashboard.conf) | `/etc/nginx/sites-available/campus-dns-dashboard` |
| Zone declarations ও DNS records | [BIND ফোল্ডার](bind/README.md) | `/etc/bind/campus-dns.zones.conf` এবং `/var/lib/bind/campus-dns/` |

ফাইলের উদাহরণে `192.168.1.50` হলো server-এর interface IP এবং `192.168.1.60` হলো অনুমোদিত client-এর IP। Remote mode চালুর আগে দুটোই নিজের IP দিয়ে বদলাও। একাধিক মেশিনের জন্য প্রতিটির IP বা অনুমোদিত LAN/VPN subnet বসাতে পারো।

## লোকাল মোড

BIND-এ **Local mode**-এর দুইটি লাইন সক্রিয় রাখো। Nginx-এ `listen 127.0.0.1:8080;` সক্রিয় রাখো এবং **Direct remote access**-এর চারটি directive comment করা রাখো। নিজের browser-এ [127.0.0.1:8080](http://127.0.0.1:8080/) খোলো।

## রিমোট DNS

1. [নেটওয়ার্ক মোড](../setup/README.md#network-mode) থেকে server ও client IP বের করো। Firewall-এ শুধু অনুমোদিত client-এর জন্য UDP এবং TCP `53` খোলো।
2. চালু BIND options খুলে **Local mode**-এর দুইটি লাইন `//` দিয়ে comment করো। **Remote mode**-এর `listen-on` ও `allow-query` থেকে `//` সরিয়ে server ও client IP বসাও। নিচের **Shared by both modes** অংশ সক্রিয় রাখো। এতে Nginx-এর BIND endpoint `8053` শুধু loopback-এ থাকবে।

   ```bash
   sudo nano /etc/bind/campus-dns.options.conf
   sudo named-checkconf -z
   sudo rndc reconfig
   ```

3. অন্য মেশিন থেকে নিজের server IP দিয়ে UDP ও TCP lookup চালাও। দুটোতেই `192.0.2.30` আসবে।

   ```bash
   dig @192.168.1.50 catalog.library.test. A +notcp +short
   dig @192.168.1.50 catalog.library.test. A +tcp +short
   ```

## VPS ও দূরের মেশিনে SSH tunnel

Nginx-এর loopback listener সক্রিয় থাকলেই tunnel চলবে। Client-এর Terminal-এ `USER` ও `SERVER_IP` বদলে চালাও।

```bash
ssh -o ExitOnForwardFailure=yes -N -L 127.0.0.1:18081:127.0.0.1:8080 USER@SERVER_IP
```

Terminal খোলা রেখে client-এর browser-এ [127.0.0.1:18081](http://127.0.0.1:18081/) খোলো। এই পদ্ধতিতে VPS-এর public firewall-এ `8080` খুলতে হয় না।

<a name="direct-dashboard"></a>

## Private LAN বা VPN-এ সরাসরি dashboard

1. UFW ব্যবহার করলে server-এ নিচের rule-এ `CLIENT_IP` ও `LISTEN_IP` বদলে চালাও। Provider firewall থাকলে একই client এবং private destination সেখানে বসাও।

   ```bash
   sudo ufw allow from CLIENT_IP to LISTEN_IP port 8080 proto tcp
   sudo ufw status numbered
   ```

2. চালু Nginx site file খোলো। **Direct remote access** অংশে server ও client IP বদলাও এবং নিচের চারটি directive-এর শুরু থেকে `#` সরাও। `listen 127.0.0.1:8080;` সক্রিয় রাখো। একাধিক client হলে তাদের `allow` লাইন `deny all;`-এর আগে দাও। [Nginx access module](https://nginx.org/en/docs/http/ngx_http_access_module.html)

   ```bash
   sudo nano /etc/nginx/sites-available/campus-dns-dashboard
   ```

   ```nginx
   listen 192.168.1.50:8080;
   allow 127.0.0.1;
   allow 192.168.1.60;
   deny all;
   ```

   আগের release-এর আলাদা `campus-dns-dashboard-access.conf` snippet চালু থাকলে, তার IP-গুলো এই block-এ এনে পুরোনো `include` লাইন সরাও। এতে একই listener দুবার ঘোষণা হবে না।

3. যাচাই করে Nginx reload দাও।

   ```bash
   sudo nginx -t
   sudo systemctl reload nginx
   sudo ss -ltn 'sport = :8080'
   ```

4. Client-এর browser-এ server-এর private IP দিয়ে `http://192.168.1.50:8080/` খোলো। `catalog.library.test`-এর `A` lookup-এ `192.0.2.30` দেখবে। অনুমতি নেই এমন client-এর request Nginx পর্যন্ত পৌঁছালে `403 Forbidden` আসবে।

লোকাল মোডে ফিরতে Nginx-এর remote block-এর চারটি directive আবার `#` দিয়ে comment করো। Config চেক করে reload দাও ও এই ল্যাবের জন্য যোগ করা `8080/tcp` firewall rule সরাও। BIND-এ remote লাইনের বদলে local লাইন সক্রিয় করে `sudo named-checkconf -z` ও `sudo rndc reconfig` চালাও।
