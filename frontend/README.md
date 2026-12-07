# Ubuntu-তে Nginx দিয়ে DNS dashboard চালাও

Ubuntu 24.04 LTS বা 26.04 LTS-এ এই গাইড অনুসরণ করো। Nginx সরাসরি `index.html` সার্ভ করে এবং `/api/lookup` একই মেশিনে Python service-এ পাঠায়। Python BIND থেকে DNS উত্তর আনে। প্রতিটি কমান্ড Ubuntu server-এর Terminal-এ চালাও, ৬ নম্বর ধাপের SSH tunnel ছাড়া।

| কী চলছে | ঠিকানা | কাজ |
|---|---|---|
| Nginx | `127.0.0.1:8080` | Browser-এ পেজ ও API entry point |
| Python backend | `127.0.0.1:8081` | BIND-এ `dig` ও `delv` চালায় |
| BIND | `127.0.0.1:53` | `campus.test`, `library.test` ও IPv4 reverse lookup |

## ১. প্যাকেজ ইনস্টল ও repo ক্লোন করো

```bash
sudo apt update
sudo apt install git nginx python3 curl bind9-dnsutils
```

প্রথমবার হলে চালাও।

```bash
git clone https://github.com/soykot360/OS-Project.git
cd OS-Project
```

আগে repo ক্লোন করে থাকলে `main` branch-এ `git pull --ff-only origin main` চালাও। পরের সব file copy command `OS-Project` ফোল্ডার থেকে চালাও।

## ২. BIND চালু ও তিনটি জোন চেক করো

নতুন মেশিন হলে [মূল README-এর BIND setup](../README.md) অনুযায়ী BIND ও zone file বসাও। তারপর চালাও।

```bash
sudo named-checkconf -z
systemctl is-active named
dig @127.0.0.1 portal.campus.test. A +short
dig @127.0.0.1 catalog.library.test. A +short
dig @127.0.0.1 -x 192.0.2.30 +short
```

`named`-এ `active` ও তিনটি query-তে যথাক্রমে `192.0.2.10`, `192.0.2.30` ও `catalog.library.test.` এলে পরের ধাপে যাও। ডেমোর IP আগে বদলানো থাকলে নিজের zone file-এর মানটি মিলিয়ে নাও।

### আগে শুধু `campus.test` বসানো থাকলে

আগের config ও zone file-এর backup রাখো। নতুন দুইটি zone file একই ডিরেক্টরিতে বসাও।

```bash
sudo cp -an /etc/bind/named.conf.local /etc/bind/named.conf.local.before-multi-zone
sudo cp -an /var/lib/bind/campus-dns/db.campus.test /var/lib/bind/campus-dns/db.campus.test.before-multi-zone
sudo install -b -m 644 bind/db.library.test bind/db.192.0.2 /var/lib/bind/campus-dns/
sudo nano /etc/bind/named.conf.local
```

Repo-র `bind/named.conf.local` থেকে `library.test` ও `2.0.192.in-addr.arpa`-এর block দুটো চালু config-এ যোগ করে সেভ করো। এরপর `sudo nano /var/lib/bind/campus-dns/db.campus.test` খুলে repo-র `bind/db.campus.test` থেকে নতুন TXT, CAA ও SRV লাইনগুলো যোগ করো। আগে থেকে থাকলে আবার যোগ করো না। SOA serial এক বাড়িয়ে সেভ করো। তারপর চালাও।

```bash
sudo named-checkconf -z
sudo rndc reconfig
sudo rndc reload campus.test
```

## ৩. তিনটি DNSSEC public key দিয়ে trust file বানাও

```bash
cat /var/lib/bind/campus-dns/Kcampus.test.+*.key
cat /var/lib/bind/campus-dns/Klibrary.test.+*.key
cat /var/lib/bind/campus-dns/K2.0.192.in-addr.arpa.+*.key
nano campus-trust.conf
```

প্রতিটি public `.key` ফাইলে `DNSKEY 257 3 13`-এর পরের অংশ কপি করো। মাঝের স্পেস বাদ দিয়ে একই লাইনে জুড়ে দাও। `campus-trust.conf`-এ নিচের template বসিয়ে প্রতিটি placeholder-এর জায়গায় সংশ্লিষ্ট key দাও। `Ctrl+O`, `Enter`, `Ctrl+X` দিয়ে সেভ করো।

```conf
trust-anchors {
    campus.test. static-key 257 3 13 "CAMPUS_PUBLIC_KEY";
    library.test. static-key 257 3 13 "LIBRARY_PUBLIC_KEY";
    2.0.192.in-addr.arpa. static-key 257 3 13 "REVERSE_PUBLIC_KEY";
};
```

## ৪. Frontend, Python service ও Nginx config বসাও

| Repo-র ফাইল | Ubuntu-তে যেখানে যাবে |
|---|---|
| `frontend/index.html` | `/opt/campus-dns-dashboard/index.html` |
| `frontend/app.py` | `/opt/campus-dns-dashboard/app.py` |
| `campus-trust.conf` | `/opt/campus-dns-dashboard/campus-trust.conf` |
| `frontend/campus-dns-dashboard.service` | `/etc/systemd/system/campus-dns-dashboard.service` |
| `frontend/nginx.conf` | `/etc/nginx/sites-available/campus-dns-dashboard` |

সেটআপ ও চালু করার জন্য নিচের ব্লকটা একবারে চালাও। কোনো কমান্ডে error হলে পরের কমান্ড চালানোর আগে ব্লক থেমে যাবে।

```bash
(
  set -e
  sudo install -d -m 755 /opt/campus-dns-dashboard
  sudo install -m 644 frontend/index.html frontend/app.py campus-trust.conf /opt/campus-dns-dashboard/
  sudo install -m 644 frontend/campus-dns-dashboard.service /etc/systemd/system/
  sudo install -m 644 frontend/nginx.conf /etc/nginx/sites-available/campus-dns-dashboard
  sudo ln -sfn /etc/nginx/sites-available/campus-dns-dashboard /etc/nginx/sites-enabled/campus-dns-dashboard
  sudo nginx -t
  sudo systemctl daemon-reload
  sudo systemctl enable campus-dns-dashboard nginx
  sudo systemctl restart campus-dns-dashboard
  sudo systemctl start nginx
  sudo systemctl reload nginx
)
```

## ৫. Native services ও port 8080 যাচাই করো

```bash
systemctl is-active named campus-dns-dashboard nginx
sudo ss -ltnp 'sport = :8080 or sport = :8081'
curl -fsSI http://127.0.0.1:8080/
curl -fsS 'http://127.0.0.1:8080/api/lookup?name=catalog.library.test&type=A&transport=tcp&dnssec=yes'
```

`is-active` তিনবার `active` দেখাবে। `ss`-এ `8080`-এ Nginx ও `8081`-এ Python থাকবে। প্রথম `curl`-এ `200 OK` ও `Server: nginx`, দ্বিতীয়টিতে `192.0.2.30` ও DNSSEC `validated` দেখাবে।

## ৬. Browser থেকে dashboard খোলো

Ubuntu server-এর browser-এ `http://127.0.0.1:8080/` খোলো। Server আলাদা PC, VM বা VPS-এ হলে নিজের কম্পিউটারে এই command চালাও। `USER` ও `SERVER_IP` বদলাবে। Tunnel-এর Terminal খোলা রেখে নিজের browser-এ একই URL খোলো।

```bash
ssh -o ExitOnForwardFailure=yes -N -L 127.0.0.1:8080:127.0.0.1:8080 USER@SERVER_IP
```

## ৭. Lookup, DNSSEC ও Auto-refresh ডেমো

1. **Domain name** dropdown খুলে `catalog.library.test` নাও। **Record type**-এ `A`, তারপর **Run lookup** চাপো।
2. **Verify DNSSEC** টিক দিয়ে আবার lookup চালাও। উত্তর ও `Fully validated` দেখবে। **Transport** থেকে TCP নিলে ফলাফলে `TCP · Port 53` আসবে।
3. **Auto-refresh** টিক দাও। Server-এ `sudo nano /var/lib/bind/campus-dns/db.library.test` খুলে catalog-এর IPv4 `192.0.2.31` করো ও SOA serial এক বাড়াও।

```bash
sudo named-checkconf -z
sudo rndc reload library.test
```

পরের poll-এ নতুন IP আসবে। ডেমো শেষে `192.0.2.30` ফিরিয়ে serial আরও এক বাড়িয়ে reload করো।

## কী কী query দিয়ে পরীক্ষা করবে

| Domain name | Record type | যে উত্তরটি দেখবে |
|---|---|---|
| `portal.campus.test` | `A` | `192.0.2.10` |
| `portal.campus.test` | `AAAA` | `2001:db8::10` |
| `www.campus.test` | `CNAME` | `portal.campus.test.` |
| `campus.test` | `MX` | `10 mail.campus.test.` |
| `campus.test` | `NS`, `SOA`, `TXT` বা `CAA` | Name server, zone metadata, lab message বা certificate issuance policy |
| `_sip._tcp.campus.test` | `SRV` | `10 5 5060 portal.campus.test.` |
| `catalog.library.test` | `A` বা `AAAA` | `192.0.2.30` বা `2001:db8::30` |
| `www.library.test` | `CNAME` | `catalog.library.test.` |
| `library.test` | `TXT` | `Library DNS Lab` |
| `192.0.2.10`, `.20` বা `.30` | `PTR` | সম্পূর্ণ IPv4 ঠিকানা দিলে যথাক্রমে portal, mail বা library catalog-এর নাম। |
| `campus.test` বা `library.test` | `DNSKEY` | BIND-এর তৈরি public DNSSEC key |

**Custom TYPE number** দিয়ে আরও RR lookup করা যায়। যেমন `257` দিয়ে `campus.test`-এর `CAA` query করো। কোনো valid type-এর record zone-এ না থাকলে `NOERROR` ও ০ answer দেখা যেতে পারে। [IANA record type registry](https://www.iana.org/assignments/dns-parameters/dns-parameters.xhtml#dns-parameters-4)

### কোন transport বেছে নেবে

| কাজ | Transport ও port |
|---|---|
| সাধারণ lookup | **UDP 53** দিয়ে শুরু করো। |
| বড় বা truncated উত্তর, অথবা TCP connectivity টেস্ট | **TCP 53** বেছে একই query আবার চালাও। |
| ব্রাউজারে dashboard | **Nginx HTTP 8080**। |

Query result-এ ব্যবহার করা transport ও BIND-এর আসল port দেখা যাবে। `SRV`-এর `5060` ওই রেকর্ডে ঘোষিত service port। সেটি DNS query-র port থেকে আলাদা। [DNS over TCP](https://www.rfc-editor.org/rfc/rfc7766)

```bash
curl -fsS 'http://127.0.0.1:8080/api/lookup?name=library.test&type=TXT&transport=udp'
curl -fsS 'http://127.0.0.1:8080/api/lookup?name=192.0.2.30&type=PTR&transport=tcp&dnssec=yes'
```

## আপডেট ও সমস্যা সমাধান

- `index.html` বদলালে ধাপ ৪-এর install command দিয়ে ফাইল কপি করে browser reload করো।
- `app.py` বদলালে নতুন ফাইল কপি করে `sudo systemctl restart campus-dns-dashboard` চালাও।
- `nginx.conf` বদলালে নতুন config কপি, `sudo nginx -t`, তারপর `sudo systemctl reload nginx` চালাও।
- HTTP `502` হলে `sudo journalctl -u campus-dns-dashboard -n 30 --no-pager` দেখো। Port `8080` ব্যস্ত হলে ধাপ ৫-এর `ss` দিয়ে কোন process ব্যবহার করছে দেখো।
- DNSSEC trust key বদলালে ধাপ ৩-এর ফাইল আপডেট করে ধাপ ৪-এর directory-তে কপি করো।
