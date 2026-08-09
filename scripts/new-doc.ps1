param(
  [Parameter(Mandatory = $true)]
  [string]$Title
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$docsRoot = Join-Path $projectRoot "docs"
$iterationDirName = -join ([char[]](0x8fed, 0x4ee3, 0x8bb0, 0x5f55))
$docsDir = Join-Path $docsRoot $iterationDirName
$dateLabel = -join ([char[]](0x65e5, 0x671f, 0xff1a))
$goalTitle = -join ([char[]](0x76ee, 0x6807))
$backgroundTitle = -join ([char[]](0x80cc, 0x666f))
$contentTitle = -join ([char[]](0x5185, 0x5bb9))
$changeLogTitle = -join ([char[]](0x53d8, 0x66f4, 0x8bb0, 0x5f55))
$todoText = -join ([char[]](0x5f85, 0x586b, 0x5199, 0x3002))
$createdText = -join ([char[]](0x521b, 0x5efa, 0x6587, 0x6863, 0x3002))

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

${dateLabel}$date

## $goalTitle

$todoText

## $backgroundTitle

$todoText

## $contentTitle

$todoText

## $changeLogTitle

- ${date}：$createdText

"@

Set-Content -LiteralPath $filePath -Value $content -Encoding UTF8
Write-Output $filePath
