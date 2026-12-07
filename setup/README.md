# Ubuntu-তে Campus DNS Lab — ৫ জনের ৫টি অংশ

Ubuntu 26.04 LTS বা 26.10-এ BIND 9 দিয়ে `campus.test` ও `library.test` জোন চালাব। শিক্ষককে দেখাব BIND কীভাবে zone file থেকে `A`, `AAAA`, `CNAME` ও `MX` উত্তর দেয় এবং DNSSEC signature কীভাবে যাচাই হয়। একটি public Ubuntu server-এ সেটআপ হবে। বাকি সদস্যরা নিজের মেশিন থেকে server-এর public IPv4 দিয়ে DNS query ও dashboard পরীক্ষা করবে।

| সদস্য | স্তর | কাজ ও শিক্ষককে দেখাবে |
|---|---|---|
| [১](#part-1) | **Easy** | SSH দিয়ে ঢোকা, প্যাকেজ বসানো, Ubuntu ও BIND-এর version। |
| [২](#part-2) | **Medium** | বিদ্যমান config-এ নির্দিষ্ট লাইন edit, নতুন zone file বসানো, config check এবং `named` চালু। |
| [৩](#part-3) | **Easy** | চারটি DNS record-এর কাজ ও `dig`-এর ফল। |
| [৪](#dnssec) | **Hard** | BIND-এর `RRSIG`, নিজের public key দিয়ে trust anchor, `delv`-এ `fully validated`। |
| [৫](#part-5) | **Medium** | Dashboard, বাইরে থেকে UDP ও TCP test, IP বদলে আবার lookup। |

<a name="ssh-access"></a>

## শুরুর আগে — SSH দিয়ে Ubuntu server-এ ঢোকো

VPS provider-এর panel থেকে server-এর public IPv4 নাও। নিজের কম্পিউটারের Terminal-এ `203.0.113.10`-এর জায়গায় আসল ঠিকানা বসিয়ে চালাও।

```bash
ssh -p 2202 dns@203.0.113.10
```

এখানে `dns` হলো server-এর SSH user এবং `2202` হলো SSH port। SSH ঢুকলে `whoami` চালিয়ে `dns` দেখো। নিচের setup commandগুলো ওই SSH session-এ চালাবে, যদি আলাদাভাবে Client-এ চালাতে বলা না হয়। প্যাকেজের জন্য Internet ও `sudo` লাগবে। [SSH ও DNS firewall ports](../config/README.md#public-mode)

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
sudo apt install bind9 bind9-utils bind9-dnsutils nano
```

ইনস্টল নিশ্চিত করতে বললে `Y` দিয়ে Enter চাপো।

![apt install-এর নিশ্চিতকরণ](../docs/images/02-apt-install.png)

```bash
dpkg-query -W bind9 bind9-utils bind9-dnsutils
```

![BIND প্যাকেজের version](../docs/images/03-package-versions.png)

শিক্ষককে Ubuntu version ও BIND package দেখাও। এরপর একই SSH session-এ config ও zone file তৈরি করো।

<a name="part-2"></a>
<a name="bind-config"></a>

## ২. সদস্য ২ — Config ও zone file বসাও · Medium

প্রথমে directory তৈরি করো। তারপর প্রতিটি `sudo nano` চালিয়ে ওই ফাইলের নিচে দেওয়া block কপি করো। Nano-তে `Ctrl+O`, `Enter`, তারপর `Ctrl+X` দিয়ে সেভ করে বের হও।

```bash
sudo install -d -o bind -g bind /var/lib/bind/campus-dns
```

### ক. BIND-এর project options

```bash
sudo nano /etc/bind/campus-dns.options.conf
```

```conf
// Serve the authoritative lab zones on public-facing IPv4 port 53.
listen-on { any; };
allow-query { any; };

allow-transfer { none; };
recursion no;
rate-limit { responses-per-second 10; };
```

### খ. দুইটি zone ঘোষণা

```bash
sudo nano /etc/bind/campus-dns.zones.conf
```

```conf
zone "campus.test" {
    type primary;
    file "/var/lib/bind/campus-dns/db.campus.test";
    key-directory "/var/lib/bind/campus-dns";
    dnssec-policy default;
    inline-signing yes;
    notify no;
};

zone "library.test" {
    type primary;
    file "/var/lib/bind/campus-dns/db.library.test";
    key-directory "/var/lib/bind/campus-dns";
    dnssec-policy default;
    inline-signing yes;
    notify no;
};
```

### গ. campus.test-এর zone file

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
```

```conf
$ORIGIN campus.test.
$TTL 60
@       IN SOA   ns1.campus.test. hostmaster.campus.test. (
                 2       ; serial: increase after edits
                 3600    ; refresh
                 600     ; retry
                 604800  ; expire
                 60 )    ; negative cache TTL

@       IN NS    ns1.campus.test.
@       IN A     192.0.2.10
@       IN AAAA  2001:db8::10
@       IN MX    10 mail.campus.test.
www     IN CNAME campus.test.
ns1     IN A     192.0.2.10
mail    IN A     192.0.2.20
```

### ঘ. library.test-এর zone file

```bash
sudo nano /var/lib/bind/campus-dns/db.library.test
```

```conf
$ORIGIN library.test.
$TTL 60
@       IN SOA   ns1.library.test. hostmaster.library.test. (
                 2       ; serial: increase after edits
                 3600    ; refresh
                 600     ; retry
                 604800  ; expire
                 60 )    ; negative cache TTL

@       IN NS    ns1.library.test.
@       IN A     192.0.2.10
@       IN AAAA  2001:db8::30
@       IN MX    10 mail.library.test.
www     IN CNAME library.test.
ns1     IN A     192.0.2.10
mail    IN A     192.0.2.20
```

দুই zone file-এর `@ IN A` ও `ns1 IN A` লাইনে উদাহরণের `192.0.2.10` বদলে server-এর public IPv4 বসাও। আগে চালু থাকা zone edit করলে SOA serial এক বাড়াও। `AAAA` ও mail host-এর address ডেমোর নমুনা। বাস্তব IPv6 বা mail server থাকলে সেই ঠিকানা ব্যবহার করো।

### ঙ. Ubuntu-র বিদ্যমান options ফাইলে তিনটি লাইন মিলিয়ে নাও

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

Nano-তে `Ctrl+O`, `Enter`, `Ctrl+X`।

### চ. বিদ্যমান `named.conf.local`-এ zone include যোগ করো

```bash
sudo cp --backup=numbered /etc/bind/named.conf.local /etc/bind/named.conf.local.before-campus-dns
sudo nano /etc/bind/named.conf.local
```

ফাইলের শেষে, অন্য কোনো block-এর বাইরে, এই লাইনটি একবার যোগ করো।

```conf
include "/etc/bind/campus-dns.zones.conf";
```

![আগের ডেমোতে তৈরি config ও zone file-এর উদাহরণ](../docs/images/05-copy-config.png)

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
sudo apt install bind9-dnsutils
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

<a name="part-5"></a>

## ৫. সদস্য ৫ — Dashboard ও লাইভ রেকর্ড বদল দেখাও · Medium

প্রথমে [আলাদা dashboard গাইড](../frontend/README.md#dashboard-install) দেখে Nginx ও frontend বসাও। তারপর নিচের DNS test ও লাইভ পরিবর্তন দেখাও।

অন্য মেশিনের Terminal থেকে server-এর public IPv4 দিয়ে UDP ও TCP query চালাও। `203.0.113.10` বদলে নিজের server IP বসাও।

```bash
SERVER_IP=203.0.113.10
dig @"$SERVER_IP" campus.test. A +notcp +short
dig @"$SERVER_IP" library.test. A +tcp +short
```

দুই উত্তরেই বসানো public IPv4 দেখাবে। উত্তর না এলে [Public firewall](../config/README.md#public-mode)-এ UDP ও TCP `53` rule মিলিয়ে নাও।

### লাইভ রেকর্ড বদলে আবার lookup

```bash
sudo nano /var/lib/bind/campus-dns/db.campus.test
```

Server-এ বর্তমান `@ IN A` মান লিখে রাখো। সাময়িকভাবে `192.0.2.11` বসাও এবং SOA serial এক বাড়াও। যেমন এখন `2` হলে `3` করে সেভ করো।

![আগের ডেমোতে zone IP ও serial edit](../docs/images/11-zone-edit.png)

```bash
sudo named-checkconf -z && sudo rndc reload campus.test
```

Client-এর Terminal-এ চালাও।

```bash
dig @"$SERVER_IP" campus.test. A +short
```

একই `dig` query-তে নতুন IP `192.0.2.11` দেখবে। Dashboard-এ `campus.test` ও `A` বেছে **Run lookup** চাপলেও নতুন IP আসবে। সময় থাকলে সদস্য ৪-এর `delv` আবার চালাও।

![Zone reload-এর পরে নতুন IP](../docs/images/12-live-reload.png)

ডেমো শেষে আগের public IPv4 ফিরিয়ে আবার serial বাড়াও। যেমন edit-এর সময় `3` থাকলে এবার `4` দাও। তারপর একই config check ও reload চালাও।

![ডেমোর পরে IP ফিরিয়ে যাচাই](../docs/images/13-demo-reset.png)

## সমস্যা হলে

| সমস্যা | কোথায় দেখবে |
|---|---|
| `named-checkconf` ব্যর্থ | যে ফাইল ও line number দেখায় সেটি ঠিক করে আবার check করো। |
| `dig` উত্তর পাচ্ছে না | `systemctl status named --no-pager` ও `sudo journalctl -u named -n 30 --no-pager`। |
| `delv` validate করছে না | এই সার্ভারের public key দিয়ে `campus-trust.conf` বানিয়েছ কি না আর `RRSIG` আসছে কি না দেখো। |
| Reload-এর পর পুরোনো IP | [SOA serial দেখে reload ঠিক করো](#soa-serial-reload)। |

<a name="soa-serial-reload"></a>

### ফাইলে নতুন IP আছে, DNS-এ পুরোনো IP আসছে

পরীক্ষায় zone file-এ `192.0.2.10` ছিল, অথচ BIND আগের signed উত্তর `192.0.2.11` দিচ্ছিল। SOA serial `2`-তেই থাকায় reload log-এ `new serial (2) out of range` এসেছে।

1. **Server-এ** চালু zone file ও serial দেখো।

   ```bash
   sudo rndc zonestatus campus.test
   sudo journalctl -u named -n 30 --no-pager
   ```

   `files:`-এ যে zone file দেখায় সেটি খুলবে। `serial:` হলো source zone-এর serial। `signed serial:` BIND নিজে পরিচালনা করে। উদাহরণে source serial `2` আর signed serial `6` ছিল।
2. চালু source file-এ `@ IN A`-তে চাওয়া IP রেখে file-এর SOA serial চালু **source serial**-এর চেয়ে বড় করো। উদাহরণে `2` থেকে `3` দিলেই চলবে। সেভ করে check ও reload করো।

   ```bash
   sudo named-checkconf -z && sudo rndc reload campus.test
   ```

3. **Client-এ** VPS-এর public IPv4 দিয়ে আবার query চালাও। `SERVER_IP` আগের ধাপের মতো বসানো থাকতে হবে।

   ```bash
   dig @"$SERVER_IP" campus.test. A +norecurse +short
   ```

   এবার `@ IN A`-এর IP আসবে। Reload command-এ `zone reload queued` মানে reload শুরু হওয়ার অনুরোধ গ্রহণ করেছে। শেষ ফল `dig` বা BIND log দিয়ে যাচাই করো।

![আগের ডেমোতে named আবার চালু করা](../docs/images/14-service-recovery.png)

<a name="update-existing"></a>

## আগে BIND সেটআপ করা থাকলে

চালু config ও zone file-এর backup রাখো। সদস্য ২-এর ব্লকের সঙ্গে বর্তমান ফাইল মিলিয়ে শুধু দরকারি লাইন edit করো। একই zone block বা `include` দুইবার রেখো না। Zone record বদলালে serial বাড়াও। `sudo named-checkconf -z` সফল হলে `sudo rndc reconfig` দিয়ে নতুন zone ঘোষণা এবং `sudo rndc reload campus.test` বা `sudo rndc reload library.test` দিয়ে বদলানো রেকর্ড পড়াও।
