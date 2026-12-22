<?php
/**
 * Server-side Open Graph / Twitter Card injector for Hostinger Apache hosting.
 * Ensures shared /campaign/:slug links display the campaign share card instead
 * of the generic homepage logo and title across WhatsApp, Facebook, X, iMessage, etc.
 */

$indexPath = __DIR__ . '/index.html';
if (!is_file($indexPath)) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=UTF-8');
    echo 'Application shell not found.';
    exit;
}

$html = file_get_contents($indexPath);
if ($html === false) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=UTF-8');
    echo 'Unable to load application shell.';
    exit;
}

$rawId = $_GET['id'] ?? '';
if ($rawId === '' && isset($_SERVER['REQUEST_URI'])) {
    if (preg_match('#/campaign/([^/?\#]+)#', $_SERVER['REQUEST_URI'], $matches)) {
        $rawId = rawurldecode($matches[1]);
    }
}
$id = trim((string) preg_replace('/[^a-zA-Z0-9_-]/', '', (string) $rawId));

function plain_text_excerpt($value, $maxLength = 280) {
    $text = trim((string) $value);
    $firstChar = substr($text, 0, 1);
    $lastChar = substr($text, -1);
    if (($firstChar === '"' && $lastChar === '"') || ($firstChar === "'" && $lastChar === "'")) {
        $decoded = json_decode($text, true);
        if (is_string($decoded)) {
            $text = $decoded;
        } else {
            $text = substr($text, 1, -1);
        }
    }
    $text = preg_replace('#<script\b[^>]*>.*?</script>#is', ' ', $text);
    $text = preg_replace('#<style\b[^>]*>.*?</style>#is', ' ', (string) $text);
    $text = strip_tags((string) $text);
    $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $text = preg_replace('/\s+/u', ' ', trim($text));
    $text = trim((string) $text, "\"' \t\n\r\0\x0B");
    if (mb_strlen($text, 'UTF-8') > $maxLength) {
        $cut = mb_substr($text, 0, $maxLength, 'UTF-8');
        $lastSpace = mb_strrpos($cut, ' ', 0, 'UTF-8');
        if ($lastSpace !== false && $lastSpace > 80) {
            $cut = mb_substr($cut, 0, $lastSpace, 'UTF-8');
        }
        $text = rtrim($cut, ".,;: \t\n\r") . '…';
    }
    return $text;
}

function fetch_campaign($id) {
    if ($id === '') {
        return null;
    }
    $apiUrl = 'https://api.blimp.help/api/v1/auth/view-campaign-history';
    $payload = json_encode(['slug' => $id]);
    $raw = false;

    if (function_exists('curl_init')) {
        $ch = curl_init($apiUrl);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Accept: application/json',
            ],
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_TIMEOUT => 3,
        ]);
        $result = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($result !== false && $status >= 200 && $status < 300) {
            $raw = $result;
        }
    } elseif (ini_get('allow_url_fopen')) {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\r\nAccept: application/json\r\n",
                'content' => $payload,
                'timeout' => 3,
            ],
        ]);
        $raw = @file_get_contents($apiUrl, false, $ctx);
    }

    if (!is_string($raw) || $raw === '') {
        return null;
    }

    $json = json_decode($raw, true);
    if (!is_array($json) || (int) ($json['code'] ?? 0) !== 200) {
        return null;
    }

    $campaign = $json['data'] ?? null;
    if (is_array($campaign) && isset($campaign['data']) && is_array($campaign['data'])) {
        $campaign = $campaign['data'];
    }
    if (!is_array($campaign)) {
        return null;
    }

    $campId = (string) ($campaign['id'] ?? '');
    $campSlug = (string) ($campaign['slug'] ?? '');
    if ($campId !== $id && $campSlug !== $id) {
        return null;
    }

    return $campaign;
}

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
$host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? ($_SERVER['HTTP_HOST'] ?? 'blimp.help');
$origin = ($isHttps ? 'https' : 'http') . '://' . $host;

$fallbackTitle = 'Fundraising for causes that matter | BLIMP';
$title = $fallbackTitle;
$ogTitle = $fallbackTitle;
$description = 'Discover and support meaningful fundraising campaigns with BLIMP.';
$slugOrId = $id;
$image = '';

$campaign = fetch_campaign($id);
if ($campaign !== null) {
    $resolvedTitle = plain_text_excerpt($campaign['campaign_name'] ?? ($campaign['title'] ?? ''), 120);
    if ($resolvedTitle !== '') {
        $title = $resolvedTitle;
    }
    $organiser = '';
    if (isset($campaign['campaigns']['fullname'])) {
        $organiser = plain_text_excerpt($campaign['campaigns']['fullname'], 80);
    }
    $ogTitle = $organiser !== ''
        ? ('Donate to ' . $title . ', organized by ' . $organiser)
        : ('Donate to ' . $title);
    $resolvedDesc = plain_text_excerpt(
        $campaign['description'] ?? ($campaign['campaign_details'] ?? ($campaign['rasing_funds_decription'] ?? '')),
        280
    );
    $description = $resolvedDesc !== '' ? $resolvedDesc : ('Read the story and support ' . $title . ' on BLIMP.');
    $slugOrId = (string) ($campaign['slug'] ?: ($campaign['id'] ?: $id));
    $image = 'https://api.blimp.help/api/v1/auth/campaign-og-image/' . rawurlencode($slugOrId) . '.png';
}

$campaignUrl = $origin . '/campaign/' . rawurlencode($slugOrId);
$titleSafe = htmlspecialchars($title, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$ogTitleSafe = htmlspecialchars($ogTitle, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$descSafe = htmlspecialchars($description, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$urlSafe = htmlspecialchars($campaignUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$imageSafe = htmlspecialchars($image, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

$metaLines = [
    '<title>' . $titleSafe . ' | BLIMP</title>',
    '<meta name="description" content="' . $descSafe . '" />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="BLIMP" />',
    '<meta property="og:title" content="' . $ogTitleSafe . '" />',
    '<meta property="og:description" content="' . $descSafe . '" />',
    '<meta property="og:url" content="' . $urlSafe . '" />',
    '<meta name="twitter:card" content="' . ($imageSafe !== '' ? 'summary_large_image' : 'summary') . '" />',
    '<meta name="twitter:title" content="' . $ogTitleSafe . '" />',
    '<meta name="twitter:description" content="' . $descSafe . '" />',
    '<link rel="canonical" href="' . $urlSafe . '" />',
];

if ($imageSafe !== '') {
    $metaLines[] = '<meta property="og:image" content="' . $imageSafe . '" />';
    $metaLines[] = '<meta property="og:image:type" content="image/png" />';
    $metaLines[] = '<meta property="og:image:width" content="1200" />';
    $metaLines[] = '<meta property="og:image:height" content="630" />';
    $metaLines[] = '<meta property="og:image:alt" content="' . $titleSafe . '" />';
    $metaLines[] = '<meta name="twitter:image" content="' . $imageSafe . '" />';
}

$html = preg_replace('#<title>.*?</title>#is', '', $html);
$html = preg_replace('#<meta\b(?=[^>]*(?:property|name)\s*=\s*["\'](?:og:[^"\']+|twitter:[^"\']+|description)["\'])[^>]*>#i', '', $html);
$html = preg_replace('#<link\b(?=[^>]*rel\s*=\s*["\']canonical["\'])[^>]*>#i', '', $html);
$metaBlock = "\n    " . implode("\n    ", $metaLines);
if (stripos($html, '<meta charset="UTF-8" />') !== false) {
    $html = str_ireplace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />' . $metaBlock, $html);
} else {
    $html = preg_replace('#<head\b[^>]*>#i', '$0' . $metaBlock, $html, 1);
}

header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
header('X-Robots-Tag: index, follow');
echo $html;
