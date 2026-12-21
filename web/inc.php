<?php
declare(strict_types=1);
if (!defined('NESH')) { http_response_code(404); exit; }
function nesh_is_https(): bool {
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') return true;
    if (strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https') return true;
    if (str_contains((string)($_SERVER['HTTP_CF_VISITOR'] ?? ''), '"https"')) return true;
    return ($_SERVER['SERVER_PORT'] ?? '') === '443';
}
function nesh_is_dev_host(): bool {
    $h = strtolower(preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? '')));
    if ($h === 'localhost' || $h === '[::1]') return true;
    return (bool)filter_var($h, FILTER_VALIDATE_IP) && !filter_var($h, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
}
function nesh_force_https(): void {
    if (nesh_is_https() || nesh_is_dev_host()) return;
    $host = (string)($_SERVER['HTTP_HOST'] ?? '');
    if ($host === '' || !preg_match('/^[A-Za-z0-9.\-:\[\]]+$/', $host)) { http_response_code(400); exit; }
    header('Location: https://' . $host . ($_SERVER['REQUEST_URI'] ?? '/'), true, 301);
    exit;
}
function nesh_common_headers(bool $index = false): void {
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header('Cross-Origin-Opener-Policy: same-origin');
    header('Cross-Origin-Resource-Policy: same-origin');
    header('Permissions-Policy: camera=(self), geolocation=(self), payment=(), usb=(), interest-cohort=(), microphone=(self)');
    if (!$index) header('X-Robots-Tag: noindex, nofollow, noarchive');
    if (nesh_is_https()) header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
}


function nesh_block_copiers(): void {
    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if ($ua === '') return;
    if (preg_match('~(HTTrack|WebCopier|WebZIP|Teleport|SiteSucker|Offline\s?Explorer|WebReaper|Website\s?eXtractor|Cyotek|WebCopy|WebStripper|SiteSnagger|BlackWidow|Grabber|PageNest|SuperBot|\bwget\b|\bcurl\b|python-requests|python-urllib|aiohttp|libwww-perl|Scrapy|node-fetch|axios/|PhantomJS)~i', $ua)) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo "403 Forbidden\n";
        exit;
    }
}
