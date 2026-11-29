#!/usr/bin/env bash
set -euo pipefail

# Setup awal VPS Ubuntu 24.04 untuk SMARTSPACE AI
# Jalankan sebagai root atau dengan sudo: sudo bash setup-ubuntu24.sh

apt update && apt upgrade -y

# 1. Nginx, Git, Curl, Unzip
apt install -y nginx git curl unzip

# 2. PHP 8.3 + ekstensi Laravel & PostgreSQL & DomPDF
apt install -y php8.3-fpm php8.3-cli php8.3-pgsql php8.3-mbstring \
  php8.3-xml php8.3-curl php8.3-zip php8.3-gd php8.3-bcmath php8.3-intl

# 3. Composer
if ! command -v composer >/dev/null 2>&1; then
  curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer
fi

# 4. Node.js 20 LTS
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt install -y nodejs
fi

# 5. PostgreSQL + Certbot (SSL Let's Encrypt)
apt install -y postgresql postgresql-contrib certbot python3-certbot-nginx

systemctl enable nginx php8.3-fpm postgresql
systemctl start nginx php8.3-fpm postgresql

echo ""
echo "✅ Paket dasar Ubuntu 24.04 terpasang!"
echo "Langkah berikutnya:"
echo "1. Buat database PostgreSQL:"
echo "   sudo -u postgres psql -c \"CREATE USER smartspace WITH PASSWORD 'password_kuat';\""
echo "   sudo -u postgres psql -c \"CREATE DATABASE smartspace OWNER smartspace;\""
echo "2. Clone repo ke /var/www/smartspace:"
echo "   git clone https://github.com/Zeer090/Lokara.git /var/www/smartspace"
echo "3. Salin & isi .env backend dan frontend, lalu jalankan deploy.sh"
