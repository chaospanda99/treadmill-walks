# Serves this folder to your own browser at http://localhost:8377/ and to nobody else.
# YouTube refuses to play in a page opened straight from a folder, which is the only reason this exists.
param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$url = 'http://localhost:8377/'
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.bin' = 'application/octet-stream' }
$server = New-Object Net.HttpListener
$server.Prefixes.Add($url)
try { $server.Start() } catch {
  # Most likely it is already running, so just bring the page up again.
  if (-not $NoBrowser) { Start-Process $url }
  exit
}
if (-not $NoBrowser) { Start-Process $url }
Write-Host 'Treadmill Walks is running. This window closes itself about 10 minutes after you close the page.'
$idle = 0
$next = $server.GetContextAsync()
while ($idle -lt 120) {
  if (-not $next.Wait(5000)) { $idle++; continue }
  $idle = 0
  $c = $next.Result
  $next = $server.GetContextAsync()
  try {
    $name = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($name -eq '') { $name = 'index.html' }
    $c.Response.Headers['Cache-Control'] = 'no-cache'
    $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $name))
    $ext = [IO.Path]::GetExtension($file).ToLower()
    if ($name -eq 'ping') { $c.Response.StatusCode = 204 }
    elseif ($file.StartsWith($root + [IO.Path]::DirectorySeparatorChar) -and $types.ContainsKey($ext) -and [IO.File]::Exists($file)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $c.Response.ContentType = $types[$ext]
      $c.Response.ContentLength64 = $bytes.Length
      if ($c.Request.HttpMethod -ne 'HEAD') { $c.Response.OutputStream.Write($bytes, 0, $bytes.Length) }
    }
    else { $c.Response.StatusCode = 404 }
  } catch { } finally { try { $c.Response.Close() } catch { } }
}
$server.Stop()
