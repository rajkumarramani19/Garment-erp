# The Jia orb for Mac

A small glass orb on the desktop, the same as on Jia's first screen. A click opens Jia in Safari, a pull moves
it, a right click shows a menu. It starts by itself at sign-in.

`install.sh` is the whole program. It downloads the official Electron release,
checks it against Electron's checksum, writes the orb's files next to it and
adds a LaunchAgent, all for the current user only. It holds no key and no data:
Jia's own sign-in protects everything behind the click.

    bash install.sh          # install, or update without downloading Electron again
    bash install.sh remove   # remove everything

To update Electron, change `VERSION` and both checksums (SHASUMS256.txt).
