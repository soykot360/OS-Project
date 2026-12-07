# Docker demo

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
