# Campus DNS Lab

Ubuntu-র সাধারণ BIND 9 সার্ভিস দিয়ে `campus.test` চালাব। শিক্ষককে IP, alias, mail record আর DNSSEC দেখাব। পুরো ডেমো একটা Ubuntu 24.04 LTS PC বা Ubuntu VM-এই হবে। প্রথমবার প্যাকেজ ইনস্টলের জন্য ইন্টারনেট ও `sudo` লাগবে।

## শুরু করার আগে

Ubuntu 24.04 LTS PC বা VM-এ Terminal খোলো। নিচের স্ক্রিনশটগুলো `ubuntu-24.04-lts` hostname-এর নতুন Ubuntu 24.04 VM-এ এই গাইডের কমান্ড চালানোর সময় তোলা। Hostname, Ubuntu সংস্করণ ও systemd দেখতে চালাও।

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

## সমস্যা হলে কী দেখবে

| যা দেখছ | কী করবে |
|---|---|
| `bind/... No such file or directory` | `cd OS-Project` করে `ls bind` দিয়ে দেখো তুমি ঠিক ফোল্ডারে আছ কি না। |
| `named-checkconf`-এ error | আউটপুটে যে ফাইল ও লাইন দেখায় সেটি আগে ঠিক করো। তারপর আবার চেক করো। |
| DNS query-তে connection refused | `systemctl status named --no-pager` ও `sudo journalctl -u named -n 30 --no-pager` দেখো। |
| `delv`-এ `fully validated` আসে না | `campus-trust.conf`-এ এই মেশিনের তৈরি public key বসিয়েছ কি না আর query-তে `RRSIG` আসছে কি না দেখো। |
| Reload-এর পরও পুরোনো IP | চালু zone file-এর IP এবং SOA serial চেক করো। কয়েক সেকেন্ড পর `dig` আবার চালাও। |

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
