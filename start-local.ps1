$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Vantage Python Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000", "--reload" -WorkingDirectory (Join-Path $root "backend")

Write-Host "Starting Vantage Next.js Frontend on http://localhost:3000 ..." -ForegroundColor Green
Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $root "frontend")

Write-Host "Both servers launched. Open http://localhost:3000 in your browser." -ForegroundColor Yellow
