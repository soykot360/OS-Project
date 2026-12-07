# Public Ubuntu server-এর কনফিগ

VPS বা সার্ভারের **public IPv4** দিয়ে টিমমেটরা বাইরে থেকে DNS query করবে। Provider-এর panel থেকে ঠিকানাটি নাও। নিচের `203.0.113.10` উদাহরণ, নিজের public IP বসাও।

| কাজ | Config বা ধাপ | বাইরে থেকে ব্যবহৃত port |
|---|---|---|
| SSH দিয়ে server পরিচালনা | [`dns` user দিয়ে সংযোগ](../setup/README.md#ssh-access) | TCP `2202` |
| BIND DNS query | [campus-dns.options.conf](bind/campus-dns.options.conf) | UDP এবং TCP `53` |

BIND public IPv4 interface-এ UDP ও TCP `53`-এ শোনে। `campus.test` ও `library.test`-এর authoritative উত্তর দেয়। Recursion ও zone transfer বন্ধ আছে।

<a name="public-mode"></a>

## Public IP বসাও ও firewall খুলে দাও

1. [সেটআপ গাইডের সদস্য ২](../setup/README.md#bind-config)-এর মতো চালু দুইটি zone file-এ মূল ডোমেইন ও `ns1`-এর `A` রেকর্ডে নিজের public IPv4 বসাও। বিদ্যমান জোন edit করলে SOA serial এক বাড়িয়ে জোন reload করো।
2. VPS provider-এর firewall বা security group-এ **UDP 53** ও **TCP 53**-এর IPv4 inbound allow করো। SSH-এর জন্য চালু **TCP 2202** rule রেখে দাও, যাতে `ssh -p 2202 dns@PUBLIC_IP` দিয়ে ঢোকা যায়। VPS firewall-এ সম্ভব হলে SSH access নিজের admin IP-তে সীমিত রাখো। Ubuntu-তে UFW সক্রিয় থাকলে DNS-এর ports সেখানেও allow করো।

   ```bash
   sudo ufw status
   sudo ufw allow 53/udp
   sudo ufw allow 53/tcp
   ```

   Public DNS query-এর জন্য UDP ও TCP `53` লাগে। [Ubuntu firewall guide](https://ubuntu.com/server/docs/how-to/security/firewalls/)
3. [সদস্য ২](../setup/README.md#bind-config)-এর config check শেষে **অন্য মেশিন থেকে** test করো।

   ```bash
   SERVER_IP=203.0.113.10
   dig @"$SERVER_IP" campus.test. A +notcp +short
   dig @"$SERVER_IP" library.test. A +tcp +short
   ```

   দুই DNS query-তেই zone file-এ বসানো public IPv4 দেখবে।

`campus.test` ও `library.test` পরীক্ষার নাম। এই server-এর public IP-কে সরাসরি target করে DNS query করা হয়। DNSSEC যাচাইয়ের জন্য নিজের জোনের public trust anchor ব্যবহার করো। [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)
