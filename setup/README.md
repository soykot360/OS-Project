# Ubuntu-তে Campus DNS Lab — ৫ জনের ৫টি অংশ

Ubuntu 26.04 LTS বা 26.10-এ BIND 9 দিয়ে `campus.test` ও `library.test` জোন চালাব। শিক্ষককে দেখাব BIND কীভাবে zone file থেকে `A`, `AAAA`, `CNAME` ও `MX` উত্তর দেয় এবং DNSSEC signature কীভাবে যাচাই হয়। একটি public Ubuntu server-এ সেটআপ হবে। বাকি সদস্যরা নিজের মেশিন থেকে server-এর public IPv4 দিয়ে DNS ও dashboard পরীক্ষা করবে।

| সদস্য | স্তর | কাজ ও শিক্ষককে দেখাবে |
|---|---|---|
| [১](#part-1) | **Easy** | প্যাকেজ বসানো, GitHub থেকে clone, Ubuntu ও BIND-এর version। |
| [২](#part-2) | **Medium** | বিদ্যমান config-এ নির্দিষ্ট লাইন edit, নতুন zone file বসানো, config check এবং `named` চালু। |
| [৩](#part-3) | **Easy** | চারটি DNS record-এর কাজ ও `dig`-এর ফল। |
| [৪](#dnssec) | **Hard** | BIND-এর `RRSIG`, নিজের public key দিয়ে trust anchor, `delv`-এ `fully validated`। |
| [৫](#dashboard-install) | **Medium** | Public Nginx dashboard এবং IP বদলে আবার lookup। |

<a name="ssh-access"></a>

## শুরুর আগে — SSH দিয়ে Ubuntu server-এ ঢোকো

VPS provider-এর panel থেকে server-এর public IPv4 নাও। নিজের কম্পিউটারের Terminal-এ `203.0.113.10`-এর জায়গায় আসল ঠিকানা বসিয়ে চালাও।

```bash
ssh -p 2202 dns@203.0.113.10
```

এখানে `dns` হলো server-এর SSH user এবং `2202` হলো SSH port। SSH ঢুকলে `whoami` চালিয়ে `dns` দেখো। নিচের setup commandগুলো ওই SSH session-এ চালাবে, যদি আলাদাভাবে Client-এ চালাতে বলা না হয়। প্যাকেজের জন্য Internet ও `sudo` লাগবে। [SSH ও public firewall ports](../config/README.md#public-mode)

নিচের স্ক্রিনশটগুলো আগের Ubuntu 24.04 LTS ডেমোর। কিছু ছবিতে পুরোনো file path বা `portal.campus.test` দেখা যায়। বর্তমান কমান্ডে `campus.test` ও `library.test` ব্যবহার করো। একই কমান্ড Ubuntu 24.04 LTS-এও চলে।

```bash
hostnamectl --static
cat /etc/os-release
ps -p 1 -o comm=
```

![Ubuntu 24.04 LTS ও systemd](../docs/images/00-ubuntu.png)

<a name="part-1"></a>

## ১. সদস্য ১ — Ubuntu ও BIND প্রস্তুত করো · Easy

Ubuntu-তে প্যাকেজ তালিকা আপডেট করো।

```bash
sudo apt update
```

![apt update](../docs/images/01-apt-update.png)

```bash
sudo apt install git ca-certificates bind9 bind9-utils bind9-dnsutils nano nginx curl
```

ইনস্টল নিশ্চিত করতে বললে `Y` দিয়ে Enter চাপো।

![apt install-এর নিশ্চিতকরণ](../docs/images/02-apt-install.png)

```bash
dpkg-query -W bind9 bind9-utils bind9-dnsutils nginx
```

![BIND প্যাকেজের version](../docs/images/03-package-versions.png)

```bash
git clone https://github.com/soykot360/OS-Project.git
cd OS-Project
ls config/bind
```

![Repo clone ও ফাইলের তালিকা](../docs/images/04-clone.png)

শিক্ষককে Ubuntu version, BIND package আর repo দেখাও। ফাইল কপির কমান্ড `OS-Project` ফোল্ডার থেকে চালাবে।

<a name="part-2"></a>
<a name="bind-config"></a>

## ২. সদস্য ২ — Config ও zone file বসাও · Medium

নতুন সেটআপে নিচের চারটি project file কপি করো। আগের Campus DNS Lab আপডেট করলে [আগের সেটআপের নির্দেশনা](#update-existing) দেখো।

| Repo থেকে | Ubuntu-তে |
|---|---|
| `config/bind/campus-dns.options.conf` | `/etc/bind/campus-dns.options.conf` |
| `config/bind/campus-dns.zones.conf` | `/etc/bind/campus-dns.zones.conf` |
| `config/bind/db.campus.test` | `/var/lib/bind/campus-dns/db.campus.test` |
| `config/bind/db.library.test` | `/var/lib/bind/campus-dns/db.library.test` |

```bash
sudo install -m 644 config/bind/campus-dns.options.conf config/bind/campus-dns.zones.conf /etc/bind/
sudo install -d -o bind -g bind /var/lib/bind/campus-dns
sudo install -m 644 config/bind/db.campus.test config/bind/db.library.test /var/lib/bind/campus-dns/
```

**Zone file-এ public IP বসাও।**

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
sudo nano /var/lib/bind/campus-dns/db.library.test
```

দুই ফাইলের `@ IN A` ও `ns1 IN A` লাইনের `192.0.2.10` বদলে server-এর public IPv4 বসাও। নতুন জোন প্রথমবার বসালে serial-এর শুরুর মান ব্যবহার করা যায়। আগে থেকেই চালু জোনে edit করলে serial এক বাড়াও। `2001:db8::10` ও mail host-এর IPv4 ডেমোর নমুনা। বাস্তব public IPv6 বা mail server থাকলে নিজের ঠিকানা বসাও। `Ctrl+O`, `Enter`, `Ctrl+X` দিয়ে সেভ করো।

**Ubuntu-র বিদ্যমান options ফাইলে তিনটি লাইন মিলিয়ে নাও।**

```bash
sudo cp --backup=numbered /etc/bind/named.conf.options /etc/bind/named.conf.options.before-campus-dns
sudo nano /etc/bind/named.conf.options
```

Ubuntu 26-এর নতুন config-এ `options` ব্লকের ভেতরে শুধু `directory` থাকলে সেটি রেখে নিচের তিনটি লাইন শেষের `};`-এর আগে যোগ করো। তোমার কপিতে কোনো directive আগে থেকেই সক্রিয় থাকলে সেই লাইন edit করো, যাতে প্রতিটি একবার থাকে। অন্য settings রেখে দাও।

```conf
    dnssec-validation no;
    listen-on-v6 { none; };
    include "/etc/bind/campus-dns.options.conf";
```

Nano-তে `Ctrl+O`, `Enter`, `Ctrl+X`। তারপর বিদ্যমান `named.conf.local` খোলো।

```bash
sudo cp --backup=numbered /etc/bind/named.conf.local /etc/bind/named.conf.local.before-campus-dns
sudo nano /etc/bind/named.conf.local
```

ফাইলের শেষে, অন্য কোনো block-এর বাইরে, এই লাইনটি একবার যোগ করো।

```conf
include "/etc/bind/campus-dns.zones.conf";
```

![আগের ডেমোতে config ও zone file বসানো](../docs/images/05-copy-config.png)

```bash
sudo named-checkconf -z
```

দুইটি জোন লোড হলে এবং error না থাকলে চালাও।

```bash
sudo systemctl restart named
systemctl status named --no-pager
```

![Config check এবং active named service](../docs/images/06-start-bind.png)

Client test-এর আগে [public firewall-এ UDP ও TCP 53](../config/README.md#public-mode) চালু রাখো। শিক্ষককে `active (running)` এবং zone file দেখাও। `SOA`-র serial জোনের সংস্করণ জানায়, `NS` authoritative server জানায়। [BIND ফাইলের লাইন ধরে ব্যাখ্যা](../config/bind/README.md)

<a name="part-3"></a>

## ৩. সদস্য ৩ — চারটি DNS record পরীক্ষা করো · Easy

| Type | Query name | কী দেখাবে |
|---|---|---|
| `A` | `campus.test` | Zone file-এ বসানো public IPv4 |
| `AAAA` | `campus.test` | Zone file-এর IPv6, যেমন `2001:db8::10` |
| `CNAME` | `www.campus.test` | মূল নাম `campus.test.` |
| `MX` | `campus.test` | মেইল সার্ভার `10 mail.campus.test.` |

Ubuntu client-এ `dig`, `delv` বা `curl` না থাকলে চালাও।

```bash
sudo apt update
sudo apt install bind9-dnsutils curl
```

Client-এর Terminal-এ এই কমান্ডগুলো চালাও। `203.0.113.10` বদলে public server IP বসাও।

```bash
SERVER_IP=203.0.113.10
dig @"$SERVER_IP" campus.test. A +short
dig @"$SERVER_IP" campus.test. AAAA +short
dig @"$SERVER_IP" www.campus.test. CNAME +short
dig @"$SERVER_IP" campus.test. MX +short
```

`library.test`-এর জন্য একই চারটি query-তে `campus.test` বদলে `library.test` দাও। `CNAME` query হবে `www.library.test`-এ।

জোনের মূল নামে `SOA` ও `NS` রয়েছে, তাই alias হিসেবে `www.campus.test`-এ `CNAME` দিই। প্যাকেট সরাসরি BIND-এর port `53`-এ যায়। একই query TCP দিয়ে দেখাতে শেষ কমান্ডে `+tcp` যোগ করো। [প্রতিটি record-এর কাজ ও demo output](records.md)

![আগের ডেমোতে dig দিয়ে DNS record দেখা](../docs/images/07-dns-records.png)

<a name="dnssec"></a>

## ৪. সদস্য ৪ — DNSSEC signature যাচাই করো · Hard

Client-এর Terminal-এ `SERVER_IP` আগের ধাপের মতো সেট করে signature দেখো।

```bash
dig @"$SERVER_IP" campus.test. A +dnssec +noall +answer
```

Server-এর SSH Terminal-এ public key দেখো।

```bash
sudo cat /var/lib/bind/campus-dns/Kcampus.test.+*.key
sudo cat /var/lib/bind/campus-dns/Klibrary.test.+*.key
```

`RRSIG` দেখালে BIND signature পাঠিয়েছে। Public `.key` ফাইলে `DNSKEY 257 3 13`-এর পরের অংশটি কপি করো। মাঝের স্পেস বাদ দিয়ে এক লাইনে বসাও। ফাইল তৈরি হতে কয়েক সেকেন্ড লাগতে পারে।

![RRSIG ও public DNSKEY](../docs/images/08-dnssec-key.png)

Client-এর Terminal-এ `nano campus-trust.conf` চালিয়ে প্রতিটি placeholder-এর জায়গায় সংশ্লিষ্ট জোনের public key বসাও। Nano-তে `Ctrl+O`, `Enter`, `Ctrl+X` দিয়ে সেভ করো।

```conf
trust-anchors {
    campus.test. static-key 257 3 13 "CAMPUS_PUBLIC_KEY";
    library.test. static-key 257 3 13 "LIBRARY_PUBLIC_KEY";
};
```

![Nano-তে trust anchor](../docs/images/09-trust-anchor.png)

```bash
delv @"$SERVER_IP" -a campus-trust.conf +root=campus.test. campus.test. A
delv @"$SERVER_IP" -a campus-trust.conf +root=library.test. library.test. A
```

`fully validated` মানে `delv` trust anchor দিয়ে signature যাচাই করেছে। অন্য client-এ যাচাই করতে শুধু public trust file কপি করো। Signing-এর private key BIND সার্ভারে থাকবে। [BIND DNSSEC Guide](https://bind9.readthedocs.io/en/stable/dnssec-guide.html)

![delv-এ fully validated](../docs/images/10-dnssec-validation.png)

<a name="dashboard-install"></a>

## ৫. সদস্য ৫ — Dashboard ও লাইভ পরিবর্তন দেখাও · Medium

এই ধাপে দুইটি নতুন frontend ফাইল ও একটি নতুন Nginx site বসে। Ubuntu-র `/etc/nginx/nginx.conf` এবং package-এর default site রেখে দাও।

| Repo থেকে | Ubuntu-তে |
|---|---|
| `frontend/index.html` | `/opt/campus-dns-dashboard/index.html` |
| `frontend/dns.js` | `/opt/campus-dns-dashboard/dns.js` |
| `config/nginx/campus-dns-dashboard.conf` | `/etc/nginx/sites-available/campus-dns-dashboard` |

```bash
sudo install -d -m 755 /opt/campus-dns-dashboard
sudo install -m 644 frontend/index.html frontend/dns.js /opt/campus-dns-dashboard/
```

প্রথমবার project site বসালে চালাও। আগের project site থাকলে আপডেটের আগে backup রাখো।

```bash
sudo install -b -m 644 config/nginx/campus-dns-dashboard.conf /etc/nginx/sites-available/campus-dns-dashboard
sudo ln -sfn /etc/nginx/sites-available/campus-dns-dashboard /etc/nginx/sites-enabled/campus-dns-dashboard
sudo nginx -t
```

Config test সফল হলে চালাও।

```bash
sudo systemctl enable --now nginx
sudo systemctl reload nginx
systemctl is-active named nginx
```

### Public dashboard খোলো

[Firewall গাইড](../config/README.md#public-mode) অনুযায়ী TCP `8080` চালু করো। Client-এর Terminal-এ আগের মতো `SERVER_IP` সেট করে চালাও।

```bash
curl -fsSI "http://$SERVER_IP:8080/"
```

`200 OK` এলে অন্য মেশিনের browser-এ `http://SERVER_IP:8080/` লিখে নিজের public IPv4 বসাও।

Browser-এ **Domain name** থেকে মূল ডোমেইনটি বেছে নাও। **Record type** থেকে `A`, `AAAA`, `CNAME` বা `MX` নিয়ে **Run lookup** চাপো। `CNAME` নিলে পেজ নির্বাচিত ডোমেইনের `www` alias query করে। **Request DNSSEC records** টিক দিলে BIND-এর signature দেখাবে। [Dashboard code guide](../frontend/README.md)

### লাইভ রেকর্ড বদলে আবার lookup

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
```

Server-এ বর্তমান `@ IN A` মান লিখে রাখো। সাময়িকভাবে `192.0.2.11` বসিয়ে SOA serial এক বাড়াও ও সেভ করো।

![আগের ডেমোতে zone IP ও serial edit](../docs/images/11-zone-edit.png)

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
```

Client-এর Terminal-এ চালাও।

```bash
dig @"$SERVER_IP" campus.test. A +short
```

Browser-এ `campus.test` ও `A` বেছে আবার **Run lookup** চাপো। নতুন IP `192.0.2.11` দেখবে। সময় থাকলে সদস্য ৪-এর `delv` আবার চালাও।

![Zone reload-এর পরে নতুন IP](../docs/images/12-live-reload.png)

ডেমো শেষে আগের public IPv4 ফিরিয়ে SOA serial আরও এক বাড়াও, config check ও reload করো।

![ডেমোর পরে IP ফিরিয়ে যাচাই](../docs/images/13-demo-reset.png)

## সমস্যা হলে

| সমস্যা | কোথায় দেখবে |
|---|---|
| `named-checkconf` ব্যর্থ | যে ফাইল ও line number দেখায় সেটি ঠিক করে আবার check করো। |
| `dig` উত্তর পাচ্ছে না | `systemctl status named --no-pager` ও `sudo journalctl -u named -n 30 --no-pager`। |
| Dashboard-এ HTTP `502` | Server-এ `systemctl status named nginx --no-pager` এবং `sudo tail -n 20 /var/log/nginx/error.log` দেখো। |
| `delv` validate করছে না | এই সার্ভারের public key দিয়ে `campus-trust.conf` বানিয়েছ কি না আর `RRSIG` আসছে কি না দেখো। |
| Reload-এর পর পুরোনো IP | চালু zone file, বাড়ানো SOA serial ও `rndc reload campus.test`-এর ফল মিলিয়ে দেখো। |

![আগের ডেমোতে named আবার চালু করা](../docs/images/14-service-recovery.png)

<a name="update-existing"></a>

## আগের Campus DNS Lab থাকলে

`OS-Project`-এর `main` branch-এ `git pull --ff-only origin main` চালাও। চালু ফাইলের backup রাখো। আগের নিজের রেকর্ড থাকলে নতুন ফাইল পুরোটা কপি করার আগে সেগুলো মিলিয়ে নাও।

- আগের এক-জোন সেটআপে নতুন `db.library.test` কপি করো।

  ```bash
  sudo install -m 644 config/bind/db.library.test /var/lib/bind/campus-dns/
  ```

  চালু `/etc/bind/campus-dns.zones.conf`-এ [repo-র library.test block](../config/bind/campus-dns.zones.conf#L10-L17) যোগ করো। জোনটি আগে থেকে থাকলে তার settings মিলিয়ে নাও। একই নামে দ্বিতীয় block যোগ করো না।
- নতুন zone file-এ public IPv4 বসাও। কোনো বিদ্যমান জোন edit করলে SOA serial বাড়াও। `campus-trust.conf`-এ দুইটি জোনের public key রাখো।
- পুরোনো project settings থাকলে [public config](../config/README.md) অনুযায়ী project options ও site config আপডেট করো। `sudo named-checkconf -z` ও `sudo nginx -t` সফল হলে `sudo rndc reconfig`, `sudo rndc reload campus.test` ও `sudo systemctl restart nginx` চালাও। আগের `8080` listener-এর ঠিকানা বদলালে restart নতুন socket চালু করে।
- সদস্য ৫-এর প্রথম command block দিয়ে নতুন HTML ও JavaScript কপি করো। পুরোনো Python dashboard service চালু থাকলে `sudo systemctl disable --now campus-dns-dashboard` দিয়ে বন্ধ করো।
