# Campus DNS Lab

Ubuntu-র সাধারণ BIND 9 সার্ভিস দিয়ে `campus.test` চালাব। শিক্ষককে IP, alias, mail record আর DNSSEC দেখাব। পুরো ডেমো একটা Ubuntu 24.04 LTS PC বা Ubuntu VM-এই হবে। প্রথমবার প্যাকেজ ইনস্টলের জন্য ইন্টারনেট ও `sudo` লাগবে।

## ১. Ubuntu-তে Git ও BIND ইনস্টল করো

Ubuntu-তে Terminal খুলে চালাও।

```bash
sudo apt update
sudo apt install git bind9 bind9-utils bind9-dnsutils
```

## ২. GitHub থেকে প্রজেক্ট ক্লোন করো

```bash
git clone https://github.com/soykot360/OS-Project.git
cd OS-Project
ls bind
```

`ls bind`-এ `named.conf.options`, `named.conf.local` ও `db.campus.test` দেখাবে। পরের ধাপের কমান্ডগুলো এই `OS-Project` ফোল্ডার থেকেই চালাও।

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
```

## ৪. কনফিগ চেক করে BIND চালু করো

```bash
sudo named-checkconf -z
```

`campus.test` লোড হলে এবং কোনো error না এলে চালাও।

```bash
sudo systemctl restart named
systemctl status named --no-pager
```

`active (running)` দেখলে `127.0.0.1:53`-এ ডেমো চালাতে পারবে।

## ৫. শিক্ষককে রেকর্ড দেখাও

```bash
dig @127.0.0.1 portal.campus.test. A +short
dig @127.0.0.1 portal.campus.test. AAAA +short
dig @127.0.0.1 www.campus.test. CNAME +short
dig @127.0.0.1 campus.test. MX +short
```

| রেকর্ড | কী দেখাবে |
|---|---|
| `A` | `192.0.2.10` |
| `AAAA` | `2001:db8::10` |
| `CNAME` | `portal.campus.test.` |
| `MX` | `10 mail.campus.test.` |

### DNSSEC দেখাও

```bash
dig @127.0.0.1 portal.campus.test. A +dnssec +noall +answer
```

`A` রেকর্ডের সঙ্গে `RRSIG` মানে BIND উত্তরটি সাইন করেছে। Signature যাচাইয়ের জন্য প্রথমবার এই মেশিনের তৈরি public key দিয়ে লোকাল trust anchor বানাও।

1. `cat /var/lib/bind/campus-dns/Kcampus.test.+*.key` চালাও। `DNSKEY 257` দিয়ে যে রেকর্ড আছে, তার `257 3 13`-এর পরের key অংশটা কপি করো। Key-তে স্পেস থাকলে জুড়ে এক লাইনে লেখো।
2. `nano campus-trust.conf` খুলে নিচের তিন লাইন লিখো। `PASTE_PUBLIC_KEY_HERE`-এর জায়গায় কপি করা key বসিয়ে সেভ করো।

```conf
trust-anchors {
    campus.test. static-key 257 3 13 "PASTE_PUBLIC_KEY_HERE";
};
```

3. `delv @127.0.0.1 -a campus-trust.conf +root=campus.test. portal.campus.test. A` চালাও। `fully validated` এলে signature যাচাই সফল। [BIND 9.18 DNSSEC Guide](https://bind9.readthedocs.io/en/v9.18.41/dnssec-guide.html)

### লাইভ IP বদলে দেখাও

1. `sudo nano /var/lib/bind/campus-dns/db.campus.test` খুলে `portal`-এর `A` রেকর্ড `192.0.2.11` করো। ওপরে `serial` এক বাড়াও। `Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করে বের হও।
2. `sudo named-checkconf -z` চালাও। ফল ঠিক থাকলে `sudo rndc reload campus.test` চালাও।
3. `dig @127.0.0.1 portal.campus.test. A +short` চালিয়ে কয়েক সেকেন্ডের মধ্যে নতুন IP দেখাও।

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

### সদস্য ৩ — `CNAME` ও `MX`

- **প্রস্তুতি** — Zone file-এ `www`, ডোমেইনের `MX` এবং `mail`-এর `A` রেকর্ড মিলিয়ে নেবে।
- **ব্যাখ্যা** — `www` হলো `portal`-এর alias। `MX` জানায় এই ডোমেইনের মেইল কোন host-এর দিকে যাবে। `10` হলো সেই host-এর priority।
- **ডেমোয় দেখাবে** — `www` থেকে `portal.campus.test.`, `MX` থেকে `10 mail.campus.test.`, আর `mail`-এর IPv4 `192.0.2.20`।

```bash
dig @127.0.0.1 www.campus.test. CNAME +short
dig @127.0.0.1 campus.test. MX +short
dig @127.0.0.1 mail.campus.test. A +short
```

### সদস্য ৪ — DNSSEC signature ও validation

- **প্রস্তুতি** — এই README-এর **DNSSEC দেখাও** অংশ অনুসরণ করে ডেমো মেশিনের public key দিয়ে repo ফোল্ডারে `campus-trust.conf` তৈরি করবে।
- **ব্যাখ্যা** — BIND DNS উত্তরে `RRSIG` দেয়। `delv` লোকাল trust anchor ব্যবহার করে ওই signature যাচাই করে।
- **ডেমোয় দেখাবে** — `dig`-এর উত্তরে `A` ও `RRSIG` রেকর্ড এবং `delv`-এর আউটপুটে `fully validated`।

```bash
dig @127.0.0.1 portal.campus.test. A +dnssec +noall +answer
delv @127.0.0.1 -a campus-trust.conf +root=campus.test. portal.campus.test. A
```

### সদস্য ৫ — IP বদল, reload ও আবার টেস্ট

- **প্রস্তুতি** — প্রথমে `dig @127.0.0.1 portal.campus.test. A +short` চালিয়ে `192.0.2.10` নিশ্চিত করবে। তারপর `sudo nano /var/lib/bind/campus-dns/db.campus.test` দিয়ে ফাইল খুলবে।
- **ডেমোর ধাপ** — `portal`-এর `A` রেকর্ড `192.0.2.11` করবে, বর্তমান SOA serial এক বাড়াবে এবং ফাইল সেভ করবে। নিচের প্রথম কমান্ডে কোনো error এলে ঠিক করে তারপর reload করবে।
- **ব্যাখ্যা** — Reload-এর পরে একই নামের query-তে নতুন IP `192.0.2.11` এসেছে। পুরোনো IP এলে কয়েক সেকেন্ড পরে query আবার চালাবে।

```bash
sudo named-checkconf -z
sudo rndc reload campus.test
dig @127.0.0.1 portal.campus.test. A +short
```

পরেরবার ডেমো দেওয়ার আগে `192.0.2.10` ফিরিয়ে serial আরও এক বাড়িয়ে জোন reload করো।

সার্ভিস চালু না হলে `sudo journalctl -u named -n 30 --no-pager` দিয়ে log দেখো। [Ubuntu BIND setup](https://ubuntu.com/server/docs/how-to/networking/install-dns/)
