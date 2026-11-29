#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/smartspace"
cd "$APP_DIR"

echo "🔄 Pull kode terbaru..."
git pull origin main

echo "🐘 Build Backend Laravel..."
cd "$APP_DIR/backend"
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan storage:link || true
php artisan config:cache
php artisan route:cache
php artisan view:cache
chown -R www-data:www-data storage bootstrap/cache

echo "⚛️ Build Frontend React..."
cd "$APP_DIR/frontend"
npm ci
npm run build

echo "🚀 Reload Nginx & PHP-FPM..."
systemctl reload php8.3-fpm
systemctl reload nginx

echo "✅ Deploy selesai!"
