FROM php:8.5-apache
RUN docker-php-ext-install pdo_mysql
COPY api.php /var/www/html/api.php
EXPOSE 80
