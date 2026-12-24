#!/bin/sh
# Installs, upgrades and removes the PlateRelay daemon on Linux.
#
#   curl -fsSL <source>/v@VERSION@/install.sh | sudo sh -s -- --panel URL --token TOKEN --name NAME
#   sudo platerelay upgrade --version X
#   sudo platerelay uninstall [--purge]
#
# This script installs the release it was published with: the version and the checksums are part of it.

set -u

VERSION='@VERSION@'
SOURCE='@SOURCE@'
SHA256_X86_64='@SHA256_linux-x86_64@'
SHA256_AARCH64='@SHA256_linux-aarch64@'

SERVICE=platerelay-daemon
SERVICE_USER=platerelay
# Only the tests set this
TEST_PREFIX=${PLATERELAY_TEST_PREFIX:-}
UNIT=$TEST_PREFIX/etc/systemd/system/$SERVICE.service
COMMAND=$TEST_PREFIX/usr/local/bin/platerelay
PROTOCOLS='=https'
[ "${PLATERELAY_DEV_INSECURE:-}" = 1 ] && PROTOCOLS='=https,http'

usage() {
    cat <<USAGE
PlateRelay Daemon $VERSION

Usage:
  install.sh [install] --panel URL --token TOKEN [--name NAME] [--dir DIR]
  platerelay upgrade --version VERSION [--sha256 SUM]
  platerelay uninstall [--purge]

Options:
  --panel URL        Address of the panel
  --token TOKEN      One-time token from the panel (or set PLATERELAY_ENROLL_TOKEN)
  --name NAME        Name shown in the panel, the host name by default
  --dir DIR          Install directory, /opt/platerelay by default
  --source URL       Download from another place, such as a mirror
  --version VERSION  Version to upgrade to
  --sha256 SUM       Expected checksum of the install script of that version
  --purge            Also delete config, key and printer access codes
  --no-color         Disable colors
USAGE
}

# Output. A terminal gets an animated list, anything else gets one line per finished step.

set_up_output() {
    terminal=0
    [ -t 1 ] && [ "${TERM:-dumb}" != dumb ] && terminal=1
    bold='' dim='' green='' yellow='' red='' reset=''
    if [ $terminal = 1 ] && [ -z "${NO_COLOR+set}" ] && [ "$no_color" = 0 ]; then
        esc=$(printf '\033')
        bold="$esc[1m" dim="$esc[90m" green="$esc[32m" yellow="$esc[33m" red="$esc[31m" reset="$esc[0m"
    fi
    case ${LC_ALL:-${LC_CTYPE:-${LANG:-}}} in
        *[Uu][Tt][Ff]*8*) unicode=1 ;;
        *) unicode=0 ;;
    esac
    rows=0 finished=0
}

# Tenths of a second. Not every `date` knows %N; then whole seconds have to do.
now() {
    stamp=$(date +%s%N)
    case $stamp in
        *N*) echo $(($(date +%s) * 10)) ;;
        *) echo $((stamp / 100000000)) ;;
    esac
}

frame() {
    if [ $unicode = 0 ]; then
        case $((tick % 4)) in 0) mark='-' ;; 1) mark="\\" ;; 2) mark='|' ;; *) mark='/' ;; esac
    else
        case $((tick % 10)) in
            0) mark='⠋' ;; 1) mark='⠙' ;; 2) mark='⠹' ;; 3) mark='⠸' ;; 4) mark='⠼' ;;
            5) mark='⠴' ;; 6) mark='⠦' ;; 7) mark='⠧' ;; 8) mark='⠇' ;; *) mark='⠏' ;;
        esac
    fi
    tick=$((tick + 1))
}

begin_list() { # ACTION TOTAL
    action=$1 total=$2 rows=0 finished=0
    echo
    if [ $terminal = 1 ]; then echo "[+] $action 0/$total"; else echo "$action"; fi
}

begin_step() { # LABEL
    label=$1 started=$(now) tick=0 rows=$((rows + 1))
    [ $terminal = 1 ] && echo
    return 0
}

print_row() { # COLOR MARK DETAIL
    spent=$(($(now) - started))
    printf ' %s%s%s %-10s %-59s %s%3d.%ds%s\n' "$1" "$2" "$reset" "$label" "$3" "$dim" $((spent / 10)) $((spent % 10)) "$reset"
}

show_running() { # DETAIL
    [ $terminal = 1 ] || return 0
    frame
    printf '\033[1A\r\033[K'
    print_row "$yellow" "$mark" "$1"
}

finish_step() { # DETAIL
    finished=$((finished + 1))
    if [ $unicode = 1 ]; then mark='✔'; else mark='OK'; fi
    if [ $terminal = 1 ]; then
        printf '\033[%dA\r\033[K[+] %s %d/%d\033[%dB\r\033[K' $((rows + 1)) "$action" $finished "$total" $rows
    fi
    print_row "$green" "$mark" "$1"
}

fail_step() { # MESSAGE [HINT...]
    if [ $unicode = 1 ]; then mark='✘'; else mark='FAIL'; fi
    [ $terminal = 1 ] && printf '\033[1A\r\033[K'
    printf ' %s%s%s %-10s %sfailed%s: %s\n' "$red" "$mark" "$reset" "$label" "$red" "$reset" "$1"
    shift
    for hint in "$@"; do printf '              %s\n' "$hint"; done
}

stop() { # MESSAGE [HINT...]
    printf '%serror:%s %s\n' "$red" "$reset" "$1" >&2
    shift
    for hint in "$@"; do printf '%s\n' "$hint" >&2; done
    exit 2
}

# Runs a command in the background, with the spinner in front. Its output goes to $work/output.
spin() { # DETAIL COMMAND...
    detail=$1
    shift
    "$@" >"$work/output" 2>&1 </dev/null &
    job=$!
    while kill -0 $job 2>/dev/null; do
        show_running "$detail"
        sleep 0.1
    done
    wait $job
}

confirm() { # QUESTION. The script itself may be on stdin, so the answer is read from the terminal.
    if ! (: </dev/tty) 2>/dev/null; then
        stop "cannot ask for confirmation without a terminal" "Run the command in a terminal."
    fi
    printf '%s [y/N] ' "$1"
    read -r answer </dev/tty || answer=
    case $answer in [Yy] | [Yy][Ee][Ss]) return 0 ;; *) return 1 ;; esac
}

megabytes() { echo "$(($1 / 1000000)).$(($1 / 100000 % 10))MB"; }

# Download

fetch() { # URL FILE
    curl --fail --silent --show-error --location --proto "$PROTOCOLS" --connect-timeout 10 \
        --speed-limit 1 --speed-time 60 --continue-at - --output "$2" "$1"
}

size_of() { if [ -f "$1" ]; then wc -c <"$1" | tr -d ' '; else echo 0; fi; }

matches() { # FILE SHA256
    [ -f "$1" ] && [ "$(sha256sum "$1" | cut -d ' ' -f 1)" = "$2" ]
}

show_download() {
    have=$(size_of "$partial")
    if [ "$expected" -gt 0 ] && [ "$have" -le "$expected" ]; then
        filled=$((have * 29 / expected))
        bar=$(printf '%*s' $filled '' | tr ' ' '=')
        show_running "$(printf '[%-30s] %s/%s' "$bar>" "$(megabytes "$have")" "$(megabytes "$expected")")"
    else
        show_running "$(megabytes "$have")"
    fi
}

download() {
    begin_step Download
    file=platerelay-daemon-$VERSION-linux-$arch.tar.gz
    package=$home/downloads/$file partial=$package.part
    mkdir -p "$home/downloads"
    if matches "$package" "$sha256"; then
        finish_step "already downloaded"
    else
        rm -f "$package"
        # A partial download that is complete would make the server refuse to continue it
        if ! matches "$partial" "$sha256"; then
            expected=$(curl --silent --head --location --proto "$PROTOCOLS" --connect-timeout 10 --max-time 20 "$base/$file" |
                tr -d '\r' | awk 'tolower($1) == "content-length:" { size = $2 } END { print size + 0 }')
            [ "$expected" -gt 0 ] && [ "$(size_of "$partial")" -ge "$expected" ] && rm -f "$partial"
            fetch "$base/$file" "$partial" >"$work/output" 2>&1 </dev/null &
            job=$!
            while kill -0 $job 2>/dev/null; do
                show_download
                sleep 0.1
            done
            wait $job
            code=$?
            if [ $code -ne 0 ]; then
                case $code in
                    6) reason="DNS lookup failed" ;;
                    7) reason="connection refused" ;;
                    22) reason=$(sed -n 's/.*returned error: /HTTP /p' "$work/output") ;;
                    28) reason="connection timed out" ;;
                    60) reason="the certificate of the server is not trusted" ;;
                    *) reason=$(sed -n '$s/^curl: //p' "$work/output") ;;
                esac
                fail_step "${reason:-curl error $code}"
                echo
                echo "Run the command again to resume the download,"
                echo "or choose another download source in the panel."
                exit 1
            fi
        fi
        finish_step "$(megabytes "$(size_of "$partial")")"
    fi

    begin_step Verify
    if [ -f "$partial" ]; then
        show_running sha256
        if ! matches "$partial" "$sha256"; then
            rm -f "$partial"
            fail_step "the file is not the published one, it was deleted" "Run the command again. If this repeats, use another download source."
            exit 1
        fi
        mv "$partial" "$package"
    fi
    finish_step sha256
    # Packages of other versions are not needed any more
    for old in "$home/downloads"/*; do [ "$old" = "$package" ] || rm -rf "$old"; done
}

unpack() { # Into app.new, so a failure leaves the installed program as it is
    rm -rf "$home/app.new"
    mkdir "$home/app.new"
    unpack_part Python app/python
    unpack_part Packages app/packages app/VERSION
    if tar -tzf "$package" app/ffmpeg >/dev/null 2>&1; then
        total=$((total + 1))
        unpack_part ffmpeg app/ffmpeg
    fi
    chmod -R go+rX "$home/app.new"
}

unpack_part() { # LABEL PATH...
    begin_step "$1"
    part=$1
    shift
    if ! spin extracting tar -xzf "$package" -C "$home/app.new" --strip-components=1 "$@"; then
        fail_step "$(tail -n 1 "$work/output")" "Check the free disk space, then run the command again."
        exit 1
    fi
    case $part in
        Python) finish_step "$("$home/app.new/python/bin/python3" -I -c 'import platform; print(platform.python_version())' 2>/dev/null)" ;;
        ffmpeg) finish_step "$("$home/app.new/ffmpeg/ffmpeg" -version 2>/dev/null | awk 'NR == 1 { print $3 }')" ;;
        *) finish_step installed ;;
    esac
}

# The daemon

program() { # APP COMMAND...
    app=$1
    shift
    PLATERELAY_HOME=$home "$home/$app/python/bin/python3" -I -m platerelay_daemon "$@"
}

read_facts() { # Sets running, name, printers and transfers
    running=0 name= printers=0 transfers=0
    [ -x "$home/app/python/bin/python3" ] || return 0
    program app facts >"$work/facts" 2>/dev/null || return 0
    running=$(sed -n 's/^running=//p' "$work/facts")
    name=$(sed -n 's/^name=//p' "$work/facts")
    printers=$(sed -n 's/^printers=//p' "$work/facts")
    transfers=$(sed -n 's/^transfers=//p' "$work/facts")
}

service_active() { systemctl is-active --quiet $SERVICE; }

# A service that starts and exits at once still counts as started at first
service_stays_up() {
    for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do
        show_running starting
        sleep 0.1
    done
    service_active
}

start_service() { systemctl restart $SERVICE >/dev/null 2>&1 && service_stays_up; }

swap_in() { rm -rf "$home/app.prev" && { [ ! -d "$home/app" ] || mv "$home/app" "$home/app.prev"; } && mv "$home/app.new" "$home/app"; }

roll_back() { rm -rf "$home/app" && mv "$home/app.prev" "$home/app"; }

create_directories() {
    if ! id "$SERVICE_USER" >/dev/null 2>&1; then
        useradd --system --user-group --no-create-home --home-dir "$home" --shell /usr/sbin/nologin "$SERVICE_USER" ||
            stop "cannot create the user $SERVICE_USER"
    fi
    mkdir -p "$home/bin" "$home/config" "$home/data"
    chown "$SERVICE_USER:$SERVICE_USER" "$home/config" "$home/data"
    chmod 750 "$home/config"
    chmod 700 "$home/data"
}

write_command() {
    # A running shell reads its script piece by piece, so scripts are replaced, never overwritten
    cat >"$home/bin/platerelay.new" <<LAUNCHER
#!/bin/sh
# upgrade and uninstall replace the program, so they are done by the install script
home='$home'
case \${1:-} in
    upgrade | uninstall) exec sh "\$home/bin/install.sh" "\$@" --dir "\${home%/daemon}" ;;
esac
PLATERELAY_HOME=\${PLATERELAY_HOME:-\$home}
export PLATERELAY_HOME
exec "\$home/app/python/bin/python3" -I -m platerelay_daemon "\$@"
LAUNCHER
    chmod 755 "$home/bin/platerelay.new"
    mv "$home/bin/platerelay.new" "$home/bin/platerelay"
    printf '%s\n' "$SOURCE" >"$home/bin/source"
    cp "$self" "$home/bin/install.sh.new"
    mv "$home/bin/install.sh.new" "$home/bin/install.sh"
    mkdir -p "$(dirname "$COMMAND")"
    ln -sf "$home/bin/platerelay" "$COMMAND"
}

write_service() {
    mkdir -p "$(dirname "$UNIT")"
    cat >"$UNIT" <<SERVICE_FILE
[Unit]
Description=PlateRelay daemon
Wants=network-online.target
After=network-online.target

[Service]
User=$SERVICE_USER
ExecStart="$home/bin/platerelay" run
Restart=on-failure
RestartSec=5
# Exit code 2: a person has to change something first
RestartPreventExitStatus=2
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=full

[Install]
WantedBy=multi-user.target
SERVICE_FILE
    systemctl daemon-reload && systemctl enable --quiet $SERVICE
}

# The three commands

install_daemon() {
    [ -n "$panel" ] || stop "--panel is missing" "Copy the whole install command from the panel."
    # Out of the process list from here on; the daemon takes the token from the environment
    PLATERELAY_ENROLL_TOKEN=${token:-${PLATERELAY_ENROLL_TOKEN:-}}
    export PLATERELAY_ENROLL_TOKEN
    [ -n "$PLATERELAY_ENROLL_TOKEN" ] || stop "--token is missing" "Copy the whole install command from the panel."
    read_facts
    [ "$transfers" = 0 ] || refuse_transfers installed
    if [ -n "$name" ]; then verb=Reinstalling; else verb=Installing; fi
    printf '\n%s%s PlateRelay Daemon %s%s\n%s%s%s\n' "$bold" "$verb" "$VERSION" "$reset" "$dim" "$base" "$reset"
    known=$name
    begin_list Installing 6
    download
    unpack
    create_directories

    if [ -n "$known" ]; then begin_step "New key"; else begin_step Enroll; fi
    was_active=0
    service_active && was_active=1
    [ $was_active = 1 ] && systemctl stop $SERVICE
    swap_in
    set -- --panel "$panel"
    [ -n "$given_name" ] && set -- "$@" --name "$given_name"
    if ! spin "$panel" program app enroll "$@"; then
        message=$(sed -n 's/^error: //p' "$work/output" | head -n 1)
        fail_step "${message:-$(tail -n 1 "$work/output")}"
        awk 'found { print "              " $0 } /^error: / { found = 1 }' "$work/output"
        # Nothing was changed for a daemon that worked before
        if [ -d "$home/app.prev" ]; then roll_back; fi
        [ $was_active = 1 ] && systemctl start $SERVICE
        exit 1
    fi
    finish_step "$panel"
    cp "$work/output" "$work/identity"

    write_command
    begin_step Service
    write_service
    if ! start_service; then
        fail_step "the daemon exited after starting" "See why with  sudo platerelay logs"
        exit 1
    fi
    finish_step started
    rm -rf "$home/app.prev"
    printf '\n%sInstalled.%s The daemon is running and will start at boot.\n' "$green" "$reset"
    if [ -n "$known" ]; then
        printf 'Config and printer access codes were kept.\n\n'
        cat "$work/identity"
        printf '\nCheck that the panel shows the same fingerprint.\n'
    else
        echo
        cat "$work/identity"
        printf '\nCheck that the panel shows the same fingerprint before adding printers.\n'
    fi
}

refuse_transfers() { # WHAT
    if [ "$transfers" = 1 ]; then count="1 file is"; else count="$transfers files are"; fi
    stop "$count being transferred, not $1" "Run the command again when the transfer is done."
}

# The installed script only fetches the script of the new version, which knows how to install itself
hand_over_upgrade() {
    [ -n "$wanted" ] || stop "--version is missing" "Copy the whole upgrade command from the panel."
    [ -d "$home/app" ] || stop "no daemon is installed in $home"
    case $wanted in *[!0-9A-Za-z.-]*) stop "$wanted is not a version" ;; esac
    if ! fetch "$SOURCE/v$wanted/install.sh" "$work/install.sh" 2>"$work/output"; then
        stop "cannot download version $wanted: $(sed -n '$s/^curl: //p' "$work/output")" "Check the version and the network, then run it again."
    fi
    if [ -n "$script_sha256" ] && ! matches "$work/install.sh" "$script_sha256"; then
        stop "the install script of version $wanted is not the published one, not upgraded"
    fi
    set -- upgrade-here --dir "$directory" --source "$SOURCE"
    [ "$no_color" = 1 ] && set -- "$@" --no-color
    sh "$work/install.sh" "$@"
    exit
}

upgrade_here() {
    read_facts
    [ "$transfers" = 0 ] || refuse_transfers upgraded
    current=$(cat "$home/app/VERSION" 2>/dev/null)
    printf '\n%sUpgrading PlateRelay Daemon %s to %s%s\n%s%s%s\n' "$bold" "$current" "$VERSION" "$reset" "$dim" "$base" "$reset"
    begin_list Upgrading 6
    download
    unpack

    begin_step Self-check
    if ! spin checking program app.new --version || ! spin checking program app.new facts; then
        fail_step "the new version does not run on this computer" "$(tail -n 1 "$work/output")" "Nothing was changed."
        rm -rf "$home/app.new"
        exit 1
    fi
    finish_step passed

    begin_step Restart
    # A transfer may have started during the download
    read_facts
    if [ "$transfers" != 0 ]; then
        fail_step "a file is being transferred" "Nothing was changed. Run the command again when the transfer is done."
        exit 1
    fi
    was_active=0
    service_active && was_active=1
    [ $was_active = 1 ] && systemctl stop $SERVICE
    swap_in
    if [ $was_active = 1 ] && ! start_service; then
        systemctl stop $SERVICE
        roll_back
        if start_service; then state="The daemon is running."; else state="The daemon is not running."; fi
        fail_step "the daemon exited after starting" "Rolled back to $current. $state"
        exit 1
    fi
    write_command
    if [ $was_active = 1 ]; then finish_step done; else finish_step "not needed, the daemon was stopped"; fi
    printf '\n%sUpgraded.%s\n' "$green" "$reset"
}

uninstall_daemon() {
    [ -d "$home" ] || stop "no daemon is installed in $home"
    read_facts
    [ "$transfers" = 0 ] || refuse_transfers uninstalled
    echo
    total=3
    if [ "$purge" = 1 ]; then
        if [ "$printers" = 1 ]; then codes="1 printer"; else codes="$printers printers"; fi
        printf 'Remove  program files, config, key, access codes of %s\n' "$codes"
        printf '        %sThis cannot be undone.%s\n\n' "$yellow" "$reset"
        question='Uninstall and delete local data?'
        total=4
    else
        printf 'Remove  program files\nKeep    config, key, printer access codes\n\n'
        question='Uninstall?'
    fi
    confirm "$question" || { echo "Nothing was changed."; exit 0; }
    begin_list Uninstalling $total
    begin_step Service
    systemctl disable --now --quiet $SERVICE >/dev/null 2>&1
    if service_active; then
        fail_step "the service does not stop" "Nothing was removed."
        exit 1
    fi
    rm -f "$UNIT"
    systemctl daemon-reload
    finish_step stopped
    begin_step Program
    spin removing rm -rf "$home/app" "$home/app.new" "$home/app.prev" "$home/downloads" "$home/bin"
    finish_step removed
    begin_step Command
    rm -f "$COMMAND"
    finish_step removed
    if [ "$purge" = 1 ]; then
        begin_step "Local data"
        spin removing rm -rf "$home/data" "$home/config" "$home/logs"
        rmdir "$home" "$directory" 2>/dev/null
        userdel "$SERVICE_USER" >/dev/null 2>&1
        finish_step removed
        printf '\n%sUninstalled.%s Local data deleted.\n' "$green" "$reset"
        [ -n "$name" ] && printf 'Delete "%s" in the panel as well.\n' "$name"
    else
        printf '\n%sUninstalled.%s\nData kept in %s\n' "$green" "$reset" "$home"
    fi
    return 0
}

main() {
    command=install directory=/opt/platerelay
    panel='' token='' given_name='' wanted='' script_sha256='' given_source='' purge=0 no_color=0
    case ${1:-} in
        install | upgrade | upgrade-here | uninstall) command=$1; shift ;;
    esac
    while [ $# -gt 0 ]; do
        case $1 in
            --panel | --token | --name | --dir | --source | --version | --sha256)
                [ $# -ge 2 ] || { echo "error: $1 needs a value" >&2; exit 2; }
                case $1 in
                    --panel) panel=$2 ;;
                    --token) token=$2 ;;
                    --name) given_name=$2 ;;
                    --dir) directory=$2 ;;
                    --source) given_source=$2 ;;
                    --version) wanted=$2 ;;
                    --sha256) script_sha256=$2 ;;
                esac
                shift 2 ;;
            --purge) purge=1; shift ;;
            --no-color) no_color=1; shift ;;
            -h | --help) usage; exit 0 ;;
            *) echo "error: unknown option $1" >&2; exit 2 ;;
        esac
    done
    set_up_output
    [ "$(uname -s)" = Linux ] || stop "this script is for Linux"
    [ "$(id -u)" = 0 ] || stop "administrator rights are needed" "Run the command with sudo."
    command -v systemctl >/dev/null 2>&1 || stop "systemd was not found" "Use the Docker command from the panel instead."
    command -v curl >/dev/null 2>&1 || stop "curl was not found" "Install curl, then run the command again."
    # The directory goes into the service file and the launcher
    case $directory in
        /*) ;;
        *) stop "--dir must be an absolute path" ;;
    esac
    case $directory in *[!A-Za-z0-9/._-]*) stop "--dir may only contain letters, digits and / . _ -" ;; esac
    directory=${directory%/}
    home=$directory/daemon
    if [ -n "$given_source" ]; then
        SOURCE=${given_source%/}
    elif [ "$command" = upgrade ] && [ -f "$home/bin/source" ]; then
        SOURCE=$(cat "$home/bin/source")
    fi
    base=$SOURCE/v$VERSION
    case $(uname -m) in
        x86_64 | amd64) arch=x86_64 sha256=$SHA256_X86_64 ;;
        aarch64 | arm64) arch=aarch64 sha256=$SHA256_AARCH64 ;;
        *) stop "there is no package for $(uname -m)" ;;
    esac

    work=$(mktemp -d) || exit 1
    trap 'rm -rf "$work"' EXIT
    job=
    # Background commands ignore Ctrl+C on their own
    trap '[ -z "$job" ] || kill "$job" 2>/dev/null; exit 130' INT TERM
    case $command in install | upgrade-here) obtain_self ;; esac
    case $command in
        install) install_daemon ;;
        upgrade) hand_over_upgrade ;;
        upgrade-here) upgrade_here ;;
        uninstall) uninstall_daemon ;;
    esac
}

# upgrade and uninstall need this script later. Piped into sh there is no file to copy, so it is fetched again.
obtain_self() {
    self=$work/self.sh
    if [ -f "$0" ] && grep -q '^# Installs, upgrades and removes the PlateRelay daemon' "$0"; then
        cp "$0" "$self"
    elif ! fetch "$base/install.sh" "$self" 2>"$work/output"; then
        stop "cannot reach $base: $(sed -n '$s/^curl: //p' "$work/output")" "Check the network, or choose another download source in the panel."
    fi
}

# Last, so a download that was cut off runs nothing
main "$@"
