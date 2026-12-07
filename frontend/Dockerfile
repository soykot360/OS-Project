FROM ubuntu:24.04

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        bind9 bind9-dnsutils bind9-utils dns-root-data nano nginx python3 \
    && rm -rf /var/lib/apt/lists/* \
    && rm -f /etc/nginx/sites-enabled/default /etc/bind/rndc.key \
    && install -d -o bind -g bind /var/lib/bind/campus-dns /run/named \
    && install -d -m 755 /opt/campus-dns-dashboard

COPY bind/named.conf.options bind/named.conf.local /etc/bind/
COPY bind/db.campus.test bind/db.library.test bind/db.192.0.2 /var/lib/bind/campus-dns/
COPY frontend/app.py frontend/index.html /opt/campus-dns-dashboard/
COPY frontend/nginx.conf /etc/nginx/sites-available/campus-dns-dashboard
COPY --chmod=755 frontend/run-container.sh /usr/local/bin/run-campus-dns-dashboard

RUN sed -i 's/listen 127\.0\.0\.1:8080;/listen 8080;/' /etc/nginx/sites-available/campus-dns-dashboard \
    && ln -s /etc/nginx/sites-available/campus-dns-dashboard /etc/nginx/sites-enabled/campus-dns-dashboard \
    && named-checkconf -z \
    && nginx -t

EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=6s --start-period=20s CMD ["python3", "-c", "import json; from urllib.request import urlopen; result = json.load(urlopen('http://127.0.0.1:8080/api/lookup?name=campus.test&type=SOA', timeout=5)); assert result['status'] == 'NOERROR' and result['answers']"]
ENTRYPOINT ["/usr/local/bin/run-campus-dns-dashboard"]
