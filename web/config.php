<?php
if (!defined('NESH')) { http_response_code(404); exit; }
$relays = getenv('NESH_RELAYS');
return [
    'transport' => 'nostr',
    'relays' => $relays ? array_map('trim', explode(',', $relays)) : [
        'wss://relay.damus.io',
        'wss://nos.lol',
        'wss://relay.primal.net',
        'wss://nostr.mom',
        'wss://offchain.pub',
        'wss://relay.nostr.band',
        'wss://relay.snort.social',
        'wss://purplerelay.com',
        'wss://relay.0xchat.com',
    ],
    'blossom' => getenv('NESH_BLOSSOM') ? array_map('trim', explode(',', getenv('NESH_BLOSSOM'))) : [
        'https://blossom.primal.net',
        'https://nostr.download',
        'https://blossom.band',
        'https://cdn.satellite.earth',
    ],
    'blossomMaxMB' => 50,
    'proxy' => 'https://nesh-proxy.hundalprabh07.workers.dev',
    'maxRelays' => 6,

    'topicWindow' => 3600,
    'ice' => [
        ['urls' => 'stun:stun.cloudflare.com:3478'],
    ],
];
