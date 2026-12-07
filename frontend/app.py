"""Serve the Campus DNS Lookup page and query a configured BIND instance."""

import argparse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import parse_qs, urlsplit


LOOKUPS = {
    "portal-a": ("portal.campus.test.", "A"),
    "portal-aaaa": ("portal.campus.test.", "AAAA"),
    "www-cname": ("www.campus.test.", "CNAME"),
    "campus-mx": ("campus.test.", "MX"),
}
RECORD_TYPES = {
    "A", "AAAA", "CAA", "CDNSKEY", "CDS", "CERT", "CNAME", "CSYNC", "DHCID",
    "DNAME", "DNSKEY", "DS", "HINFO", "HTTPS", "IPSECKEY", "LOC", "MX", "NAPTR",
    "NS", "NSEC", "NSEC3", "NSEC3PARAM", "OPENPGPKEY", "PTR", "RP", "RRSIG",
    "SMIMEA", "SOA", "SRV", "SSHFP", "SVCB", "TLSA", "TXT", "URI", "ZONEMD",
}
NON_RECORD_TYPES = {41, 249, 250, 251, 252, 253, 254, 255}
SIGNED_ZONES = ("campus.test.", "library.test.", "2.0.192.in-addr.arpa.")
LABEL = re.compile(r"[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?")
ANSWER = re.compile(r"^(\S+)[ \t]+(\d+)[ \t]+IN[ \t]+([A-Z0-9]+)[ \t]+(.+)$", re.MULTILINE)
PAGE = Path(__file__).with_name("index.html")


class Dashboard(BaseHTTPRequestHandler):
    def reply(self, status, content_type, body):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def json_reply(self, status, data):
        self.reply(status, "application/json; charset=utf-8", json.dumps(data).encode())

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/":
            self.reply(HTTPStatus.OK, "text/html; charset=utf-8", PAGE.read_bytes())
        elif request.path == "/api/lookup":
            self.handle_lookup(request.query)
        else:
            self.send_error(HTTPStatus.NOT_FOUND)

    def handle_lookup(self, query):
        params = parse_qs(query, keep_blank_values=True)
        if any(len(values) != 1 for values in params.values()):
            self.json_reply(HTTPStatus.BAD_REQUEST, {"error": "Send one value per filter."})
            return

        if "record" in params:
            domain, record_type = LOOKUPS.get(params["record"][0], ("", ""))
        else:
            domain = params.get("name", [""])[0].strip().lower()
            record_type = params.get("type", [""])[0].strip().upper()
        domain = domain.removesuffix(".")
        transport = params.get("transport", ["udp"])[0]
        dnssec = params.get("dnssec", ["no"])[0]
        numeric = re.fullmatch(r"TYPE([0-9]{1,5})", record_type)
        code = int(numeric[1]) if numeric else None
        supported = record_type in RECORD_TYPES or (code is not None and 1 <= code <= 65534 and code not in NON_RECORD_TYPES)
        if code is not None:
            record_type = f"TYPE{code}"
        if record_type in {"PTR", "TYPE12"}:
            try:
                domain = ip_address(domain).reverse_pointer
            except ValueError:
                pass  # An explicit reverse DNS name is valid too.

        if len(domain) > 253 or not all(LABEL.fullmatch(part) for part in domain.split(".")):
            self.json_reply(HTTPStatus.BAD_REQUEST, {"error": "Enter a DNS name such as portal.campus.test."})
        elif not supported or transport not in {"udp", "tcp"} or dnssec not in {"yes", "no"}:
            self.json_reply(HTTPStatus.BAD_REQUEST, {"error": "Choose a supported record type and query option."})
        else:
            self.lookup(f"{domain}.", record_type, transport, dnssec == "yes")

    def lookup(self, domain, record_type, transport, dnssec):
        host, port = self.server.dns_endpoint
        endpoint = f"[{host}]:{port}" if ":" in host else f"{host}:{port}"
        command = [
            "dig", "-r", f"@{host}", "-p", str(port), domain, record_type,
            "+norecurse", "+time=2", "+tries=1", "+noall", "+comments", "+answer", "+stats",
        ]
        command.extend(["+tcp"] if transport == "tcp" else ["+notcp", "+ignore"])
        if dnssec:
            command.append("+dnssec")
        try:
            result = subprocess.run(command, capture_output=True, text=True, timeout=4, check=True)
        except FileNotFoundError:
            self.json_reply(HTTPStatus.SERVICE_UNAVAILABLE, {"error": "Install bind9-dnsutils to use dig."})
            return
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            self.json_reply(HTTPStatus.BAD_GATEWAY, {"error": f"BIND at {endpoint} did not answer."})
            return

        status = re.search(r"status: ([A-Z0-9]+),", result.stdout)
        if not status:
            self.json_reply(HTTPStatus.BAD_GATEWAY, {"error": "BIND returned an unreadable response."})
            return

        answers = [
            {"name": name, "ttl": int(ttl), "type": kind, "value": value}
            for name, ttl, kind, value in ANSWER.findall(result.stdout)
        ]
        timing = re.search(r"Query time: (\d+) msec", result.stdout)
        flags = re.search(r"flags:[ \t]*([^;]+);", result.stdout)
        validation = self.validate_dnssec(domain, record_type, host, port, transport) if dnssec else None
        self.json_reply(HTTPStatus.OK, {
            "domain": domain, "type": record_type, "status": status[1], "answers": answers,
            "server": endpoint, "server_port": port, "transport": transport.upper(),
            "truncated": bool(flags and "tc" in flags[1].split()),
            "query_ms": int(timing[1]) if timing else None, "raw": result.stdout.strip(),
            "dnssec": validation,
        })

    def validate_dnssec(self, domain, record_type, host, port, transport):
        zone = next((zone for zone in SIGNED_ZONES if domain == zone or domain.endswith(f".{zone}")), None)
        if zone is None:
            return {"status": "unavailable", "raw": "The trust anchors cover the Campus DNS Lab zones."}

        anchor = self.server.trust_anchor
        if not anchor.is_file():
            return {"status": "unavailable", "raw": "Create campus-trust.conf using the lab’s public DNSKEY, or start the dashboard with --trust-anchor PATH."}

        command = ["delv", f"@{host}", "-p", str(port), "-a", str(anchor), f"+root={zone}", domain, record_type]
        if transport == "tcp":
            command.append("+tcp")
        try:
            result = subprocess.run(command, capture_output=True, text=True, timeout=4)
        except FileNotFoundError:
            return {"status": "unavailable", "raw": "Install bind9-dnsutils to use delv."}
        except subprocess.TimeoutExpired:
            return {"status": "failed", "raw": "delv timed out while verifying DNSSEC."}

        raw = "\n".join(output.strip() for output in (result.stdout, result.stderr) if output.strip())
        validation_headers = {"; fully validated", "; negative response, fully validated"}
        valid = result.returncode == 0 and bool(validation_headers.intersection(result.stdout.splitlines()))
        return {"status": "validated" if valid else "failed", "raw": raw or "delv returned no validation output."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--dns-server", type=ip_address, default="127.0.0.1")
    parser.add_argument("--dns-port", type=int, default=53)
    parser.add_argument("--trust-anchor", type=Path, default=PAGE.with_name("campus-trust.conf"))
    args = parser.parse_args()
    if not (1 <= args.port <= 65535 and 1 <= args.dns_port <= 65535):
        parser.error("ports must be between 1 and 65535")
    with ThreadingHTTPServer(("127.0.0.1", args.port), Dashboard) as server:
        server.dns_endpoint = (str(args.dns_server), args.dns_port)
        server.trust_anchor = args.trust_anchor.resolve()
        print(f"Dashboard: http://127.0.0.1:{args.port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
