# Public Ubuntu server-এর কনফিগ

VPS বা সার্ভারের **public IPv4** দিয়ে টিমমেটরা বাইরে থেকে DNS query করবে ও dashboard খুলবে। Provider-এর panel থেকে ঠিকানাটি নাও। নিচের `203.0.113.10` উদাহরণ, নিজের public IP বসাও।

| কাজ | Repo-র config | বাইরে থেকে ব্যবহৃত port |
|---|---|---|
| BIND DNS query | [campus-dns.options.conf](bind/campus-dns.options.conf) | UDP এবং TCP `53` |
| Browser dashboard | [campus-dns-dashboard.conf](nginx/campus-dns-dashboard.conf) | TCP `8080` |

দুই listener config-এ চালু আছে। BIND `campus.test` ও `library.test`-এর authoritative উত্তর দেয়। Nginx `0.0.0.0:8080`-এ সব IPv4 interface-এ শোনে। Browser-এ server-এর public IP ব্যবহার করো। Recursion ও zone transfer বন্ধ আছে। Nginx থেকে BIND-এ যাওয়ার HTTP port `8053` শুধু সার্ভারের ভেতরে ব্যবহৃত হয়।

<a name="public-mode"></a>

## Public IP বসাও ও firewall খুলে দাও

1. [সেটআপ গাইডের সদস্য ২](../setup/README.md#bind-config)-এর মতো চালু দুইটি zone file-এ মূল ডোমেইন ও `ns1`-এর `A` রেকর্ডে নিজের public IPv4 বসাও। বিদ্যমান জোন edit করলে SOA serial এক বাড়িয়ে জোন reload করো।
2. VPS provider-এর firewall বা security group-এ **UDP 53**, **TCP 53** এবং **TCP 8080**-এর IPv4 inbound allow করো। SSH-এর চালু rule রেখে দাও। Ubuntu-তে UFW সক্রিয় থাকলে সেখানেও একই port allow করো।

   ```bash
   sudo ufw status
   sudo ufw allow 53/udp
   sudo ufw allow 53/tcp
   sudo ufw allow 8080/tcp
   ```

   Public DNS ও dashboard-এর জন্য এই তিনটি protocol/port-ই লাগে। [Ubuntu firewall guide](https://ubuntu.com/server/docs/how-to/security/firewalls/)
3. [সদস্য ২](../setup/README.md#bind-config) ও [সদস্য ৫](../setup/README.md#dashboard-install)-এর config check শেষে **অন্য মেশিন থেকে** test করো।

   ```bash
   SERVER_IP=203.0.113.10
   dig @"$SERVER_IP" campus.test. A +notcp +short
   dig @"$SERVER_IP" library.test. A +tcp +short
   curl -fsSI "http://$SERVER_IP:8080/"
   ```

   দুই DNS query-তে বসানো public IPv4 এবং HTTP-তে `200 OK` দেখবে। Browser-এ `http://SERVER_IP:8080/` লিখে public IP বসিয়ে dashboard খোলো।

`campus.test` ও `library.test` পরীক্ষার নাম। এই server-এর public IP-কে সরাসরি target করে DNS query করা হয়। DNSSEC যাচাইয়ের জন্য নিজের জোনের public trust anchor ব্যবহার করো। [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)
