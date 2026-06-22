param(
  [Parameter(Mandatory = $true)]
  [string]$Title
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$docsRoot = Join-Path $projectRoot "docs"
$docsDir = Join-Path $docsRoot "迭代记录"

if (-not (Test-Path -LiteralPath $docsDir)) {
  New-Item -ItemType Directory -Path $docsDir | Out-Null
}

$maxNumber = -1
Get-ChildItem -LiteralPath $docsDir -Filter "*.md" | ForEach-Object {
  if ($_.Name -match "^(\d{3})-") {
    $number = [int]$Matches[1]
    if ($number -gt $maxNumber) {
      $maxNumber = $number
    }
  }
}

$nextNumber = $maxNumber + 1
$safeTitle = $Title.Trim() -replace '[\\/:*?"<>|]', '-'
$fileName = "{0:D3}-{1}.md" -f $nextNumber, $safeTitle
$filePath = Join-Path $docsDir $fileName
$date = Get-Date -Format "yyyy-MM-dd"

if (Test-Path -LiteralPath $filePath) {
  throw "Document already exists: $filePath"
}

$content = @"
# $("{0:D3}" -f $nextNumber) $Title

日期：$date

## 目标

待填写。

## 背景

待填写。

## 内容

待填写。

## 变更记录

- $date：创建文档。

"@

Set-Content -LiteralPath $filePath -Value $content -Encoding UTF8
Write-Output $filePath
