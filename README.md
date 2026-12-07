# Campus DNS Lab

Ubuntu-র সাধারণ BIND 9 সার্ভিস দিয়ে `campus.test` চালাব। শিক্ষককে IP, alias, mail record আর DNSSEC দেখাব। ডিফল্ট ডেমো একটা Ubuntu PC বা Ubuntu VM-এই হবে। প্রথমবার প্যাকেজ ইনস্টলের জন্য ইন্টারনেট ও `sudo` লাগবে।

Ubuntu 24.04 LTS (BIND 9.18) ও Ubuntu 26.04 LTS (BIND 9.20)-এ একই কমান্ড চলে। ল্যাবটা তিনভাবে চালানো যায়।

| পরিবেশ | Server | Client | কোন ধাপ |
|---|---|---|---|
| ১. লোকাল ল্যাপটপ বা VM (ডিফল্ট) | এই মেশিন | একই মেশিন, `dig @127.0.0.1` | ধাপ ১–৭ |
| ২. LAN সার্ভার | LAN-এর একটি Ubuntu মেশিন | একই নেটওয়ার্কের দ্বিতীয় মেশিন, `dig @$SERVER_IP` | ধাপ ১–৬, তারপর নিচের **নেটওয়ার্ক মোড** |
| ৩. Remote Ubuntu VPS | VPS | Private network, VPN বা অনুমোদিত IP-র client, `dig @$SERVER_IP` | ধাপ ১–৬, তারপর **নেটওয়ার্ক মোড** ও cloud firewall |

## শুরু করার আগে

Ubuntu 24.04 LTS বা 26.04 LTS PC বা VM-এ Terminal খোলো। ধাপ ১–৭, ৫ জনের কাজ ও সমস্যা সমাধানের সব স্ক্রিনশট **লোকাল Ubuntu walkthrough**: `ubuntu-24.04-lts` hostname-এর নতুন Ubuntu 24.04 VM-এ server ও client একই মেশিনে রেখে এই গাইডের কমান্ড চালানোর সময় তোলা। Ubuntu 26.04-এ সংস্করণের সংখ্যা আলাদা দেখাবে, কমান্ড একই। Hostname, Ubuntu সংস্করণ ও systemd দেখতে চালাও।

```bash
hostnamectl --static
cat /etc/os-release
ps -p 1 -o comm=
```

![ubuntu-24.04-lts hostname, Ubuntu 24.04 LTS সংস্করণ এবং systemd চালু থাকার Terminal স্ক্রিনশট](docs/images/00-ubuntu.png)

## ১. Ubuntu-তে Git ও BIND ইনস্টল করো

প্রথমে প্যাকেজের তালিকা আপডেট করো।

```bash
sudo apt update
```

![Ubuntu Terminal-এ sudo apt update চালানোর স্ক্রিনশট](docs/images/01-apt-update.png)

তারপর Git, BIND এবং ডেমোর tools ইনস্টল করো।

```bash
sudo apt install git ca-certificates bind9 bind9-utils bind9-dnsutils nano
```

`Do you want to continue?` এলে `Y` দিয়ে Enter চাপো।

![sudo apt install চালানোর পর প্যাকেজের তালিকা ও নিশ্চিত করার prompt](docs/images/02-apt-install.png)

ইনস্টল শেষ হলে প্যাকেজের নাম ও সংস্করণ দেখো।

```bash
dpkg-query -W bind9 bind9-utils bind9-dnsutils
```

![ইনস্টল হওয়া BIND প্যাকেজের নাম ও সংস্করণের স্ক্রিনশট](docs/images/03-package-versions.png)

## ২. GitHub থেকে প্রজেক্ট ক্লোন করো

```bash
git clone https://github.com/soykot360/OS-Project.git
cd OS-Project
ls bind
```

`ls bind`-এ `named.conf.options`, `named.conf.local` ও `db.campus.test` দেখাবে। পরের ধাপের কমান্ডগুলো এই `OS-Project` ফোল্ডার থেকেই চালাও।

![GitHub clone, OS-Project ফোল্ডারে প্রবেশ এবং তিনটি BIND ফাইলের তালিকা](docs/images/04-clone.png)

## ৩. ক্লোন করা ফাইলগুলো BIND-এর জায়গায় বসাও

| ক্লোন করা ফোল্ডারের ফাইল | Ubuntu-তে যেখানে বসবে | কাজ |
|---|---|---|
| `bind/named.conf.options` | `/etc/bind/named.conf.options` | BIND-কে `127.0.0.1`-এ শুনতে বলে |
| `bind/named.conf.local` | `/etc/bind/named.conf.local` | `campus.test` জোন ও DNSSEC সেট করে |
| `bind/db.campus.test` | `/var/lib/bind/campus-dns/db.campus.test` | জোনের DNS রেকর্ড রাখে |

নতুন Ubuntu ল্যাব মেশিনে প্রথমবার একে একে চালাও। `install -b` আগের ফাইল থাকলে `~` ব্যাকআপ রাখে।

```bash
sudo install -b -m 644 bind/named.conf.options /etc/bind/named.conf.options
sudo install -b -m 644 bind/named.conf.local /etc/bind/named.conf.local
sudo install -d -o bind -g bind /var/lib/bind/campus-dns
sudo install -b -m 644 bind/db.campus.test /var/lib/bind/campus-dns/db.campus.test
ls -l /etc/bind/named.conf.{options,local} /var/lib/bind/campus-dns/db.campus.test
```

![তিনটি config ও zone file সঠিক গন্তব্যে কপি করার কমান্ড ও ফল](docs/images/05-copy-config.png)

## ৪. কনফিগ চেক করে BIND চালু করো

```bash
sudo named-checkconf -z
```

`campus.test` লোড হলে এবং কোনো error না এলে নিচের কমান্ড দিয়ে BIND restart করো।

```bash
sudo systemctl restart named
systemctl status named --no-pager
```

`active (running)` দেখলে `127.0.0.1:53`-এ ডেমো চালাতে পারবে।

![named-checkconf, systemctl restart named এবং active running অবস্থার আসল স্ক্রিনশট](docs/images/06-start-bind.png)

## ৫. শিক্ষককে রেকর্ড দেখাও

```bash
dig @127.0.0.1 campus.test. SOA +short
dig @127.0.0.1 campus.test. NS +short
dig @127.0.0.1 portal.campus.test. A +short
dig @127.0.0.1 portal.campus.test. AAAA +short
dig @127.0.0.1 www.campus.test. CNAME +short
dig @127.0.0.1 campus.test. MX +short
dig @127.0.0.1 mail.campus.test. A +short
```

| রেকর্ড | কী দেখাবে |
|---|---|
| `A` | `192.0.2.10` |
| `AAAA` | `2001:db8::10` |
| `CNAME` | `portal.campus.test.` |
| `MX` | `10 mail.campus.test.` |

![dig দিয়ে SOA, NS, IPv4, IPv6, alias এবং mail রেকর্ডের উত্তর](docs/images/07-dns-records.png)

## ৬. DNSSEC দেখাও

```bash
dig @127.0.0.1 portal.campus.test. A +dnssec +noall +answer
```

`A` রেকর্ডের সঙ্গে `RRSIG` মানে BIND উত্তরটি সাইন করেছে। Signature যাচাইয়ের জন্য প্রথমবার এই মেশিনের তৈরি public key দিয়ে লোকাল trust anchor বানাও।

```bash
cat /var/lib/bind/campus-dns/Kcampus.test.+*.key
```

`DNSKEY 257 3 13`-এর পরের public key-টা কপি করো। Key-তে স্পেস থাকলে অংশগুলো জুড়ে এক লাইনে লেখো।

![dig-এর RRSIG উত্তর এবং BIND-এর তৈরি public DNSKEY](docs/images/08-dnssec-key.png)

```bash
nano campus-trust.conf
```

নিচের তিন লাইন লিখে `PASTE_PUBLIC_KEY_HERE`-এর জায়গায় তোমার কপি করা key বসাও।

```conf
trust-anchors {
    campus.test. static-key 257 3 13 "PASTE_PUBLIC_KEY_HERE";
};
```

`Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করে বের হও। ছবিতে Ubuntu VM-এর public key আছে। নিজের `Kcampus.test.+*.key` ফাইলের key ব্যবহার করো।

![Nano editor-এ তৈরি campus-trust.conf ও VM-এর public key](docs/images/09-trust-anchor.png)

এবার `OS-Project` ফোল্ডার থেকে চালাও।

```bash
delv @127.0.0.1 -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

`fully validated` এলে signature যাচাই সফল। [BIND 9.18 DNSSEC Guide](https://bind9.readthedocs.io/en/v9.18.41/dnssec-guide.html)

![delv-এর fully validated DNSSEC ফল](docs/images/10-dnssec-validation.png)

## ৭. লাইভ IP বদলে দেখাও

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
```

`portal`-এর `A` রেকর্ড `192.0.2.10` থেকে `192.0.2.11` করো। ওপরে `serial` এক বাড়াও। `Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করে বের হও।

![Nano editor-এ SOA serial ও portal-এর IPv4 বদলানোর স্ক্রিনশট](docs/images/11-zone-edit.png)

কনফিগ চেক, জোন reload ও নতুন IP যাচাই করো।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
dig @127.0.0.1 portal.campus.test. A +short
delv @127.0.0.1 -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

`dig`-এ নতুন IP `192.0.2.11` এবং `delv`-এ আবার `fully validated` দেখাবে। পুরোনো IP এলে কয়েক সেকেন্ড পরে query আবার চালাও।

![rndc reload-এর পর নতুন IP 192.0.2.11 এবং সফল DNSSEC যাচাই](docs/images/12-live-reload.png)

## ৫ জনের কাজ

একটা Ubuntu PC-তেই সবাই ১ থেকে ৫ ক্রমে ডেমো দেবে। ক্লাসের আগে BIND ইনস্টল, তিনটি ফাইল কপি ও DNSSEC trust anchor তৈরি করে রাখো। রিহার্সাল শেষে `portal`-এর IPv4 `192.0.2.10` রাখো, যাতে শেষ সদস্য সবার সামনে IP বদলাতে পারে।

এই অংশ লোকাল ডেমোর। LAN বা VPS-এ ডেমো দিলে **নেটওয়ার্ক ডেমোতে ৫ জনের কাজ** অংশ দেখো।

### সদস্য ১ — Ubuntu সেটআপ ও সার্ভার

- **প্রস্তুতি** — README-এর ১–৪ নম্বর ধাপ অনুসরণ করে Git ও BIND ইনস্টল করবে, repo ক্লোন করবে এবং config ও zone file বসাবে।
- **ব্যাখ্যা** — BIND-এর `named` সার্ভিস এই মেশিনে `127.0.0.1` থেকে `campus.test`-এর DNS query নেয়।
- **ডেমোয় দেখাবে** — প্রথম কমান্ডে জোন লোড হচ্ছে, দ্বিতীয়টিতে সার্ভিস `active (running)`।

```bash
sudo named-checkconf -z
systemctl status named --no-pager
```

![সার্ভিস সেটআপের স্ক্রিনশট](docs/images/06-start-bind.png)

### সদস্য ২ — Zone file, `SOA`, `NS`, `A` ও `AAAA`

- **প্রস্তুতি** — `/var/lib/bind/campus-dns/db.campus.test` খুলে `SOA`, `NS` ও `portal`-এর দুইটি IP রেকর্ড খুঁজে রাখবে।
- **ব্যাখ্যা** — `SOA`-র serial জোনের সংস্করণ জানায়। `NS` রেকর্ড authoritative name server-এর নাম দেয়। `A` দেয় IPv4, আর `AAAA` দেয় IPv6।
- **ডেমোয় দেখাবে** — `NS`-এ `ns1.campus.test.` এবং `portal`-এর দুইটি query-তে `192.0.2.10` ও `2001:db8::10`।

```bash
dig @127.0.0.1 campus.test. SOA +short
dig @127.0.0.1 campus.test. NS +short
dig @127.0.0.1 portal.campus.test. A +short
dig @127.0.0.1 portal.campus.test. AAAA +short
```

![জোন ও IP query-এর স্ক্রিনশট](docs/images/07-dns-records.png)

### সদস্য ৩ — `CNAME` ও `MX`

- **প্রস্তুতি** — Zone file-এ `www`, ডোমেইনের `MX` এবং `mail`-এর `A` রেকর্ড মিলিয়ে নেবে।
- **ব্যাখ্যা** — `www` হলো `portal`-এর alias। `MX` জানায় এই ডোমেইনের মেইল কোন host-এর দিকে যাবে। `10` হলো সেই host-এর priority।
- **ডেমোয় দেখাবে** — `www` থেকে `portal.campus.test.`, `MX` থেকে `10 mail.campus.test.`, আর `mail`-এর IPv4 `192.0.2.20`।

```bash
dig @127.0.0.1 www.campus.test. CNAME +short
dig @127.0.0.1 campus.test. MX +short
dig @127.0.0.1 mail.campus.test. A +short
```

![Alias ও mail query-এর স্ক্রিনশট](docs/images/07-dns-records.png)

### সদস্য ৪ — DNSSEC signature ও validation

- **প্রস্তুতি** — এই README-এর **DNSSEC দেখাও** অংশ অনুসরণ করে ডেমো মেশিনের public key দিয়ে repo ফোল্ডারে `campus-trust.conf` তৈরি করবে।
- **ব্যাখ্যা** — BIND DNS উত্তরে `RRSIG` দেয়। `delv` লোকাল trust anchor ব্যবহার করে ওই signature যাচাই করে।
- **ডেমোয় দেখাবে** — `dig`-এর উত্তরে `A` ও `RRSIG` রেকর্ড এবং `delv`-এর আউটপুটে `fully validated`।

```bash
dig @127.0.0.1 portal.campus.test. A +dnssec +noall +answer
delv @127.0.0.1 -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

![DNSSEC validation-এর স্ক্রিনশট](docs/images/10-dnssec-validation.png)

### সদস্য ৫ — IP বদল, reload ও আবার টেস্ট

- **প্রস্তুতি** — প্রথমে `dig @127.0.0.1 portal.campus.test. A +short` চালিয়ে `192.0.2.10` নিশ্চিত করবে। তারপর `sudo nano /var/lib/bind/campus-dns/db.campus.test` দিয়ে ফাইল খুলবে।
- **ডেমোর ধাপ** — `portal`-এর `A` রেকর্ড `192.0.2.11` করবে, বর্তমান SOA serial এক বাড়াবে এবং ফাইল সেভ করবে। নিচের প্রথম কমান্ডে কোনো error এলে ঠিক করে তারপর reload করবে।
- **ব্যাখ্যা** — Reload-এর পরে একই নামের query-তে নতুন IP `192.0.2.11` এসেছে। পুরোনো IP এলে কয়েক সেকেন্ড পরে query আবার চালাবে।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
dig @127.0.0.1 portal.campus.test. A +short
```

![লাইভ IP পরিবর্তনের স্ক্রিনশট](docs/images/12-live-reload.png)

### পরের ডেমোর জন্য IP ফিরিয়ে রাখো

চালু zone file-এ `portal`-এর `A` রেকর্ড `192.0.2.10` করে SOA serial আরও এক বাড়াও। সেভ করে একইভাবে কনফিগ চেক ও জোন reload করো।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
dig @127.0.0.1 portal.campus.test. A +short
delv @127.0.0.1 -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

![ডেমোর পর portal-এর IP 192.0.2.10 ফিরিয়ে DNSSEC আবার যাচাই](docs/images/13-demo-reset.png)

## নেটওয়ার্ক মোড (ঐচ্ছিক): LAN বা VPS

এই অংশ ঐচ্ছিক। ডিফল্ট লোকাল সেটআপ যেমন আছে তেমনই থাকবে। এখানে একই BIND-কে নির্দিষ্ট client-এর জন্য খোলা হবে, যাতে টিমমেটরা নিজের মেশিন থেকে `dig @$SERVER_IP` দিয়ে query করতে পারে। Client-এর DNS সেটিং বদলাতে হবে না। Recursion ও zone transfer বন্ধই থাকবে।

শুরুর আগে সার্ভারে ধাপ ১–৬ শেষ করো এবং `127.0.0.1`-এ লোকাল ডেমো চলছে কি না দেখে নাও। প্রতিটি কমান্ডের ওপরে লেখা আছে কোন মেশিনে চালাবে:

- **Server** — যে Ubuntu মেশিনে BIND চলে। LAN-এ সেটি ল্যাবের PC, VPS-এ সেটি VPS।
- **Client** — টিমমেটের দ্বিতীয় Ubuntu মেশিন, যেখান থেকে query যাবে।

### ক. তিনটি ঠিকানা খুঁজে বের করো

| নাম | মানে | উদাহরণ মাত্র, নিজের মান বসাবে |
|---|---|---|
| `CLIENT_IP` | যে client বা subnet query করতে পারবে | LAN: `192.168.1.60` বা পুরো LAN `192.168.1.0/24`; VPS: `198.51.100.7` |
| `SERVER_IP` | Client যে ঠিকানায় server-কে পায় | LAN: `192.168.1.50`; VPS: `203.0.113.25` বা VPS-এর VPN ঠিকানা |
| `LISTEN_IP` | Server-এর নিজের network interface-এর ঠিকানা, যেখানে BIND শুনবে | সাধারণত `SERVER_IP`-এর সমান |

এই গাইডের `192.168.1.x`, `198.51.100.x` ও `203.0.113.x` ঠিকানাগুলো শুধু উদাহরণ। হুবহু কপি করবে না।

**LAN-এ `CLIENT_IP` — Client-এ চালাও।**

```bash
ip -4 -br addr
```

`lo` বাদে `UP` লেখা লাইনে `/`-এর আগের ঠিকানাটি `CLIENT_IP`। যেমন `enp0s3 UP 192.168.1.60/24` হলে `CLIENT_IP` হলো `192.168.1.60`।

**VPS-এ `CLIENT_IP` — Client থেকে SSH দিয়ে VPS-এ ঢুকে Server-এ চালাও।**

```bash
echo "$SSH_CLIENT"
```

প্রথম ঠিকানাটি VPS যে IP থেকে তোমার সংযোগ দেখছে, সেটিই `CLIENT_IP`। VPN (যেমন WireGuard বা Tailscale) বা provider-এর private network দিয়ে query করলে client-এর সেই VPN বা private ঠিকানা `CLIENT_IP`। বাসার internet-এর public IP বদলাতে পারে, আবার অনেক গ্রাহক একই public IP ভাগ করতে পারে। তাই VPS-এ VPN বা private network বেশি নিরাপদ। VPN সেটআপ এই গাইডের বাইরে।

**`LISTEN_IP` — Server-এ চালাও।** `CLIENT_IP`-এর জায়গায় একটি client-এর IP বসাও।

```bash
ip -4 route get CLIENT_IP
```

আউটপুটে `src`-এর পরের ঠিকানাটি `LISTEN_IP`। যেমন `192.168.1.60 dev enp0s3 src 192.168.1.50` হলে `LISTEN_IP` হলো `192.168.1.50`। LAN ও VPN-এ `SERVER_IP` আর `LISTEN_IP` একই। কিছু cloud VPS-এ public IP মেশিনের ভেতরে দেখা যায় না, অর্থাৎ `ip -4 -br addr`-এ public IP থাকে না। তখন `LISTEN_IP` হবে `src`-এর private ঠিকানা, আর client query পাঠাবে public `SERVER_IP`-এ।

### খ. BIND-এর লাইন বদলাও (Server)

```bash
sudo nano /etc/bind/named.conf.options
```

৩ নম্বর `listen-on` আর ৫ নম্বর `allow-query` লাইন বদলাও। `127.0.0.1` রেখে দাও, যাতে সার্ভারের লোকাল ডেমো চলতে থাকে। অন্য কোনো লাইন বদলাবে না। `recursion no;` ও `allow-transfer { none; };` যেমন আছে তেমনই থাকবে।

```conf
    listen-on { 127.0.0.1; LISTEN_IP; };
    allow-query { 127.0.0.1; CLIENT_IP; };
```

LAN-এর উদাহরণ:

```conf
    listen-on { 127.0.0.1; 192.168.1.50; };
    allow-query { 127.0.0.1; 192.168.1.60; };
```

একাধিক client হলে প্রতিটির পরে `;` দাও, যেমন `allow-query { 127.0.0.1; 192.168.1.60; 192.168.1.61; };`। নিজের LAN-এর সব মেশিনকে দিতে চাইলে `192.168.1.0/24` লেখো। VPS-এ `any` বা বড় public range কখনো দিও না। `Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করে বের হও।

কনফিগ চেক করে BIND restart করো।

```bash
sudo named-checkconf -z
sudo systemctl restart named
systemctl is-active named
ss -lntu 'sport = :53'
```

`ss`-এর তালিকায় `127.0.0.1:53`-এর পাশাপাশি `LISTEN_IP:53` থাকলে BIND নেটওয়ার্কে শুনছে। শুধু `127.0.0.1:53` থাকলে `LISTEN_IP` ভুল হয়েছে।

এবার জোনের `ns1` রেকর্ড client-এর নাগালের ঠিকানায় নাও।

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
```

১২ নম্বর `ns1` লাইনে `127.0.0.1`-এর জায়গায় `SERVER_IP` বসাও এবং ওপরে serial এক বাড়াও। `portal`, `www`, `MX` ও `mail`-এর উদাহরণ রেকর্ড বদলাবে না।

```text
                 2       ; serial: increase after edits
ns1     IN A     192.168.1.50
```

ওপরের `2` ও `192.168.1.50` উদাহরণ। ধাপ ৭ আগে করে থাকলে serial আগের মানের চেয়ে এক বেশি দাও। সেভ করে ধাপ ৭-এর মতো জোন reload করো। Zone file বদলের পরে restart নয়, সবসময় `rndc reload` দেবে।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
dig @127.0.0.1 ns1.campus.test. A +short
```

শেষ লাইনে `SERVER_IP` দেখালে জোন আপডেট হয়েছে।

### গ. Firewall-এ শুধু অনুমোদিত client-কে port 53 দাও (Server)

DNS সাধারণত UDP 53 ব্যবহার করে। বড় উত্তর ও `+tcp` query যায় TCP 53 দিয়ে। তাই দুটো port খুলবে, কিন্তু শুধু `CLIENT_IP`-এর জন্য।

```bash
sudo apt install ufw
```

SSH দিয়ে সার্ভারে ঢুকে থাকলে, বিশেষ করে VPS-এ, firewall চালুর আগে SSH খোলা রাখো। না হলে সংযোগ হারাবে।

```bash
sudo ufw allow OpenSSH
```

এবার প্রতিটি `CLIENT_IP`-এর জন্য দুটো নিয়ম দাও, তারপর firewall চালু করো।

```bash
sudo ufw allow from CLIENT_IP to any port 53 proto udp
sudo ufw allow from CLIENT_IP to any port 53 proto tcp
sudo ufw enable
sudo ufw status numbered
```

তালিকায় `53/udp` ও `53/tcp`-এর পাশে শুধু তোমার `CLIENT_IP` দেখাবে। `53`-এর পাশে `Anywhere` থাকলে `sudo ufw delete NUMBER` দিয়ে সেই নিয়ম মুছে দাও। `ufw enable`-এর পরে অনুমতি না দেওয়া সব inbound সংযোগ বন্ধ থাকে।

**VPS-এ host firewall ও cloud firewall একসঙ্গে কাজ করে।** Provider-এর cloud firewall (Security Group, Cloud Firewall ইত্যাদি) VPS-এর বাইরে থাকে, আর `ufw` থাকে VPS-এর ভেতরে। Client-এর packet আগে cloud firewall, তারপর `ufw`, শেষে BIND-এর `allow-query` পার হয়। যেকোনো একটিতে আটকালে উত্তর আসবে না। তাই তিন জায়গাতেই একই `CLIENT_IP` দাও।

| স্তর | কোথায় সেট করবে | কী দেবে |
|---|---|---|
| Cloud firewall | Provider-এর web panel | Inbound UDP 53 ও TCP 53, source `CLIENT_IP/32`। SSH 22 শুধু নিজের IP থেকে। |
| Host firewall | VPS-এ `ufw` | ওপরের দুটো `ufw allow from CLIENT_IP` নিয়ম |
| BIND | `/etc/bind/named.conf.options` | `allow-query { 127.0.0.1; CLIENT_IP; };` |

Cloud firewall-এ source হিসেবে `0.0.0.0/0` বা `Anywhere` দিও না। Provider-এর private network হলে source-এ client-এর private IP দাও। VPN হলে DNS query VPN tunnel-এর ভেতর দিয়ে যায়। তখন cloud firewall-এ শুধু VPN-এর নিজের port লাগে, port 53 খুলবে না। Provider-এর cloud firewall না থাকলে `ufw` ও `allow-query`-ই সুরক্ষা দেয়।

### ঘ. দ্বিতীয় মেশিন থেকে রেকর্ড দেখাও (Client)

Client-এ শুধু `dig` ও `delv` লাগে। BIND বা repo লাগবে না।

```bash
sudo apt update
sudo apt install bind9-dnsutils
```

`192.168.1.50`-এর জায়গায় নিজের `SERVER_IP` বসাও। নতুন Terminal খুললে লাইনটি আবার চালাবে।

```bash
SERVER_IP=192.168.1.50
```

```bash
dig @$SERVER_IP campus.test. SOA +short
dig @$SERVER_IP campus.test. NS +short
dig @$SERVER_IP ns1.campus.test. A +short
dig @$SERVER_IP portal.campus.test. A +short
dig @$SERVER_IP portal.campus.test. AAAA +short
dig @$SERVER_IP www.campus.test. CNAME +short
dig @$SERVER_IP campus.test. MX +short
dig @$SERVER_IP mail.campus.test. A +short
dig @$SERVER_IP portal.campus.test. A +tcp +short
```

`ns1.campus.test.` দেখাবে `SERVER_IP`। বাকি উত্তর লোকাল ডেমোর মতোই: `192.0.2.10`, `2001:db8::10`, `portal.campus.test.`, `10 mail.campus.test.` ও `192.0.2.20`। শেষ লাইন একই query TCP দিয়ে পাঠায়।

সার্ভার যে শুধু নিজের জোনের উত্তর দেয়, তা দেখাও।

```bash
dig @$SERVER_IP example.com. A | grep status
dig @$SERVER_IP campus.test. AXFR
```

প্রথমটিতে `status: REFUSED` মানে recursion বন্ধ। দ্বিতীয়টিতে `Transfer failed.` মানে zone transfer বন্ধ।

### ঙ. দ্বিতীয় মেশিনে DNSSEC যাচাই

ধাপ ৬-এ সার্ভারে যে `campus-trust.conf` বানিয়েছ, তাতে শুধু সার্ভারের public DNSKEY আছে। **Server**-এ `OS-Project` ফোল্ডার থেকে ফাইলটি দেখো।

```bash
cat campus-trust.conf
```

**Client**-এ একই নামের ফাইল বানাও এবং সার্ভারের তিনটি লাইন হুবহু বসাও। `Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করো।

```bash
nano campus-trust.conf
```

একই Terminal থেকে চালাও।

```bash
delv @$SERVER_IP -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

`fully validated` এলে client নিজেই সার্ভারের signature যাচাই করেছে। Signing-এর private key `Kcampus.test.+*.private` শুধু সার্ভারের `/var/lib/bind/campus-dns`-এ থাকবে। এটি client-এ কপি করবে না, Git-এও commit করবে না।

### চ. অনুমতি নেই এমন client উত্তর পায় না

`allow-query` ও `ufw`-এ নেই এমন অন্য একটা মেশিন থেকে চালাও। সেখানেও প্রথমে `SERVER_IP=...` লাইন দিয়ে সার্ভারের ঠিকানা বসাও।

```bash
dig @$SERVER_IP portal.campus.test. A +tries=1 +time=3
```

Firewall আটকালে `timed out` ও `no servers could be reached` দেখাবে। Firewall পার হলেও BIND আটকালে `status: REFUSED` দেখাবে। কোনো অবস্থাতেই `192.0.2.10` আসবে না।

### ছ. লাইভ IP বদল (Server-এ edit, Client-এ যাচাই)

**Server**-এ ধাপ ৭-এর মতো `portal`-এর `A` রেকর্ড `192.0.2.11` করো, serial এক বাড়াও, তারপর চালাও।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
```

**Client**-এ নতুন IP ও DNSSEC আবার যাচাই করো।

```bash
dig @$SERVER_IP portal.campus.test. A +short
delv @$SERVER_IP -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

`192.0.2.11` ও `fully validated` আসবে। ডেমো শেষে **পরের ডেমোর জন্য IP ফিরিয়ে রাখো** অংশের মতো `192.0.2.10` ফেরাও।

### নেটওয়ার্ক ডেমোতে ৫ জনের কাজ

ভূমিকা লোকাল ডেমোর মতোই। শুধু query হবে client থেকে, `127.0.0.1`-এর বদলে `$SERVER_IP`-এ।

| সদস্য | কোন মেশিন | কী দেখাবে |
|---|---|---|
| ১ | Server | `sudo named-checkconf -z`, `systemctl status named --no-pager`, `ss -lntu 'sport = :53'` ও `sudo ufw status numbered`। Port 53 শুধু `CLIENT_IP`-এর জন্য খোলা। |
| ২ | Client | `SOA`, `NS`, `ns1`-এর `SERVER_IP` এবং `portal`-এর `A` ও `AAAA`। |
| ৩ | Client | `www`-এর `CNAME`, `MX`, `mail`-এর `A`, `+tcp` query এবং recursion-এর `REFUSED`। |
| ৪ | Server ও Client | সার্ভারের `campus-trust.conf`-এ শুধু public key, আর client-এর `delv`-এ `fully validated`। |
| ৫ | Server ও Client | সার্ভারে IP বদলে `rndc reload`, client-এ নতুন IP। শেষে `192.0.2.10` ফেরানো। |

### আবার শুধু লোকাল মোডে ফেরা (Server)

`/etc/bind/named.conf.options`-এর দুটো লাইন আবার `listen-on { 127.0.0.1; };` ও `allow-query { 127.0.0.1; };` করো, তারপর `sudo named-checkconf -z` ও `sudo systemctl restart named` চালাও। Zone file-এ `ns1`-কে আবার `127.0.0.1` করে serial এক বাড়াও, তারপর `sudo named-checkconf -z` ও `sudo rndc reload campus.test` চালাও। Firewall-এর DNS নিয়ম মুছতে `sudo ufw status numbered` দেখে বড় নম্বর থেকে শুরু করে `sudo ufw delete NUMBER` চালাও, কারণ প্রতিবার মোছার পর নম্বর বদলে যায়। VPS হলে cloud firewall-এর port 53 নিয়মও মুছে দাও।

## সমস্যা হলে কী দেখবে

| যা দেখছ | কী করবে |
|---|---|
| `bind/... No such file or directory` | `cd OS-Project` করে `ls bind` দিয়ে দেখো তুমি ঠিক ফোল্ডারে আছ কি না। |
| `named-checkconf`-এ error | আউটপুটে যে ফাইল ও লাইন দেখায় সেটি আগে ঠিক করো। তারপর আবার চেক করো। |
| DNS query-তে connection refused | `systemctl status named --no-pager` ও `sudo journalctl -u named -n 30 --no-pager` দেখো। |
| `delv`-এ `fully validated` আসে না | `campus-trust.conf`-এ এই মেশিনের তৈরি public key বসিয়েছ কি না আর query-তে `RRSIG` আসছে কি না দেখো। |
| Reload-এর পরও পুরোনো IP | চালু zone file-এর IP এবং SOA serial চেক করো। কয়েক সেকেন্ড পর `dig` আবার চালাও। |
| Client-এ `timed out` বা `no servers could be reached` | Server-এ `ss -lntu 'sport = :53'`-এ `LISTEN_IP:53` আছে কি না এবং `sudo ufw status numbered`-এ `CLIENT_IP` আছে কি না দেখো। VPS-এ cloud firewall-এর UDP ও TCP 53 নিয়মও দেখো। |
| Client-এ `campus.test` query-তে `status: REFUSED` | `allow-query`-তে client-এর আসল IP নেই। Server-এ `sudo journalctl -u named -n 30 --no-pager` চালিয়ে `denied` লাইনে যে IP দেখায়, সেটি `allow-query` ও `ufw`-এ বসাও। |
| `ns1.campus.test.` এখনো `127.0.0.1` দেখায় | Zone file-এ `ns1` লাইন বদলে serial বাড়িয়েছ কি না দেখো। তারপর `sudo rndc reload campus.test` চালাও। |
| আগে চলছিল, এখন নেটওয়ার্ক মোডে উত্তর আসে না | DHCP-তে সার্ভার বা client-এর IP বদলাতে পারে। ঠিকানাগুলো আবার খুঁজে `listen-on`, `allow-query`, `ns1` ও firewall নিয়ম আপডেট করো। |
| Restart-এর পরে `campus.test` লোড হয় না, log-এ `journal out of sync with zone` | Zone file বদলে `rndc reload` না দিয়ে restart করা হয়েছে। `sudo rm /var/lib/bind/campus-dns/db.campus.test.jnl` চালিয়ে আবার `sudo systemctl restart named` করো। এই ফাইল শুধু unsigned জোনের পরিবর্তনের হিসাব রাখে। Zone file ও DNSSEC key যেমন আছে তেমনই থাকে। |

সার্ভিস বন্ধ থাকলে আগে status আর সাম্প্রতিক log দেখো। কনফিগ ঠিক থাকলে restart করে query চালাও। এই স্ক্রিনশটের জন্য ডেমো VM-এ BIND একবার বন্ধ করে আবার চালানো হয়েছে।

```bash
systemctl is-active named
sudo journalctl -u named -n 8 --no-pager
sudo systemctl restart named
systemctl is-active named
dig @127.0.0.1 portal.campus.test. A +tcp +short
```

![named সার্ভিস inactive থেকে active করা এবং TCP query-তে portal-এর IP পাওয়া](docs/images/14-service-recovery.png)

[Ubuntu BIND setup](https://ubuntu.com/server/docs/how-to/networking/install-dns/)
