/* Where daemons are downloaded from. Each release holds the packages and the install scripts, which know their own version and checksums. */
export const DAEMON_VERSION = "0.1.0";
const DOWNLOADS = "https://github.com/PlateRelay/PlateRelay/releases/download";
const IMAGE = "ghcr.io/platerelay/daemon";

/* Names are free text and end up in a shell of the person who pastes the command, so nothing in them may be interpreted. */
const sh = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;
/* PowerShell also ends a string at typographic single quotes. */
const ps = (text: string) => `'${text.replace(/['\u2018-\u201b]/g, "$&$&")}'`;

export function installCommands(panel: string, name: string, token: string) {
  const release = `${DOWNLOADS}/v${DAEMON_VERSION}`;
  return {
    linux: `curl -fsSL ${release}/install.sh | sudo sh -s -- --panel ${sh(panel)} --token ${token} --name ${sh(name)}`,
    windows: `& ([scriptblock]::Create((irm ${release}/install.ps1))) -Panel ${ps(panel)} -Token ${token} -Name ${ps(name)}`,
    docker: `docker run -d --name platerelay-daemon --restart unless-stopped --network host -e PLATERELAY_ENROLL_TOKEN=${token} -v platerelay-daemon:/data ${IMAGE}:${DAEMON_VERSION} run --panel ${sh(panel)} --name ${sh(name)}`,
  };
}

/** For a daemon too old to talk to this panel; it shows the command to the person at its machine. */
export function upgradeCommand(platform: string): string {
  return `${platform.toLowerCase().startsWith("windows") ? "" : "sudo "}platerelay upgrade --version ${DAEMON_VERSION}`;
}
