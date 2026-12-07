# Nginx dashboard সেটআপ

[DNS setup-এর প্রথম ৪টি অংশ](../setup/README.md) শেষ করে এই ধাপগুলো করো। BIND ডোমেইনের উত্তর দেবে, আর browser থেকে Nginx-এর port `8080` দিয়ে সেই উত্তর দেখতে পারবে।

<a name="dashboard-install"></a>

## ১. Server-এ Nginx ও BIND-এর internal endpoint বসাও

Ubuntu server-এর SSH session-এ চালাও।

```bash
sudo apt update
sudo apt install nginx curl
sudo nano /etc/bind/campus-dns.options.conf
```

এই একটি লাইন ফাইলের শেষে যোগ করো। আগে থেকেই থাকলে একবার রাখো।

```conf
listen-on port 8053 tls none http default { 127.0.0.1; };
```

Nano-তে `Ctrl+O`, `Enter`, `Ctrl+X`। তারপর config যাচাই করো।

```bash
sudo named-checkconf -z
sudo rndc reconfig
```

## ২. Dashboard-এর দুইটি ফাইল server-এ নাও

[index.html](index.html) ও [dns.js](dns.js) নিজের কম্পিউটারে একই ফোল্ডারে রাখো। ওই ফোল্ডার থেকে কমান্ডটি চালাও। `203.0.113.10` বদলে নিজের server-এর public IPv4 দাও।

```bash
scp -P 2202 index.html dns.js dns@203.0.113.10:~/
```

এরপর server-এর SSH session-এ ফাইলগুলো Nginx-এর document directory-তে বসাও।

```bash
sudo install -d -m 755 /opt/campus-dns-dashboard
sudo install -m 644 ~/index.html ~/dns.js /opt/campus-dns-dashboard/
```

## ৩. Nginx site config তৈরি করো

```bash
sudo nano /etc/nginx/sites-available/campus-dns-dashboard
```

ফাইলে নিচের অংশ বসিয়ে সেভ করো। Ubuntu-র default Nginx site রেখে দাও।

```nginx
limit_req_zone $binary_remote_addr zone=campus_dns_per_ip:1m rate=10r/s;

server {
    listen 0.0.0.0:8080;
    server_name _;
    root /opt/campus-dns-dashboard;

    add_header X-Content-Type-Options nosniff always;

    location = / {
        expires -1;
        try_files /index.html =404;
    }

    location = /dns.js {
        expires -1;
    }

    # Ubuntu Nginx uses its HTTP/2 upstream module to relay BIND's DNS wire message.
    location = /dns-query {
        limit_except POST { deny all; }
        limit_req zone=campus_dns_per_ip burst=20 nodelay;
        limit_req_status 429;
        client_max_body_size 4k;
        grpc_pass grpc://127.0.0.1:8053;
        grpc_read_timeout 5s;
    }

    location / {
        return 404;
    }
}
```

```bash
sudo ln -sfn /etc/nginx/sites-available/campus-dns-dashboard /etc/nginx/sites-enabled/campus-dns-dashboard
sudo nginx -t
```

Config test সফল হলে চালাও।

```bash
sudo systemctl enable --now nginx
sudo systemctl restart nginx
systemctl is-active named nginx
```

## ৪. অন্য মেশিন থেকে dashboard খুলে দেখো

[VPS firewall-এ TCP 8080](../config/README.md#public-mode) allow করো। Client-এর browser-এ server-এর public IPv4 দিয়ে `http://203.0.113.10:8080/` খোলো। `campus.test` বা `library.test` এবং চারটি record type-এর একটি বেছে **Run lookup** চাপো। **Request DNSSEC records** টিক দিলে BIND-এর signature দেখা যাবে।

Dashboard-এ `502` পেলে server-এ `systemctl status nginx named --no-pager` ও `sudo tail -n 20 /var/log/nginx/error.log` দেখো।

## Code-এর কাজ

## [index.html](index.html)

| অংশ | কাজ |
|---|---|
| [লাইন ৮–৯০](index.html#L8-L90) | Layout, form, ফলাফলের table ও loading animation-এর CSS। |
| [লাইন ১০৬–১২৬](index.html#L106-L126) | মূল ডোমেইন, `A`, `AAAA`, `CNAME`, `MX`, DNSSEC checkbox ও **Run lookup**। |
| [লাইন ১২৮–১৬১](index.html#L128-L161) | Status, উত্তর, TTL, loading indicator এবং DNSSEC details। |
| [লাইন ১৬৪–১৮১](index.html#L164-L181) | DNS JavaScript load করে এবং form ও result element-গুলোর reference রাখে। |
| [লাইন ১৮৭–২২২](index.html#L187-L222) | DNS উত্তর থেকে result table তৈরি করে। |
| [লাইন ২২৪–২৬২](index.html#L224-L262) | একবার manual lookup চালায় এবং loading, ফল বা error দেখায়। |
| [লাইন ২৬৪–২৭৯](index.html#L264-L279) | Form submit পড়ে। `CNAME` নিলে নির্বাচিত ডোমেইনের `www` alias query করে। |
| [লাইন ২৮১–২৮৮](index.html#L281-L288) | DNS response copy button। |

## [dns.js](dns.js)

| অংশ | কাজ |
|---|---|
| [লাইন ১–২৬](dns.js#L1-L26) | Record type number ও DNS query encoder। DNSSEC checkbox চালু থাকলে query-তে DO bit যোগ হয়। |
| [লাইন ২৮–১০১](dns.js#L28-L101) | BIND-এর response header, compressed DNS name ও record value পড়ে। উত্তর ছাড়াও authority section-এর SOA, NS ও RRSIG পড়তে পারে। |
| [লাইন ১০৩–১৩৩](dns.js#L103-L133) | Answer, authority, additional ও status code আলাদা করে। |
| [লাইন ১৩৫](dns.js#L135) থেকে | `POST /dns-query` পাঠায়, BIND-এর ফল decode করে, তারপর dashboard-এর result তৈরি করে। |

Browser-এর request [Nginx site](../config/nginx/README.md) হয়ে BIND-এ যায়। `RRSIG received` দেখালে BIND signature পাঠিয়েছে। Public trust anchor দিয়ে signature যাচাই করতে [সদস্য ৪-এর delv command](../setup/README.md#dnssec) চালাও।
