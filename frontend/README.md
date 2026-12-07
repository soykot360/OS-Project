# Nginx দিয়ে DNS dashboard চালাও

একই পেজ থেকে `campus.test`, `library.test` এবং `192.0.2.0/24`-এর reverse lookup করা যায়। **Domain name** ও **Record type** বেছে **Run lookup** চাপলে উত্তর, TTL, DNS status এবং raw `dig` output দেখাবে।

**Domain name** dropdown-এ campus, library ও IPv4 reverse lookup আলাদা গ্রুপে আছে। কোনো নমুনা IPv4 বেছে নিলে record type `PTR` হবে। তালিকার বাইরে নাম বা IP দিতে **Enter a custom domain or IP** বেছে নাও।

| ফাইল | কাজ |
|---|---|
| `index.html` | ফর্ম, record filter, result table, lookup animation ও Auto-refresh |
| `app.py` | BIND-এ `dig` query ও `delv` DNSSEC যাচাই চালায় |
| `nginx.conf` | Port `8080`-এ পেজ সার্ভ করে এবং API-কে Python backend-এ পাঠায় |
| `Dockerfile` ও `run-container.sh` | একই container-এ BIND, Python ও Nginx প্রস্তুত ও চালু করে |
| `Dockerfile.dockerignore` | Docker build-এ দরকারি config ও source file ঢুকতে দেয় |
| `campus-dns-dashboard.service` | Docker-এর বাইরে Ubuntu-তে backend চালানোর systemd unit |

## Docker-এ সব একসঙ্গে চালাও

Docker Desktop বা Docker Engine চালু করে নতুন Terminal-এ repo ক্লোন করো। আগে ক্লোন করা থাকলে সেই ফোল্ডারে `main`-এর সর্বশেষ commit নিয়ে নিচের build ধাপ থেকে শুরু করো।

```bash
git clone https://github.com/soykot360/OS-Project.git
cd OS-Project
```

Repo-র মূল ফোল্ডার থেকে build ও run করো। Docker একই Ubuntu container-এ BIND, Python API ও Nginx চালায়। Container প্রতিটি lab zone-এর public key থেকে DNSSEC trust anchor তৈরি করে।

```bash
docker build -f frontend/Dockerfile -t campus-dns-dashboard .
docker run -d --init --name campus-dns-dashboard -p 127.0.0.1:8080:8080 campus-dns-dashboard
```

```bash
docker ps --filter name=campus-dns-dashboard
docker exec campus-dns-dashboard nginx -t
docker exec campus-dns-dashboard named-checkconf -z
```

Container `healthy` দেখালে ব্রাউজারে `http://127.0.0.1:8080/` খোলো। Status `starting` থাকলে কিছুক্ষণ পর `docker ps` আবার দেখো। Nginx ও BIND-এর log দেখতে `docker logs --tail 30 campus-dns-dashboard` চালাও।

লাইভ পরিবর্তন দেখাতে container-এ `docker exec -it campus-dns-dashboard bash` দিয়ে ঢুকে `nano /var/lib/bind/campus-dns/db.campus.test` চালাও। `portal`-এর IP ও SOA serial বদলে `named-checkconf -z` এবং `rndc reload campus.test` চালাও। Dashboard কয়েক সেকেন্ডের মধ্যে নতুন IP দেখাবে।

আগের container থাকলে তার config ও zone edits সংরক্ষণ করা দরকার কি না দেখে নতুন image চালাও। শুধু ডেমো বন্ধ করতে `docker stop campus-dns-dashboard` চালাও। পরে `docker start campus-dns-dashboard` দিয়ে আবার চালু করো।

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

## Ubuntu-তে সরাসরি চালাও

Ubuntu-তে মূল README অনুসরণ করে BIND চালু রাখো। এই dashboard-এ domain, record type ও UDP/TCP বেছে `dig`-এর উত্তর দেখা যায়। **Verify DNSSEC** চালু করলে public trust anchor দিয়ে `delv`-এর ফলও দেখা যায়। **Auto-refresh** শেষ query প্রতি ৫ সেকেন্ডে আবার চালায়।

Nginx `127.0.0.1:8080`-এ HTML সার্ভ করে এবং `/api/lookup` Python backend-এর `127.0.0.1:8081`-এ পাঠায়। Backend প্রতিবার BIND-এর `127.0.0.1:53`-এ query করে।

আগের `campus.test` ডেমো আপডেট করলে চালু config ও zone file-এর backup রাখো। Repo থেকে `/var/lib/bind/campus-dns/`-এ শুধু `db.library.test` ও `db.192.0.2` কপি করো। `bind/named.conf.local` থেকে ওই দুই জোনের block `/etc/bind/named.conf.local`-এ যোগ করো। চালু `db.campus.test`-এ নতুন TXT, CAA ও SRV লাইন যোগ করে বর্তমান SOA serial এক বাড়াও।

```bash
sudo named-checkconf -z
sudo rndc reconfig
sudo rndc reload campus.test
dig @127.0.0.1 catalog.library.test. A +short
dig @127.0.0.1 -x 192.0.2.10 +short
```

### ১. প্যাকেজ ও BIND চেক করো

Ubuntu server-এ repo ফোল্ডার থেকে চালাও।

```bash
sudo apt update
sudo apt install nginx python3 bind9-dnsutils
systemctl is-active named
dig @127.0.0.1 portal.campus.test. A +short
```

`named`-এর জন্য `active` ও `portal`-এর IP এলে এগোও।

### ২. Frontend ও backend ফাইল বসাও

```bash
sudo install -d -m 755 /opt/campus-dns-dashboard
sudo install -m 644 frontend/app.py frontend/index.html /opt/campus-dns-dashboard/
sudo install -m 644 frontend/campus-dns-dashboard.service /etc/systemd/system/
```

DNSSEC যাচাইয়ের জন্য একই সার্ভারের public DNSKEY দিয়ে [মূল README-এর DNSSEC ধাপ](../README.md) অনুসরণ করে repo ফোল্ডারে `campus-trust.conf` বানাও। `library.test` ও reverse জোন যাচাই করতে সংশ্লিষ্ট public `.key` ফাইল দুটো দেখো।

```bash
cat /var/lib/bind/campus-dns/Klibrary.test.+*.key
cat /var/lib/bind/campus-dns/K2.0.192.in-addr.arpa.+*.key
```

প্রতিটি `DNSKEY 257 3 13` লাইনের public key নিয়ে আগের `trust-anchors { … };` ব্লকের ভেতর `library.test. static-key 257 3 13 "KEY";` এবং `2.0.192.in-addr.arpa. static-key 257 3 13 "KEY";` যোগ করো। প্রতিটি `KEY`-এর জায়গায় সেই জোনের নিজের public key বসাও। তারপর ফাইলটি কপি করো।

```bash
sudo install -m 644 campus-trust.conf /opt/campus-dns-dashboard/campus-trust.conf
```

Signing key পুনরায় তৈরি হলে নতুন public key দিয়ে এই trust file আপডেট করো।

### ৩. Backend চালু করো

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now campus-dns-dashboard
systemctl is-active campus-dns-dashboard
```

আগের deployment-এ `app.py` আপডেট করলে `sudo systemctl restart campus-dns-dashboard` চালাও। BIND zone file বদলালে `rndc reload` করলেই dashboard-এর পরের query-তে নতুন উত্তর আসবে।

### ৪. Nginx চালু করো

```bash
sudo install -m 644 frontend/nginx.conf /etc/nginx/sites-available/campus-dns-dashboard
sudo ln -s /etc/nginx/sites-available/campus-dns-dashboard /etc/nginx/sites-enabled/campus-dns-dashboard
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

`ln -s` একবার করলেই হবে। `nginx -t` সফল হলে পরের কমান্ড দাও। Server-এর ব্রাউজার থেকে `http://127.0.0.1:8080/` খোলো।

Server অন্য Ubuntu মেশিন বা VPS-এ হলে নিজের কম্পিউটার থেকে SSH tunnel খুলে একই ঠিকানা ব্যবহার করো। `USER` ও `SERVER_IP` নিজের মান দিয়ে বদলাও।

```bash
ssh -N -L 8080:127.0.0.1:8080 USER@SERVER_IP
```

### ৫. ডেমো টেস্ট করো

1. **Portal IPv4** চাপো। টেবিলে `A`, TTL এবং `192.0.2.10` দেখবে।
2. **Verify DNSSEC** চালু করে **Run lookup** চাপো। সাইন করা উত্তর ও `Fully validated` দেখবে।
3. **Auto-refresh** চালু করো। মূল README অনুযায়ী `portal`-এর IP বদলে SOA serial বাড়াও এবং `sudo rndc reload campus.test` চালাও। পরের poll-এ নতুন IP দেখা যাবে।

Terminal থেকে Nginx-এর API যাচাই করতে চালাও।

```bash
curl 'http://127.0.0.1:8080/api/lookup?name=portal.campus.test&type=A&dnssec=yes'
```

`502` দেখলে `systemctl status campus-dns-dashboard --no-pager` ও `sudo journalctl -u campus-dns-dashboard -n 20 --no-pager` দেখো। Nginx কনফিগ সমস্যা হলে `sudo nginx -t` চালাও।
