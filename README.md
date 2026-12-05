# Campus DNS Lab

Ubuntu-র সাধারণ BIND 9 সার্ভিস দিয়ে `campus.test` চালাব। শিক্ষককে IP, alias, mail record আর DNSSEC দেখাব। পুরো ডেমো একটা Ubuntu 24.04 LTS PC বা Ubuntu VM-এই হবে। প্রথমবার প্যাকেজ ইনস্টলের জন্য ইন্টারনেট ও `sudo` লাগবে।

## ১. Ubuntu-তে BIND ইনস্টল

প্রজেক্ট ফোল্ডারে Terminal খুলে চালাও।

```bash
sudo apt update
sudo apt install bind9 bind9-utils bind9-dnsutils
```

## ২. Config বসিয়ে সার্ভার চালু

একটা নতুন Ubuntu ল্যাব মেশিনে প্রথমবার নিচের কমান্ডগুলো দাও। `install -b` আগের config-এর `~` ব্যাকআপ রাখে। BIND-এর নিজস্ব `named` সার্ভিস `127.0.0.1:53`-এ ল্যাবের উত্তর দেবে।

```bash
sudo install -b -m 644 bind/named.conf.options bind/named.conf.local /etc/bind/
sudo install -d -o bind -g bind /var/lib/bind/campus-dns
sudo install -b -m 644 bind/db.campus.test /var/lib/bind/campus-dns/
sudo named-checkconf -z
sudo systemctl restart named
```

## ৩. শিক্ষককে রেকর্ড দেখাও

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

| সদস্য | কী দেখাবে |
|---|---|
| ১ | BIND ইনস্টল ও `systemctl status named --no-pager` |
| ২ | Zone file, `SOA`, `NS`, `A` ও `AAAA` |
| ৩ | `CNAME` ও `MX` query |
| ৪ | `RRSIG` ও `delv`-এর `fully validated` |
| ৫ | `portal`-এর IP বদলে reload ও নতুন query |

সার্ভিস চালু না হলে `sudo journalctl -u named -n 30 --no-pager` দিয়ে log দেখো। [Ubuntu BIND setup](https://ubuntu.com/server/docs/how-to/networking/install-dns/)
