#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
#  Instala una version FIJA de Stellar CLI en el Codespace, para que
#  toda la sala use exactamente la misma el dia del taller.
#
#  Descarga el binario precompilado del release oficial y verifica su
#  sha256 antes de instalarlo. Si algo falla, compila esa misma version
#  con cargo (mas lento, pero no depende de la descarga).
#
#  Para cambiar de version: actualiza VERSION y los dos SHA256 con los
#  valores publicados en
#  https://github.com/stellar/stellar-cli/releases/tag/v<VERSION>
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail

VERSION="30.0.1"
SHA256_X86_64="48c70074020e09af0a3ebbd2bf62d53c9aec47935e49a112d3cd90fb4e37658f"
SHA256_AARCH64="145785bb4bfd9711a7af1b4cf13a38ae31034421401a5fed061be35baf01373a"

install_from_release() {
  local arch expected archive url tmp
  arch="$(uname -m)"
  case "$arch" in
    x86_64) expected="$SHA256_X86_64" ;;
    aarch64 | arm64) arch="aarch64"; expected="$SHA256_AARCH64" ;;
    *) echo "Arquitectura no soportada por el binario precompilado: $arch"; return 1 ;;
  esac

  archive="stellar-cli-${VERSION}-${arch}-unknown-linux-gnu.tar.gz"
  url="https://github.com/stellar/stellar-cli/releases/download/v${VERSION}/${archive}"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' RETURN

  echo "Descargando Stellar CLI ${VERSION} (${arch})..."
  curl -fsSL "$url" -o "$tmp/$archive"
  echo "${expected}  $tmp/$archive" | sha256sum -c -
  tar -xzf "$tmp/$archive" -C "$tmp"
  sudo install -m 0755 "$tmp/stellar" /usr/local/bin/stellar
}

if ! install_from_release; then
  echo "No se pudo instalar el binario precompilado, compilando con cargo..."
  cargo install --locked stellar-cli --version "$VERSION" --no-default-features
fi

stellar --version
