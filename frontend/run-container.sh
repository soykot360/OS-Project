#!/usr/bin/env bash
set -euo pipefail

zone_dir=/var/lib/bind/campus-dns
app_dir=/opt/campus-dns-dashboard
pids=()
cleanup() {
    if ((${#pids[@]})); then
        kill -TERM "${pids[@]}" 2>/dev/null || true
        wait "${pids[@]}" 2>/dev/null || true
    fi
}
trap cleanup EXIT
trap 'exit 0' TERM INT

if [[ ! -s /etc/bind/rndc.key ]]; then
    rndc-confgen -a -u bind -c /etc/bind/rndc.key
fi
named -g -u bind &
pids+=("$!")

# Derive the lab trust anchor from the public key BIND writes for this container.
shopt -s nullglob
anchor_file=$(mktemp "$app_dir/.campus-trust.XXXXXX")
ready=no
zones=(campus.test library.test 2.0.192.in-addr.arpa)
for ((attempt=0; attempt<25; attempt++)); do
    kill -0 "${pids[0]}"
    ready=yes
    printf 'trust-anchors {\n' > "$anchor_file"
    for zone in "${zones[@]}"; do
        keys=("$zone_dir/K$zone.+"*.key)
        if ((${#keys[@]} == 0)); then ready=no; break; fi
        if ! awk '
            $4 == "DNSKEY" && $5 == 257 {
                key = ""
                for (i = 8; i <= NF && $i !~ /^;/; i++) key = key $i
                printf "    %s static-key %s %s %s \"%s\";\n", $1, $5, $6, $7, key
                found = 1
            }
            END { if (!found) exit 1 }
        ' "${keys[@]}" >> "$anchor_file" ||
            ! soa=$(dig -r @127.0.0.1 "$zone." SOA +short +time=1 +tries=1) ||
            [[ $soa != ns1.campus.test.* ]]; then
            ready=no
            break
        fi
    done
    printf '};\n' >> "$anchor_file"
    [[ $ready == yes ]] && break
    sleep 1
done
if [[ $ready != yes ]]; then
    rm -f -- "$anchor_file"
    printf 'BIND did not load the lab zones and their public keys.\n' >&2
    exit 1
fi
chmod 644 "$anchor_file"
mv -f -- "$anchor_file" "$app_dir/campus-trust.conf"

runuser -u www-data -- python3 -B "$app_dir/app.py" --port 8081 &
pids+=("$!")
nginx -g 'daemon off;' &
pids+=("$!")
wait -n "${pids[@]}"
