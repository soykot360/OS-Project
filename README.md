# Campus DNS Lab

ব্রাউজার থেকে DNS query করতে চাইলে [Nginx dashboard-এর Docker ও Ubuntu সেটআপ](frontend/README.md) দেখো। এতে domain ও record filter, DNSSEC যাচাই এবং লাইভ রেকর্ড পরিবর্তনের ডেমো আছে।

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

`ls bind`-এ `named.conf.options`, `named.conf.local`, `db.campus.test`, `db.library.test` ও `db.192.0.2` দেখাবে। পুরোনো লোকাল স্ক্রিনশটে শুরুর তিনটি ফাইল দেখা যায়। পরের ধাপের কমান্ডগুলো এই `OS-Project` ফোল্ডার থেকেই চালাও।

![GitHub clone, OS-Project ফোল্ডারে প্রবেশ এবং তিনটি BIND ফাইলের তালিকা](docs/images/04-clone.png)

## ৩. ক্লোন করা ফাইলগুলো BIND-এর জায়গায় বসাও

| ক্লোন করা ফোল্ডারের ফাইল | Ubuntu-তে যেখানে বসবে | কাজ |
|---|---|---|
| `bind/named.conf.options` | `/etc/bind/named.conf.options` | BIND-কে `127.0.0.1`-এ শুনতে বলে |
| `bind/named.conf.local` | `/etc/bind/named.conf.local` | `campus.test` জোন ও DNSSEC সেট করে |
| `bind/db.campus.test` | `/var/lib/bind/campus-dns/db.campus.test` | জোনের DNS রেকর্ড রাখে |
| `bind/db.library.test` | `/var/lib/bind/campus-dns/db.library.test` | `library.test`-এর forward lookup |
| `bind/db.192.0.2` | `/var/lib/bind/campus-dns/db.192.0.2` | নমুনা IPv4 ঠিকানার reverse lookup |

নতুন Ubuntu ল্যাব মেশিনে প্রথমবার একে একে চালাও। `install -b` আগের ফাইল থাকলে `~` ব্যাকআপ রাখে।

```bash
sudo install -b -m 644 bind/named.conf.options /etc/bind/named.conf.options
sudo install -b -m 644 bind/named.conf.local /etc/bind/named.conf.local
sudo install -d -o bind -g bind /var/lib/bind/campus-dns
sudo install -b -m 644 bind/db.campus.test /var/lib/bind/campus-dns/db.campus.test
sudo install -b -m 644 bind/db.library.test /var/lib/bind/campus-dns/db.library.test
sudo install -b -m 644 bind/db.192.0.2 /var/lib/bind/campus-dns/db.192.0.2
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

একটা Ubuntu PC-তেই সবাই ১ থেকে ৫ ক্রমে ডেমো দেবে। ক্লাসের আগে BIND ইনস্টল, config ও zone file কপি ও DNSSEC trust anchor তৈরি করে রাখো। রিহার্সাল শেষে `portal`-এর IPv4 `192.0.2.10` রাখো, যাতে শেষ সদস্য সবার সামনে IP বদলাতে পারে।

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

এই অংশে `campus.test` জোনের IPv4 DNS endpoint নির্দিষ্ট client-এর জন্য খোলা হবে। টিমমেটরা নিজের মেশিন থেকে `dig @$SERVER_IP` দিয়ে সরাসরি query করবে। `AAAA` রেকর্ডও এই IPv4 সংযোগে দেখা যাবে। VPS-এ private network বা VPN দিয়ে ডেমো করো। Public IP দিয়ে করলে অনুমোদিত client-এর source IP-তে access সীমিত রাখো।

শুরুর আগে সার্ভারে ধাপ ১–৬ শেষ করো এবং `127.0.0.1`-এ লোকাল ডেমো চলছে কি না দেখে নাও। কমান্ড চালানোর আগে Server ও Client আলাদা করে চিনে নাও।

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
printf '%s\n' "$SSH_CONNECTION"
```

সরাসরি SSH ও DNS একই client থেকে একই পথে গেলে প্রথম ঠিকানাটি `CLIENT_IP` হিসেবে ব্যবহার করো। SSH proxy বা jump host থাকলে ওই ঠিকানা DNS query-র source IP থেকে আলাদা হতে পারে। VPN বা provider-এর private network দিয়ে query করলে client-এর সেই VPN বা private ঠিকানা `CLIENT_IP`। বাসার internet-এর public IP বদলাতে পারে, আবার অনেক গ্রাহক একই public IP ভাগ করতে পারে। তাই VPS-এ VPN বা private network বেশি নিরাপদ। VPN সেটআপ এই গাইডের বাইরে।

**`LISTEN_IP` — Server-এ চালাও।** `CLIENT_IP`-এর জায়গায় একটি client-এর IP বসাও।

```bash
ip -4 route get CLIENT_IP
```

আউটপুটে `src`-এর পরের ঠিকানাটি `LISTEN_IP`। যেমন `192.168.1.60 dev enp0s3 src 192.168.1.50` হলে `LISTEN_IP` হলো `192.168.1.50`। Client সরাসরি এই interface-এ query পাঠালে `SERVER_IP` ও `LISTEN_IP` একই। Public IP-তে cloud NAT থাকলে inbound DNS যে private interface-এ পৌঁছায়, `ip -4 -br addr` দিয়ে সেই ঠিকানাটি দেখে `LISTEN_IP` দাও। সে ক্ষেত্রে client public `SERVER_IP`-এ query পাঠাবে।

### খ. BIND খোলার আগে firewall-এ client সীমিত করো (Server)

DNS-এর জন্য UDP ও TCP port 53 দুটোই লাগবে। সার্ভারে আগে থেকে পরিচালিত firewall থাকলে সেটির নিয়মেই নিচের source ও destination সীমা প্রয়োগ করো। UFW উদাহরণটি আলাদা ল্যাব server বা UFW দিয়ে পরিচালিত VPS-এর জন্য।

```bash
sudo apt install ufw
sudo ufw status verbose
```

VPS-এ SSH দিয়ে ঢুকে থাকলে বর্তমান SSH source আর আসল port দেখো। `$SSH_CONNECTION`-এ প্রথম মানটি source IP এবং শেষটি server-এর SSH port। UFW চালু করার আগে এই সংযোগের জন্য কার্যকর allow rule আছে কি না নিশ্চিত করো। প্রয়োজন হলে `SSH_SOURCE` ও `SSH_PORT` বদলে নিচের rule দাও।

```bash
printf '%s\n' "$SSH_CONNECTION"
sudo ufw allow from SSH_SOURCE to any port SSH_PORT proto tcp
```

প্রতিটি অনুমোদিত `CLIENT_IP` বা subnet-এর জন্য `LISTEN_IP`-এ এই দুইটি rule দাও। সব placeholder নিজের মান দিয়ে বদলাও।

```bash
sudo ufw allow from CLIENT_IP to LISTEN_IP port 53 proto udp
sudo ufw allow from CLIENT_IP to LISTEN_IP port 53 proto tcp
sudo ufw status numbered
```

UFW আগে বন্ধ থাকলে `grep '^DEFAULT_INPUT_POLICY=' /etc/default/ufw` দিয়ে incoming policy দেখো। আলাদা ল্যাব সার্ভারে `DROP` বা `REJECT` থাকলে অননুমোদিত inbound packet আটকাবে। VPS-এ console access ও SSH rule নিশ্চিত করে `sudo ufw enable` চালাও এবং বর্তমান SSH session খোলা রেখে দ্বিতীয় session দিয়ে ঢুকে দেখো। চালু VPS-এ default policy পরিবর্তন করার আগে বিদ্যমান service ও SSH access যাচাই করো। `sudo ufw status verbose` ও `sudo ufw status numbered` দিয়ে confirm করো যে incoming default deny এবং কোনো বিস্তৃত rule অন্য client-কে এই endpoint-এ ঢুকতে দিচ্ছে না। বিদ্যমান broad rule থাকলে firewall-এর দায়িত্বে থাকা ব্যক্তির সঙ্গে ঠিক করে তারপর BIND-এর network listener খোলো। [Ubuntu firewall guide](https://ubuntu.com/server/docs/how-to/security/firewalls/)

VPS-এ cloud firewall থাকলে BIND চালুর আগে নিচের নিয়মগুলোও মিলিয়ে নাও।

| স্তর | কোথায় সেট করবে | কী দেবে |
|---|---|---|
| Cloud firewall | Provider-এর control panel | Public বা provider-private endpoint-এ UDP ও TCP 53-এর source হিসেবে অনুমোদিত client IP `/32` বা নির্দিষ্ট private CIDR দাও। SSH-এর বিদ্যমান অনুমতি সংরক্ষণ করো। |
| Host firewall | VPS-এ UFW বা বিদ্যমান firewall | অনুমোদিত source থেকে `LISTEN_IP`-এর UDP ও TCP 53 allow করো। |
| BIND | `/etc/bind/named.conf.options` | পরের ধাপে একই `CLIENT_IP` বা subnet `allow-query`-তে দাও। |

VPN-এর ভেতর দিয়ে DNS query গেলে public interface-এ port 53-এর inbound rule দেওয়ার দরকার নেই। VPN-এর সংযোগের জন্য provider ও VPN-এর নিয়ম অনুসরণ করো।

### গ. BIND-এর লাইন বদলাও (Server)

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

কনফিগ চেক করে চলমান BIND-কে নতুন listener ও allowlist পড়তে বলো।

```bash
sudo named-checkconf -z
sudo rndc reconfig
systemctl is-active named
ss -lntu 'sport = :53'
```

`ss`-এর তালিকায় `127.0.0.1:53`-এর পাশাপাশি `LISTEN_IP:53` থাকলে BIND নেটওয়ার্কে শুনছে। `LISTEN_IP:53` না থাকলে interface-এ ঠিকানাটি আছে কি না এবং BIND log-এ bind error আছে কি না দেখো।

এবার জোনের `ns1` রেকর্ড client-এর নাগালের ঠিকানায় নাও।

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
```

১২ নম্বর `ns1` লাইনে `127.0.0.1`-এর জায়গায় `SERVER_IP` বসাও এবং ওপরে serial এক বাড়াও। `portal`, `www`, `MX` ও `mail`-এর উদাহরণ রেকর্ড বদলাবে না।

```text
                 2       ; serial: increase after edits
ns1     IN A     192.168.1.50
```

ওপরের `2` ও `192.168.1.50` উদাহরণ। ধাপ ৭ আগে করে থাকলে serial আগের মানের চেয়ে এক বেশি দাও। সেভ করে ধাপ ৭-এর মতো জোন reload করো। চালু zone file বদলানোর পর `rndc reload campus.test` দিয়ে পরিবর্তনটি প্রয়োগ করো।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
dig @127.0.0.1 ns1.campus.test. A +short
```

শেষ লাইনে `SERVER_IP` দেখালে জোন আপডেট হয়েছে।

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

বিশ্বস্ত SSH session থেকে সার্ভারের public key নাও। **Client**-এ একই নামের ফাইল বানাও এবং সার্ভারের তিনটি লাইন হুবহু বসাও। `Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করো।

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

### যাচাইয়ের পরিধি

Ubuntu 24.04 ও BIND 9.18 দিয়ে আলাদা নেটওয়ার্কে অনুমোদিত ও অননুমোদিত client পরীক্ষা করা হয়েছে। Ubuntu 26.04 ও BIND 9.20-এ লোকাল ডেমো পরীক্ষা করা হয়েছে। VPS-এর NAT ও firewall নিয়ম আলাদা ল্যাব নেটওয়ার্কে যাচাই করা হয়েছে। নিজস্ব VPS-এ ডেমোর আগে provider-এর firewall দিয়ে একই client query চালাও।

### আবার শুধু লোকাল মোডে ফেরা (Server)

`/etc/bind/named.conf.options`-এর দুটো লাইন আবার `listen-on { 127.0.0.1; };` ও `allow-query { 127.0.0.1; };` করো। তারপর `sudo named-checkconf -z` ও `sudo rndc reconfig` চালাও। Zone file-এ `ns1`-কে `127.0.0.1` করে serial এক বাড়াও এবং `sudo named-checkconf -z` ও `sudo rndc reload campus.test` চালাও। Firewall-এ এই ল্যাবের জন্য যোগ করা DNS rule-গুলো সরাও। UFW-এর ক্ষেত্রে `sudo ufw status numbered` দেখে সংশ্লিষ্ট rule-এর নম্বর নিশ্চিত করে `sudo ufw delete NUMBER` চালাও। একাধিক rule থাকলে নম্বর প্রতিবার নতুন করে চেক করো। VPS-এ এই ল্যাবের জন্য যোগ করা cloud DNS rule-ও সরাও।

## সমস্যা হলে কী দেখবে

| যা দেখছ | কী করবে |
|---|---|
| `bind/... No such file or directory` | `cd OS-Project` করে `ls bind` দিয়ে দেখো তুমি ঠিক ফোল্ডারে আছ কি না। |
| `named-checkconf`-এ error | আউটপুটে যে ফাইল ও লাইন দেখায় সেটি আগে ঠিক করো। তারপর আবার চেক করো। |
| DNS query-তে connection refused | `systemctl status named --no-pager` ও `sudo journalctl -u named -n 30 --no-pager` দেখো। |
| `delv`-এ `fully validated` আসে না | `campus-trust.conf`-এ এই মেশিনের তৈরি public key বসিয়েছ কি না আর query-তে `RRSIG` আসছে কি না দেখো। |
| Reload-এর পরও পুরোনো IP | চালু zone file-এর IP এবং SOA serial চেক করো। কয়েক সেকেন্ড পর `dig` আবার চালাও। |
| Client-এ `timed out` বা `no servers could be reached` | Server-এ `ss -lntu 'sport = :53'`-এ `LISTEN_IP:53` আছে কি না এবং `sudo ufw status numbered`-এ `CLIENT_IP` আছে কি না দেখো। VPS-এ cloud firewall-এর UDP ও TCP 53 নিয়মও দেখো। |
| Client-এ `campus.test` query-তে `status: REFUSED` | Server-এ `sudo journalctl -u named -n 30 --no-pager` চালিয়ে `denied` লাইনে query-র source IP দেখো। সেটি অনুমোদিত client-এর ঠিকানা কি না যাচাই করে প্রয়োজনে allowlist আপডেট করো। |
| `ns1.campus.test.` এখনো `127.0.0.1` দেখায় | Zone file-এ `ns1` লাইন বদলে serial বাড়িয়েছ কি না দেখো। তারপর `sudo rndc reload campus.test` চালাও। |
| আগে চলছিল, এখন নেটওয়ার্ক মোডে উত্তর আসে না | DHCP-তে সার্ভার বা client-এর IP বদলাতে পারে। ঠিকানাগুলো আবার খুঁজে `listen-on`, `allow-query`, `ns1` ও firewall নিয়ম আপডেট করো। |
| Restart-এর পরে `campus.test` লোড হয় না, log-এ `journal out of sync with zone` | zone file, journal এবং DNSSEC key-এর কপি রাখো। সর্বশেষ চালু source zone-এর backup থাকলে সেটি ফিরিয়ে কনফিগ যাচাই করো। Backup না থাকলে log-এ কোন ফাইলের journal দেখাচ্ছে তা নিশ্চিত করে [BIND-এর journal নির্দেশনা](https://bind9.readthedocs.io/en/v9.18.45/chapter6.html) অনুসরণ করো। |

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
