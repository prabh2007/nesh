<?php
declare(strict_types=1);
define('NESH', 1);
require __DIR__ . '/inc.php';
nesh_force_https();
nesh_block_copiers();
nesh_common_headers(true);
$conf = require __DIR__ . '/config.php';
$transport = 'nostr';
$relays = $transport === 'nostr' ? array_values(array_filter((array)($conf['relays'] ?? []), fn($r) => preg_match('#^wss?://[A-Za-z0-9.\-:\[\]]+(/[^\s"\']*)?$#', (string)$r))) : [];
$blossom = array_values(array_unique(array_filter(array_map(fn($u) => rtrim((string)$u, '/'), (array)($conf['blossom'] ?? [])), fn($u) => preg_match('#^https://[A-Za-z0-9.\-]+(:\d+)?$#', $u))));
$proxy = rtrim((string)($conf['proxy'] ?? ''), '/');
if (!preg_match('#^https://[A-Za-z0-9.\-]+(:\d+)?$#', $proxy)) $proxy = '';
if ($proxy) { $relays = []; $blossom = []; }
$connect = "'self'" . ($proxy ? ' ' . $proxy . ' ' . preg_replace('#^https://#', 'wss://', $proxy) : '') . ($blossom ? ' ' . implode(' ', $blossom) : '') . ($relays ? ' ' . implode(' ', array_unique(array_map(fn($r) => preg_replace('#^(wss?://[^/]+).*#', '$1', $r), $relays))) : '');
$clientConf = ['transport' => $transport, 'proxy' => $proxy, 'maxRelays' => max(1, min(10, (int)($conf['maxRelays'] ?? 6))), 'topicWindow' => max(60, min(86400, (int)($conf['topicWindow'] ?? 3600))), 'relays' => $proxy ? array_values(array_filter((array)($conf['relays'] ?? []), fn($r) => preg_match('#^wss://[A-Za-z0-9.\-]+/?$#', (string)$r))) : $relays, 'ice' => $proxy ? [] : array_values((array)($conf['ice'] ?? [])), 'blossom' => $proxy ? array_values(array_unique(array_filter(array_map(fn($u) => rtrim((string)$u, '/'), (array)($conf['blossom'] ?? [])), fn($u) => preg_match('#^https://[A-Za-z0-9.\-]+$#', $u)))) : $blossom, 'blossomMax' => max(1, (int)($conf['blossomMaxMB'] ?? 50)) * 1048576];
$nonce = base64_encode(random_bytes(16));
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header("Content-Security-Policy: default-src 'none'; script-src 'self' 'nonce-$nonce'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src $connect; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'");
function v(string $f): string { $t = @filemtime(__DIR__ . '/' . $f); return $f . '?v=' . ($t ?: 1); }
if (!ob_start('ob_gzhandler')) ob_start();
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f2f2f7">
<meta name="color-scheme" content="light dark">
<meta name="referrer" content="no-referrer">
<title>Nesh</title>
<link rel="manifest" href="/manifest.webmanifest">
<?php
$homeFaq = [
  ["Is Nesh free, and do I need an account?", "Nesh is free. There is no account, phone number or email to give. Type any nickname and you are in.", "Getting started"],
  ["How do I start a private chat?", "Type any nickname, tap Create room, then share the secure link or QR code. No sign-up, phone number or email is needed.", "Getting started"],
  ["How do I invite someone safely?", "Show the QR code in person, or send the link over a channel you trust. Never post it publicly. When they join, compare the six-emoji safety code to confirm it is really them.", "Getting started"],
  ["Is there an Android app, and does it work with Tor?", "Yes to both. Install the free Android app (APK with a published SHA-256 checksum, or Google Play) or use any browser. For the strongest IP protection use Tor Browser or the Nesh .onion address.", "Getting started"],
  ["What does the Android app add compared with the web version?", "The app adds its own PIN with fingerprint or face unlock and an emergency PIN, private alerts when the app is closed, a scrambled in-app keyboard, a live Shield security score and screenshot blocking. The web version stays fully usable and rooms work across both.", "Getting started"],
  ["Can Nesh read my messages?", "No. Messages are encrypted on your device with a key stored in the invite link after the # symbol, which browsers never send to a server.", "Privacy and encryption"],
  ["How strong is the encryption?", "Messages use AES-256-GCM. New rooms and every key refresh use a random 256-bit room secret created on your device. Older links with a 128-bit secret still work and upgrade at the next refresh.", "Privacy and encryption"],
  ["Do messages disappear?", "You can set a vanishing timer of 30 seconds, 5 minutes, 1 hour or 1 day, and burn the whole room with its shared files for every member in one tap. A screenshot or copy a member saved cannot be erased.", "Privacy and encryption"],
  ["What if my invite link leaks?", "Lock the room so nobody new can join, let the key rotate so the old link stops working, and burn the room if sensitive things were shared. Rotating cannot erase what someone already read.", "If something goes wrong"],
  ["What if I lose the link or clear my browser data?", "Saved rooms and your random identity key are removed from that device. There is no account to recover, so keep the invite link if you want to return.", "If something goes wrong"],
];
$ld = json_decode(<<<'J'
{"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"https://guhya.space/#org","name":"Guhya Technologies","url":"https://guhya.space","logo":{"@type":"ImageObject","url":"https://nesh.guhya.space/icon-512.png","width":512,"height":512}},{"@type":"WebSite","@id":"https://nesh.guhya.space/#website","url":"https://nesh.guhya.space/","name":"Nesh","publisher":{"@id":"https://guhya.space/#org"},"potentialAction":{"@type":"SearchAction","target":{"@type":"EntryPoint","urlTemplate":"https://nesh.guhya.space/search/?q={search_term_string}"},"query-input":"required name=search_term_string"}},{"@type":["WebApplication","MobileApplication"],"@id":"https://nesh.guhya.space/#app","name":"Nesh","url":"https://nesh.guhya.space/","applicationCategory":"CommunicationApplication","operatingSystem":"Android 10 or newer, Web (any modern browser), Tor Browser","isAccessibleForFree":true,"downloadUrl":"https://nesh.guhya.space/download-nesh/","installUrl":"https://nesh.guhya.space/download-nesh/","browserRequirements":"Web version requires a modern web browser with Web Crypto","featureList":["No account, phone number or email","End-to-end encrypted group and pair rooms","Rooms with no owner or admin","Burn a room for everyone","Vanishing messages","Six-emoji safety code","Photo metadata stripping","Tor Browser and .onion support","Android app with published SHA-256 checksum and VirusTotal lookup","Google Play and direct APK download","Android app PIN with fingerprint or face unlock and an emergency PIN","Private alerts when the app is closed","Scrambled in-app keyboard","Shield live security score","Screenshot block and clipboard wipe"],"description":"Anonymous end-to-end encrypted chat rooms with no accounts, no phone number and no email. Available as a free Android app (APK and Google Play), on the web and as a Tor .onion service.","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"publisher":{"@id":"https://guhya.space/#org"}}]}
J
, true);
$ld['@graph'][] = ['@type' => 'FAQPage', 'mainEntity' => array_map(fn($x) => ['@type' => 'Question', 'name' => $x[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $x[1]]], $homeFaq)];
?><link rel="icon" type="image/svg+xml" href="<?= v('icon.svg') ?>">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=4">
<link rel="alternate icon" href="/favicon.ico?v=4" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4">
<meta name="application-name" content="Nesh">
<meta name="apple-mobile-web-app-title" content="Nesh">
<meta name="format-detection" content="telephone=no">
<link rel="preload" href="fonts/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<script nonce="<?= $nonce ?>">try{var t=localStorage.getItem('nesh.theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<link rel="stylesheet" href="<?= v('style.css') ?>">
<link rel="stylesheet" href="<?= v('prabh.css') ?>">
<script nonce="<?= $nonce ?>" src="<?= v('prabh.js') ?>"></script>
<script type="application/json" id="nesh-config"><?= json_encode($clientConf, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES) ?></script>
</head>
<body data-view="home">
<svg width="0" height="0" class="sprite" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-logo" viewBox="0 0 32 32"><defs><linearGradient id="nl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b73ff"/><stop offset="1" stop-color="#4b3ae0"/></linearGradient></defs><circle cx="16" cy="16" r="12.5" fill="none" stroke="url(#nl)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="62.8 15.7" transform="rotate(-35 16 16)"/><circle cx="16" cy="16" r="7" fill="none" stroke="url(#nl)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="35.2 8.8" transform="rotate(145 16 16)"/><circle cx="16" cy="16" r="2.8" fill="url(#nl)" stroke="none"/></symbol>
    <symbol id="i-send" viewBox="0 0 24 24"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></symbol>
    <symbol id="i-clip" viewBox="0 0 24 24"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></symbol>
    <symbol id="i-image" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/></symbol>
    <symbol id="i-mic" viewBox="0 0 24 24"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/></symbol>
    <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></symbol>
    <symbol id="i-share" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/></symbol>
    <symbol id="i-back" viewBox="0 0 24 24"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></symbol>
    <symbol id="i-users" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></symbol>
    <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></symbol>
    <symbol id="i-moon" viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/></symbol>
    <symbol id="i-lock" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></symbol>
    <symbol id="i-download" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></symbol>
    <symbol id="i-x" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></symbol>
    <symbol id="i-file" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></symbol>
    <symbol id="i-logout" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></symbol>
    <symbol id="i-radio" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></symbol>
    <symbol id="i-chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
    <symbol id="i-down" viewBox="0 0 24 24"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></symbol>
    <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></symbol>
    <symbol id="i-qr" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20h.01M17 20h.01"/></symbol>
    <symbol id="i-flame" viewBox="0 0 24 24"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></symbol>
    <symbol id="i-timer" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></symbol>
    <symbol id="i-eyeoff" viewBox="0 0 24 24"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="M2 2l20 20"/></symbol>
    <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></symbol>
    <symbol id="i-zap" viewBox="0 0 24 24"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></symbol>
    <symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></symbol>
    <symbol id="i-pause" viewBox="0 0 24 24"><path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor"/></symbol>
    <symbol id="i-key" viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M16 7l3 3M14 9l2 2"/></symbol>
    <symbol id="i-palette" viewBox="0 0 24 24"><path d="M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-2a2 2 0 0 0-1.4 3.4c.6.6.5 2.6-2.6 2.6z"/><circle cx="7.5" cy="11" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16.5" cy="11" r="1"/></symbol>
    <symbol id="i-home" viewBox="0 0 24 24"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></symbol>
    <symbol id="i-up" viewBox="0 0 24 24"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></symbol>
    <symbol id="i-compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/></symbol>
    <symbol id="i-book" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></symbol>
    <symbol id="i-mail" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></symbol>
    <symbol id="i-pen" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-5.4A8 8 0 1 1 21 12z"/></symbol>
    <symbol id="i-camera" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></symbol>
  </defs>
</svg>
<main id="app">
  <section id="home" class="view active" aria-label="Start">
    <button class="btn icon theme-fab" data-act="theme" aria-label="Switch light / dark"><svg class="ic ic-moon"><use href="#i-moon"/></svg><svg class="ic ic-sun"><use href="#i-sun"/></svg></button>
    <div class="home-wrap">
      <header class="appbar">
        <div class="wordmark"><svg class="ic"><use href="#i-logo"/></svg><span>nesh</span></div>
        <span class="eyebrow"><svg class="ic"><use href="#i-shield"/></svg>End-to-end encrypted</span>
      </header>

      <article class="hero" id="tile-start">
        <div class="hero-copy">
          <h1>Private chat, no phone number</h1>
          <p class="lede">Create a room, share the link and start talking. Messages are encrypted on your device.</p>
          <div class="hero-actions">
            <button id="btn-continue" class="btn cta lg" type="button"><span>Get started</span><svg class="ic"><use href="#i-arrow"/></svg></button>
          </div>
        </div>
        <picture><source srcset="img/cut-phone.webp" type="image/webp"><img class="b-cut-phone" src="img/cut-phone.png" alt="" width="568" height="672" decoding="async" fetchpriority="high"></picture>
      </article>

      <div class="home-cols">
        <div class="col col-a">
          <section class="sec" id="tile-create">
            <h3 class="sec-h">Start a chat</h3>
            <div class="card plain">
              <div>
                <label class="lbl" for="name-input">Your name</label>
                <div class="field"><input id="name-input" type="text" maxlength="20" autocomplete="nickname" spellcheck="false" placeholder="Your name" aria-label="Your name"></div>
              </div>
              <button id="btn-create" class="btn cta xl"><svg class="ic"><use href="#i-chat"/></svg><span>Create group room</span></button>
            </div>
            <div class="pair">
              <span class="pair-art" aria-hidden="true"></span>
              <div class="pair-body">
                <span class="badge glass"><svg class="ic"><use href="#i-key"/></svg></span>
                <h2>Two-person room</h2>
                <p>One invite, used once. Then it seals.</p>
                <button id="btn-create-duo" class="btn glass lg"><svg class="ic"><use href="#i-key"/></svg><span>Create pair room</span></button>
              </div>
            </div>
          </section>
          <section class="sec" id="tile-join">
            <h3 class="sec-h">Join a room</h3>
            <div class="card plain">
              <div class="join-row">
                <div class="field grow"><input id="code-input" type="text" maxlength="6" placeholder="ABC123" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></div>
                <button id="btn-join" class="btn cta icon xl" disabled aria-label="Ask to join"><svg class="ic"><use href="#i-arrow"/></svg></button>
              </div>
              <p class="hint">Someone inside approves you with an emoji check.</p>
              <button type="button" id="btn-scan" class="scan-card" aria-label="Scan a QR code to join">
                <span class="scan-t"><b>Scan QR to join</b><small>Use your camera to scan an invite</small></span>
                <span class="scan-ic"><svg class="ic"><use href="#i-qr"/></svg></span>
              </button>
            </div>
          </section>
        </div>

        <div class="col col-b">
          <section id="my-rooms" class="sec" hidden>
            <h3 class="sec-h"><span>Your rooms</span><span id="my-rooms-n" class="pill">0</span></h3>
            <div class="card">
              <div id="my-rooms-list" class="nearby-list rooms-list"></div>
              <p class="hint">Saved only on this device. Tap ✕ to delete one.</p>
            </div>
          </section>
          <section class="sec" id="tile-near">
            <h3 class="sec-h"><span id="nearby-title">Nearby on your WiFi</span><span id="net-pill" class="pill">checking</span><button id="btn-rescan" class="btn icon sm quiet" aria-label="Look again"><svg class="ic"><use href="#i-radio"/></svg></button></h3>
            <div class="card">
              <div id="scope-bar" class="scope" hidden><button id="scope-world" class="on" type="button">Worldwide</button><button id="scope-near" type="button">Near me</button><button id="scope-wifi" type="button">My WiFi</button></div>
              <p id="scope-note" class="hint scope-note" hidden></p>
              <div id="nearby-list" class="nearby-list"><div class="nearby-empty"><span class="radar"><i></i><i></i><i></i></span><p>Looking for rooms on this network…</p></div></div>
            </div>
          </section>
        </div>

        

        
      </div>
      <nav class="dock" aria-label="Quick navigation">
      <button type="button" data-go="tile-start" aria-label="Start"><svg class="ic"><use href="#i-home"/></svg><span>Start</span></button>
      <button type="button" data-go="tile-create" aria-label="Create"><svg class="ic"><use href="#i-chat"/></svg><span>Create</span></button>
      <button type="button" data-go="tile-join" aria-label="Join"><svg class="ic"><use href="#i-arrow"/></svg><span>Join</span></button>
      <button type="button" data-go="tile-near" aria-label="Nearby"><svg class="ic"><use href="#i-radio"/></svg><span>Nearby</span></button>
    </nav>
  </section>
  <section id="room" class="view" aria-label="Chat room">
    <aside id="side" class="side" aria-label="Room details">
      <div class="side-top">
        <button class="btn icon sm only-mobile" id="side-close" aria-label="Back to chat"><svg class="ic"><use href="#i-back"/></svg></button>
        <b class="side-title only-mobile">Room info</b>
        <div class="wordmark sm"><svg class="ic"><use href="#i-logo"/></svg><span>nesh</span></div>
        <div class="side-actions">
          <button class="btn icon sm" data-act="theme" aria-label="Switch light / dark"><svg class="ic ic-moon"><use href="#i-moon"/></svg><svg class="ic ic-sun"><use href="#i-sun"/></svg></button>
        </div>
      </div>
      <div class="me-card">
        <div id="me-av" class="av lg">?</div>
        <div class="me-info"><label for="me-name" class="label">Your name</label><div class="field slim"><input id="me-name" maxlength="20" spellcheck="false"></div></div>
      </div>
      <section class="block seal-block">
        <h2>Safety code</h2>
        <div id="safety"></div>
        <p class="hint">Everyone in this room sees the same six emoji. If yours are different, you aren’t in the same room.</p>
      </section>
      <section class="block" id="invite-block">
        <h2>Invite</h2>
        <p id="duo-note" class="hint" hidden></p>
        <div class="qr-wrap"><div id="qr" class="qr"></div></div>
        <div class="code-row"><b id="room-code" class="code">······</b><button class="btn icon sm" id="copy-code" aria-label="Copy room code"><svg class="ic"><use href="#i-copy"/></svg></button></div>
        <p id="local-warn" class="warn" hidden>You’re on <b>localhost</b>. Phones can’t reach that address.</p>
        <div class="share-row">
          <button class="btn sm" id="copy-link"><svg class="ic"><use href="#i-key"/></svg><span>Copy secure link</span></button>
          <button class="btn sm" id="share-link"><svg class="ic"><use href="#i-share"/></svg><span>Share</span></button>
        </div>
        <p class="hint">The link carries the key after the “#”, which browsers never send to any server.</p>
      </section>
      <section class="block">
        <h2><span>In this room</span><span id="people-count" class="pill">1</span></h2>
        <ul id="people-list"></ul>
      </section>
      <section class="block" id="rules-block">
        <h2><span>Who can join</span></h2>
        <div class="opt-list" role="radiogroup" aria-label="Who lets new people in">
          <label class="opt"><input type="radio" name="ap" value="auto" checked><i></i><span><b>One at a time</b><small>The request goes to one member, then the next if there is no answer in 20 s.</small></span></label>
          <label class="opt"><input type="radio" name="ap" value="all"><i></i><span><b>Everyone</b><small>All members see it. The first answer decides.</small></span></label>
          <label class="opt"><input type="radio" name="ap" value="lock"><i></i><span><b>Locked</b><small>Nobody new can join.</small></span></label>
        </div>
        <label class="row toggle"><span class="row-t"><svg class="ic"><use href="#i-shield"/></svg>A second member must agree</span><input type="checkbox" id="tg-q"><i></i></label>
        <p class="hint">Nobody owns this room. Every member is equal and any member can change this.</p>
      </section>
      <section class="block" id="perm-block">
        <h2><span>Permissions</span></h2>
        <div id="perm-list" class="perm-list"></div>
        <p class="hint">Asked only when you use a feature. Nothing is recorded or sent unless you tap it.</p>
      </section>
      <section class="block" id="bg-block">
        <h2><span>Chat background</span><span id="bg-cur" class="pill">Classic</span></h2>
        <div id="bg-picker" class="bgp"></div>
      </section>
      <details class="block fold" open>
        <summary><span class="fold-t">Privacy &amp; messages<small>Vanishing, receipts, offline delivery</small></span></summary>
        <label class="row"><span class="row-t"><svg class="ic"><use href="#i-timer"/></svg>Vanishing messages</span>
          <select id="sel-ttl" aria-label="Vanishing messages"><option value="0">Off</option><option value="30">30 seconds</option><option value="300">5 minutes</option><option value="3600">1 hour</option><option value="86400">1 day</option></select></label>
        <label class="row toggle" title="On: chat is saved on this device and sent to people who are offline. Off: simple mode, nothing saved, only people online now get messages"><span class="row-t"><svg class="ic"><use href="#i-mail"/></svg>Save chat &amp; deliver offline (off = simple mode)</span><input type="checkbox" id="tg-mbox" checked><i></i></label>
        <label class="row toggle" title="Off: people won’t see when you have read their messages (you still confirm they were received)"><span class="row-t"><svg class="ic"><use href="#i-info"/></svg>Send read receipts (Seen)</span><input type="checkbox" id="tg-rcpt" checked><i></i></label>
        <label class="row toggle" title="Off: people won’t see when you are typing"><span class="row-t"><svg class="ic"><use href="#i-info"/></svg>Show when I’m typing</span><input type="checkbox" id="tg-typ" checked><i></i></label>
      </details>
      <details class="block fold">
        <summary><span class="fold-t">Alerts<small>Sounds</small></span></summary>
        <label class="row toggle"><span class="row-t"><svg class="ic"><use href="#i-radio"/></svg>Sound alerts</span><input type="checkbox" id="tg-sound" checked><i></i></label>
      </details>
      <details class="block fold">
        <summary><span class="fold-t">Room visibility<small>Who can find this room</small></span></summary>
        <label class="row toggle" id="row-discover"><span class="row-t"><svg class="ic"><use href="#i-radio"/></svg>Show room in Nearby</span><input type="checkbox" id="tg-discover" checked><i></i></label>
        <label class="row" id="row-lobby"><span class="row-t"><svg class="ic"><use href="#i-radio"/></svg>List room publicly</span>
          <select id="sel-lobby" aria-label="List room publicly"><option value="off">Private</option><option value="world">Worldwide</option><option value="near">Near me</option><option value="wifi">My WiFi</option></select></label>
        <p class="hint">Public listing shows the room code and member count to anyone. Keep sensitive rooms Private.</p>
      </details>
      <details class="block fold">
        <summary><span class="fold-t">Connection &amp; security<small>Links, keys, proxy</small></span></summary>
        <label class="row toggle"><span class="row-t"><svg class="ic"><use href="#i-zap"/></svg>Direct links to devices</span><input type="checkbox" id="tg-direct" checked><i></i></label>
        <label class="row toggle"><span class="row-t"><svg class="ic"><use href="#i-shield"/></svg>Links across the internet</span><input type="checkbox" id="tg-wan"><i></i></label>
        <p id="hint-wan" class="hint">Lets people on other networks connect straight to you. A public STUN server and your peers see your IP address. Off keeps links on your WiFi.</p>
        <label class="row toggle"><span class="row-t"><svg class="ic"><use href="#i-key"/></svg>New key when someone deletes the room</span><input type="checkbox" id="tg-strict" checked><i></i></label>
        <button type="button" id="px-status" class="px-status" data-s="checking" aria-live="polite" title="Tap to check again"><i class="px-dot"></i><span class="px-txt"><b class="px-t">Checking proxy…</b><small class="px-s"></small></span><svg class="ic"><use href="#i-info"/></svg></button>
        <div id="my-net" class="netcard" hidden></div>
      </details>
      <div class="side-end">
        <button id="btn-burn" class="btn danger"><svg class="ic"><use href="#i-flame"/></svg><span>Burn room for everyone</span></button>
        <button id="btn-leave" class="btn"><svg class="ic"><use href="#i-logout"/></svg><span>Delete room from this device</span></button>
        <button id="btn-panic2" class="btn only-mobile" type="button"><svg class="ic"><use href="#i-eyeoff"/></svg><span>Panic: wipe this tab and leave</span></button>
      </div>
    </aside>
    <div id="scrim" class="scrim"></div>
    <section class="chat">
      <header class="chat-head">
        <button class="btn icon sm only-mobile" id="btn-back" aria-label="Back to my rooms"><svg class="ic"><use href="#i-back"/></svg></button>
        <div class="chat-title">
          <b id="chat-title">Room</b>
          <div class="chat-meta">
            <span id="chat-sub" class="sub-line"><i class="dot"></i><em>Connecting</em></span>
            <button id="ttl-chip" class="chip" hidden title="Vanishing messages"><svg class="ic"><use href="#i-timer"/></svg><span></span></button>
          </div>
        </div>
        <div class="avatars" id="head-avatars"></div>
        <button class="btn icon sm" id="btn-bg" aria-label="Chat background" title="Chat background"><svg class="ic"><use href="#i-palette"/></svg></button>
        <button class="btn icon sm" id="btn-panic" aria-label="Panic: wipe this tab and leave" title="Panic wipe (or press Esc three times)"><svg class="ic"><use href="#i-eyeoff"/></svg></button>
        <button class="btn icon sm only-mobile" id="btn-side" aria-label="Room details"><svg class="ic"><use href="#i-info"/></svg></button>
      </header>
      <div id="requests" class="requests" aria-live="assertive"></div>
      <div class="msgs-wrap">
        <div id="messages" class="messages" role="log" aria-live="polite">
          <div id="empty" class="empty">
            <div class="empty-art"><span class="radar big"><i></i><i></i><i></i></span><svg class="ic"><use href="#i-lock"/></svg></div>
            <h3 id="empty-h">Waiting for someone to join</h3>
            <p id="empty-p"></p>
            <div class="empty-actions">
              <button class="btn primary" id="empty-share"><svg class="ic"><use href="#i-share"/></svg><span>Send invite</span></button>
              <button class="btn only-mobile" id="empty-qr"><svg class="ic"><use href="#i-qr"/></svg><span>Show QR</span></button>
            </div>
          </div>
        </div>
        <button id="jump" class="btn icon jump" hidden aria-label="Jump to latest"><svg class="ic"><use href="#i-down"/></svg><i id="jump-n"></i></button>
        <div id="drop" class="drop"><div><svg class="ic"><use href="#i-download"/></svg><b>Drop to send</b></div></div>
      </div>
      <div id="typing" class="typing" hidden><span class="tdots"><i></i><i></i><i></i></span><em></em></div>
      <footer class="composer">
        <div id="reply-bar" class="reply-bar" hidden>
          <div class="rb-body"><b id="rb-who"></b><span id="rb-tx"></span></div>
          <img id="rb-th" class="rb-th" alt="" hidden>
          <button class="btn icon sm quiet" id="rb-x" type="button" aria-label="Cancel reply"><svg class="ic"><use href="#i-x"/></svg></button>
        </div>
        <div id="rec-bar" class="rec-bar" hidden>
          <span class="rec-dot"></span><b id="rec-time">0:00</b><span class="rec-wave"><i></i><i></i><i></i><i></i><i></i></span>
          <button class="btn icon sm" id="rec-cancel" aria-label="Cancel"><svg class="ic"><use href="#i-x"/></svg></button>
          <button class="btn icon sm primary" id="rec-send" aria-label="Send voice note"><svg class="ic"><use href="#i-send"/></svg></button>
        </div>
        <div id="comp-main" class="comp-main">
          <div class="tools">
            <button class="btn icon" id="btn-file" aria-label="Attach file"><svg class="ic"><use href="#i-clip"/></svg></button>
            <button class="btn icon" id="btn-img" aria-label="Send photo or video"><svg class="ic"><use href="#i-image"/></svg></button>
            <button class="btn icon" id="btn-cam" aria-label="Take a photo"><svg class="ic"><use href="#i-camera"/></svg></button>
          </div>
          <div class="field grow comp-field"><textarea id="msg-input" rows="1" placeholder="Write a message" maxlength="4000" enterkeyhint="send"></textarea></div>
          <button class="btn icon" id="btn-mic" aria-label="Record voice note"><svg class="ic"><use href="#i-mic"/></svg></button>
          <button class="btn icon primary" id="btn-send" aria-label="Send" hidden><svg class="ic"><use href="#i-send"/></svg></button>
        </div>
      </footer>
      <input type="file" id="file-in" hidden multiple>
      <input type="file" id="img-in" accept="image/*,video/*" hidden multiple>
      <input type="file" id="cam-in" accept="image/*,video/*" capture="environment" hidden>
    </section>
  </section>
</main>
<div id="modal" class="modal" hidden><div id="modal-card" class="modal-card" role="dialog" aria-modal="true"></div></div>
<div id="lightbox" class="lightbox" hidden><button class="btn icon" id="lb-close" aria-label="Close"><svg class="ic"><use href="#i-x"/></svg></button><img alt=""><a id="lb-dl" class="btn" download><svg class="ic"><use href="#i-download"/></svg><span>Save</span></a></div>
<div id="toast" class="toast" role="status"></div>
<div id="scan" class="scan" hidden role="dialog" aria-modal="true" aria-label="Scan invite QR">
  <div class="scan-top"><button type="button" id="scan-close" class="btn icon" aria-label="Close scanner"><svg class="ic"><use href="#i-x"/></svg></button><b>Scan invite QR</b></div>
  <div class="scan-stage"><video id="scan-video" playsinline muted></video><i class="scan-frame" aria-hidden="true"></i></div>
  <p id="scan-msg" class="scan-msg" aria-live="polite"></p>
  <div class="scan-actions">
    <button type="button" id="scan-torch" class="btn" hidden aria-pressed="false"><svg class="ic"><use href="#i-zap"/></svg><span>Flashlight</span></button>
    <button type="button" id="scan-pick" class="btn"><svg class="ic"><use href="#i-image"/></svg><span>Choose a photo</span></button>
    <button type="button" id="scan-open" class="btn cta" hidden><span>Open invite</span><svg class="ic"><use href="#i-arrow"/></svg></button>
  </div>
  <input type="file" id="scan-file" accept="image/*" hidden>
</div>

<script nonce="<?= $nonce ?>" src="<?= v('qr.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('nostr-crypto.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('net.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('strip.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('blossom.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('app.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('jsqr.min.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('scan.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('ui.js') ?>"></script>
<script nonce="<?= $nonce ?>" src="<?= v('img.js') ?>" defer></script>
<script nonce="<?= $nonce ?>" src="<?= v('app-promo.js') ?>" defer></script>
</body>
</html>