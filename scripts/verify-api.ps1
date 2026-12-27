param(
  [string]$BaseUrl = "http://localhost:3001"
)

$ErrorActionPreference = "Stop"
$script:Passed = 0
$script:Failed = 0
$script:Failures = New-Object System.Collections.Generic.List[string]

$repoRoot = Split-Path -Parent $PSScriptRoot
$apiDir = Join-Path $repoRoot "apps/api"
$envPath = Join-Path $apiDir ".env"
if (-not (Test-Path $envPath)) {
  throw "Missing apps/api/.env"
}

$envLines = Get-Content $envPath
$adminUser = (($envLines | Where-Object { $_ -match '^INITIAL_ADMIN_USERNAME=' }) -replace '^INITIAL_ADMIN_USERNAME=', '').Trim('"')
$adminPass = (($envLines | Where-Object { $_ -match '^INITIAL_ADMIN_PASSWORD=' }) -replace '^INITIAL_ADMIN_PASSWORD=', '').Trim('"')
$portalMaxLine = ($envLines | Where-Object { $_ -match '^PORTAL_RATE_LIMIT_MAX=' })
$portalRateLimitMax = if ($portalMaxLine) { [int](($portalMaxLine -replace '^PORTAL_RATE_LIMIT_MAX=', '').Trim('"')) } else { 10 }

$tmpDir = Join-Path $repoRoot ".tmp-verify-api"
New-Item -Path $tmpDir -ItemType Directory -Force | Out-Null

function Invoke-CurlJson {
  param(
    [string]$Method,
    [string]$Path,
    [string]$Token = "",
    [string]$JsonBody = ""
  )

  $argsList = @("-sS", "-w", "`nHTTP_STATUS:%{http_code}", "-X", $Method)
  if ($Token) {
    $argsList += @("-H", "Authorization: Bearer $Token")
  }
  if ($JsonBody -ne "") {
    $payloadFile = Join-Path $tmpDir ("payload_" + [guid]::NewGuid().ToString("N") + ".json")
    [System.IO.File]::WriteAllText($payloadFile, $JsonBody, [System.Text.UTF8Encoding]::new($false))
    $argsList += @("-H", "Content-Type: application/json", "--data-binary", "@$payloadFile")
  }
  $argsList += "$BaseUrl$Path"

  $raw = (& curl.exe @argsList) -join "`n"
  $marker = "`nHTTP_STATUS:"
  $idx = $raw.LastIndexOf($marker)
  if ($idx -lt 0) {
    return @{ Status = 0; Body = $raw; Json = $null }
  }
  $body = $raw.Substring(0, $idx).Trim()
  $status = [int]($raw.Substring($idx + $marker.Length).Trim())
  $json = $null
  if ($body) {
    try { $json = $body | ConvertFrom-Json } catch {}
  }
  return @{ Status = $status; Body = $body; Json = $json }
}

function Assert-Check {
  param(
    [string]$Name,
    [bool]$Condition,
    [string]$Detail = ""
  )
  if ($Condition) {
    $script:Passed++
    Write-Output ("[PASS] " + $Name)
  } else {
    $script:Failed++
    $msg = "[FAIL] $Name" + $(if ($Detail) { " -> $Detail" } else { "" })
    $script:Failures.Add($msg)
    Write-Output $msg
  }
}

$runTag = "RV" + [guid]::NewGuid().ToString("N").Substring(0, 6).ToUpper()
$colUsername = ("verify_" + $runTag).ToLower()
$colPass = "VerifyCollector123!"
$studentCode1 = "2026-$runTag-001"
$studentCode2 = "2026-$runTag-002"
$studentEmail1 = "$runTag.one@wmsu.edu.ph".ToLower()
$studentEmail2 = "$runTag.two@wmsu.edu.ph".ToLower()
$feeName1 = "$runTag CCS Fee"
$feeName2 = "$runTag Gender Fee"

try {
  # 1. Health & 404
  $r = Invoke-CurlJson -Method "GET" -Path "/api/health"
  Assert-Check "GET /api/health -> 200 connected" ($r.Status -eq 200 -and $r.Json.ok -eq $true -and $r.Json.db -eq "connected") $r.Body

  $r = Invoke-CurlJson -Method "GET" -Path "/api/nonexistent"
  Assert-Check "GET /api/nonexistent -> 404 NOT_FOUND" ($r.Status -eq 404 -and $r.Json.error.code -eq "NOT_FOUND") $r.Body

  # 2. Auth
  $r = Invoke-CurlJson -Method "POST" -Path "/api/auth/login" -JsonBody '{"username":"","password":""}'
  Assert-Check "POST /api/auth/login empty -> 400 VALIDATION_ERROR" ($r.Status -eq 400 -and $r.Json.error.code -eq "VALIDATION_ERROR") $r.Body

  $badUser = Invoke-CurlJson -Method "POST" -Path "/api/auth/login" -JsonBody '{"username":"no_such_user_999","password":"bad"}'
  $badPass = Invoke-CurlJson -Method "POST" -Path "/api/auth/login" -JsonBody (@{ username = $adminUser; password = "wrong-password" } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/auth/login generic 401 parity" ($badUser.Status -eq 401 -and $badPass.Status -eq 401 -and $badUser.Body -eq $badPass.Body) "$($badUser.Body) vs $($badPass.Body)"

  $adminLogin = Invoke-CurlJson -Method "POST" -Path "/api/auth/login" -JsonBody (@{ username = $adminUser; password = $adminPass } | ConvertTo-Json -Compress)
  $adminToken = $adminLogin.Json.token
  Assert-Check "POST /api/auth/login admin -> 200 no password_hash" ($adminLogin.Status -eq 200 -and $adminToken -and -not ($adminLogin.Body -match 'passwordHash|password_hash')) $adminLogin.Body

  $r = Invoke-CurlJson -Method "GET" -Path "/api/auth/me"
  Assert-Check "GET /api/auth/me unauth -> 401" ($r.Status -eq 401) $r.Body

  $r = Invoke-CurlJson -Method "GET" -Path "/api/auth/me" -Token $adminToken
  Assert-Check "GET /api/auth/me admin -> 200" ($r.Status -eq 200 -and $r.Json.officer.role -eq "FINANCE_ADMIN") $r.Body

  # 3. Officers
  $r = Invoke-CurlJson -Method "GET" -Path "/api/officers"
  Assert-Check "GET /api/officers unauth -> 401" ($r.Status -eq 401) $r.Body

  $colCreate = Invoke-CurlJson -Method "POST" -Path "/api/officers" -Token $adminToken -JsonBody (@{ username = $colUsername; fullName = "Regression Collector"; password = $colPass; role = "COUNCIL_COLLECTOR" } | ConvertTo-Json -Compress)
  $colId = $colCreate.Json.officer.id
  Assert-Check "POST /api/officers create collector -> 201" ($colCreate.Status -eq 201 -and $colId -and -not ($colCreate.Body -match 'passwordHash|password_hash')) $colCreate.Body

  $colLogin = Invoke-CurlJson -Method "POST" -Path "/api/auth/login" -JsonBody (@{ username = $colUsername; password = $colPass } | ConvertTo-Json -Compress)
  $colToken = $colLogin.Json.token
  Assert-Check "POST /api/auth/login collector -> 200" ($colLogin.Status -eq 200 -and $colToken) $colLogin.Body

  $r = Invoke-CurlJson -Method "GET" -Path "/api/officers" -Token $colToken
  Assert-Check "GET /api/officers collector -> 403" ($r.Status -eq 403) $r.Body

  $r = Invoke-CurlJson -Method "PATCH" -Path "/api/officers/$colId" -Token $adminToken -JsonBody '{}'
  Assert-Check "PATCH /api/officers empty {} -> 400" ($r.Status -eq 400) $r.Body

  # 4. Fees
  $r = Invoke-CurlJson -Method "POST" -Path "/api/fees" -Token $colToken -JsonBody (@{ name = $feeName1; academicPeriod = "AY 2026-2027 1st Sem"; amountCentavos = 15000 } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/fees collector -> 403" ($r.Status -eq 403) $r.Body

  $f1 = Invoke-CurlJson -Method "POST" -Path "/api/fees" -Token $adminToken -JsonBody (@{ name = $feeName1; academicPeriod = "AY 2026-2027 1st Sem"; amountCentavos = 15000 } | ConvertTo-Json -Compress)
  $f2 = Invoke-CurlJson -Method "POST" -Path "/api/fees" -Token $adminToken -JsonBody (@{ name = $feeName2; academicPeriod = "AY 2026-2027 1st Sem"; amountCentavos = 10000 } | ConvertTo-Json -Compress)
  $fee1Id = $f1.Json.fee.id
  $fee2Id = $f2.Json.fee.id
  Assert-Check "POST /api/fees admin -> 201" ($f1.Status -eq 201 -and $f2.Status -eq 201) "$($f1.Body) $($f2.Body)"

  $r = Invoke-CurlJson -Method "GET" -Path "/api/fees" -Token $colToken
  Assert-Check "GET /api/fees collector -> 200" ($r.Status -eq 200) $r.Body

  # 5. Students + Import
  $csv = "full_name,student_id,school_email`r`n`"Reg, One`",$studentCode1,$studentEmail1`r`nBad Row,$studentCode1-BAD,invalid`r`n"
  $imp = Invoke-CurlJson -Method "POST" -Path "/api/students/import" -Token $adminToken -JsonBody (@{ csvText = $csv; duplicatePolicy = "skip" } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/students/import mixed CSV -> 200" ($imp.Status -eq 200 -and $imp.Json.summary.inserted -eq 1 -and $imp.Json.summary.failed -eq 1) $imp.Body

  $s2 = Invoke-CurlJson -Method "POST" -Path "/api/students" -Token $adminToken -JsonBody (@{ studentId = $studentCode2; fullName = "Reg Two"; schoolEmail = $studentEmail2 } | ConvertTo-Json -Compress)
  $s2Id = $s2.Json.student.id
  Assert-Check "POST /api/students admin -> 201" ($s2.Status -eq 201 -and $s2Id) $s2.Body

  $search = Invoke-CurlJson -Method "GET" -Path "/api/students?q=$studentCode1" -Token $colToken
  $s1Id = $search.Json.students[0].id
  Assert-Check "GET /api/students search -> 200 with fees[]" ($search.Status -eq 200 -and $s1Id -and $search.Json.students[0].fees.Count -ge 2) $search.Body

  $wild = Invoke-CurlJson -Method "GET" -Path "/api/students?q=%25_" -Token $colToken
  Assert-Check "GET /api/students wildcard escape -> 0 matches" ($wild.Status -eq 200 -and $wild.Json.total -eq 0) $wild.Body

  # 6. Payments & Void
  $pay1 = Invoke-CurlJson -Method "POST" -Path "/api/payments" -Token $colToken -JsonBody (@{ studentId = $s1Id; feeCategoryIds = @($fee1Id, $fee2Id) } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/payments multi-fee -> 201 total 25000" ($pay1.Status -eq 201 -and $pay1.Json.totalCentavos -eq 25000) $pay1.Body
  $fee1PayId = ($pay1.Json.payments | Where-Object { $_.feeCategoryId -eq $fee1Id }).id
  $fee2PayId = ($pay1.Json.payments | Where-Object { $_.feeCategoryId -eq $fee2Id }).id

  $dupPay = Invoke-CurlJson -Method "POST" -Path "/api/payments" -Token $colToken -JsonBody (@{ studentId = $s1Id; feeCategoryIds = @($fee1Id) } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/payments duplicate -> 409 DUPLICATE_PAYMENT" ($dupPay.Status -eq 409 -and $dupPay.Json.error.code -eq "DUPLICATE_PAYMENT") $dupPay.Body

  $r = Invoke-CurlJson -Method "POST" -Path "/api/payments/$fee1PayId/void" -Token $colToken -JsonBody '{"reason":"Not allowed for collector"}'
  Assert-Check "POST /api/payments/:id/void collector -> 403" ($r.Status -eq 403) $r.Body

  $voidReason = "Regression secret void reason $runTag"
  $voidOk = Invoke-CurlJson -Method "POST" -Path "/api/payments/$fee1PayId/void" -Token $adminToken -JsonBody (@{ reason = $voidReason } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/payments/:id/void admin -> 200 VOIDED" ($voidOk.Status -eq 200 -and $voidOk.Json.payment.status -eq "VOIDED") $voidOk.Body

  # Deactivate fee2 so portal & slips prove retaining already-PAID inactive fees
  $null = Invoke-CurlJson -Method "PATCH" -Path "/api/fees/$fee2Id" -Token $adminToken -JsonBody '{"isActive":false}'

  # 7. Audit Summary & Logs
  $r = Invoke-CurlJson -Method "GET" -Path "/api/audit/summary?from=2026-08-20&to=2026-08-10" -Token $colToken
  Assert-Check "GET /api/audit/summary from>to -> 400" ($r.Status -eq 400) $r.Body

  $auditSum = Invoke-CurlJson -Method "GET" -Path "/api/audit/summary?officerId=$colId" -Token $colToken
  Assert-Check "GET /api/audit/summary reconciles 10000 collected / 15000 voided" ($auditSum.Status -eq 200 -and $auditSum.Json.totals.collectedCentavos -eq 10000 -and $auditSum.Json.totals.voidedCentavos -eq 15000) $auditSum.Body

  $r = Invoke-CurlJson -Method "GET" -Path "/api/audit/logs?eventType=INVALID" -Token $colToken
  Assert-Check "GET /api/audit/logs invalid enum -> 400" ($r.Status -eq 400) $r.Body

  # 8. Slips
  $stSlip = Invoke-CurlJson -Method "GET" -Path "/api/slips/student/$s1Id" -Token $colToken
  Assert-Check "GET /api/slips/student/:id -> 200 retains inactive paid (10000)" ($stSlip.Status -eq 200 -and $stSlip.Json.slip.totalCentavos -eq 10000 -and $stSlip.Json.slip.items.Count -eq 1) $stSlip.Body

  $emptySlip = Invoke-CurlJson -Method "GET" -Path "/api/slips/student/$s2Id" -Token $colToken
  Assert-Check "GET /api/slips/student unpaid -> 200 empty items[]" ($emptySlip.Status -eq 200 -and $emptySlip.Json.slip.items.Count -eq 0 -and $emptySlip.Json.slip.totalCentavos -eq 0) $emptySlip.Body

  $r = Invoke-CurlJson -Method "GET" -Path "/api/slips/audit-summary" -Token $colToken
  Assert-Check "GET /api/slips/audit-summary collector -> 403" ($r.Status -eq 403) $r.Body

  $audSlip = Invoke-CurlJson -Method "GET" -Path "/api/slips/audit-summary?officerId=$colId" -Token $adminToken
  Assert-Check "GET /api/slips/audit-summary matches audit summary (10000)" ($audSlip.Status -eq 200 -and $audSlip.Json.slip.totals.collectedCentavos -eq 10000 -and $audSlip.Json.slip.signatories.Count -eq 3) $audSlip.Body

  # 9. Portal Lookup (normalization, isolation, zero UUID/VOIDED/void_reason, generic 401, 429)
  $portalBadEmail = Invoke-CurlJson -Method "POST" -Path "/api/portal/lookup" -JsonBody (@{ studentId = $studentCode1; schoolEmail = "not-an-email" } | ConvertTo-Json -Compress)
  Assert-Check "POST /api/portal/lookup malformed email -> 400" ($portalBadEmail.Status -eq 400 -and $portalBadEmail.Json.error.code -eq "VALIDATION_ERROR") $portalBadEmail.Body

  $portalOk = Invoke-CurlJson -Method "POST" -Path "/api/portal/lookup" -JsonBody (@{ studentId = " $($studentCode1.ToLower()) "; schoolEmail = " $($studentEmail1.ToUpper()) " } | ConvertTo-Json -Compress)
  $leaksInternalId = $portalOk.Body.Contains($s1Id)
  $leaksVoidReason = $portalOk.Body.Contains($voidReason) -or ($portalOk.Body -match 'voidReason|void_reason|VOIDED')
  $hasInactivePaid = @($portalOk.Json.fees | Where-Object { $_.feeCategoryId -eq $fee2Id -and $_.status -eq "PAID" }).Count -eq 1
  $otherStudentLeaked = $portalOk.Body.Contains($studentCode2)
  Assert-Check "POST /api/portal/lookup normalized -> 200 isolated & retains paid inactive" ($portalOk.Status -eq 200 -and $portalOk.Json.totalPaidCentavos -eq 10000 -and $hasInactivePaid -and -not $leaksInternalId -and -not $leaksVoidReason -and -not $otherStudentLeaked) $portalOk.Body

  $wrongEmail = Invoke-CurlJson -Method "POST" -Path "/api/portal/lookup" -JsonBody (@{ studentId = $studentCode1; schoolEmail = "wrong@wmsu.edu.ph" } | ConvertTo-Json -Compress)
  $unknownId = Invoke-CurlJson -Method "POST" -Path "/api/portal/lookup" -JsonBody '{"studentId":"UNKNOWN-9999","schoolEmail":"wrong@wmsu.edu.ph"}'
  Assert-Check "POST /api/portal/lookup non-enumerating 401 parity" ($wrongEmail.Status -eq 401 -and $wrongEmail.Json.error.code -eq "STUDENT_LOOKUP_FAILED" -and $wrongEmail.Body -eq $unknownId.Body) "$($wrongEmail.Body) vs $($unknownId.Body)"

  # Trigger 429 RATE_LIMITED (already had 2 failed lookups above)
  $hit429 = $false
  for ($i = 0; $i -lt ($portalRateLimitMax + 2); $i++) {
    $attempt = Invoke-CurlJson -Method "POST" -Path "/api/portal/lookup" -JsonBody '{"studentId":"UNKNOWN-9999","schoolEmail":"wrong@wmsu.edu.ph"}'
    if ($attempt.Status -eq 429 -and $attempt.Json.error.code -eq "RATE_LIMITED") {
      $hit429 = $true
      break
    }
  }
  Assert-Check "POST /api/portal/lookup rate limit -> 429 RATE_LIMITED" $hit429 "Did not hit 429 within $($portalRateLimitMax + 2) failed attempts"

  # 10. Logout & Deactivation revocation
  $null = Invoke-CurlJson -Method "POST" -Path "/api/auth/logout" -Token $colToken
  $r = Invoke-CurlJson -Method "GET" -Path "/api/auth/me" -Token $colToken
  Assert-Check "POST /api/auth/logout revokes session -> /me 401" ($r.Status -eq 401) $r.Body

  $null = Invoke-CurlJson -Method "POST" -Path "/api/auth/logout" -Token $adminToken
} finally {
  # Cleanup all ephemeral regression test data
  $cleanScript = @"
import 'dotenv/config';
import { and, eq, inArray, like } from 'drizzle-orm';
import { db, pool } from './src/db/client.js';
import { auditLogs, feeCategories, officers, payments, students } from './src/db/schema.js';

const testStudents = await db.select({ id: students.id }).from(students).where(like(students.studentId, '2026-$runTag-%'));
if (testStudents.length > 0) {
  const sids = testStudents.map(s => s.id);
  const pays = await db.select({ id: payments.id }).from(payments).where(inArray(payments.studentId, sids));
  if (pays.length > 0) {
    const pids = pays.map(p => p.id);
    await db.delete(auditLogs).where(and(eq(auditLogs.entityType, 'payment'), inArray(auditLogs.entityId, pids)));
    await db.delete(payments).where(inArray(payments.id, pids));
  }
  await db.delete(auditLogs).where(and(eq(auditLogs.entityType, 'student'), inArray(auditLogs.entityId, sids)));
  await db.delete(students).where(inArray(students.id, sids));
}
await db.delete(auditLogs).where(eq(auditLogs.eventType, 'ROSTER_IMPORTED'));
const fees = await db.select({ id: feeCategories.id }).from(feeCategories).where(like(feeCategories.name, '$runTag %'));
if (fees.length > 0) {
  const fids = fees.map(f => f.id);
  await db.delete(auditLogs).where(and(eq(auditLogs.entityType, 'fee_category'), inArray(auditLogs.entityId, fids)));
  await db.delete(feeCategories).where(inArray(feeCategories.id, fids));
}
const [col] = await db.select({ id: officers.id }).from(officers).where(eq(officers.username, '$colUsername'));
if (col) {
  await db.delete(auditLogs).where(and(eq(auditLogs.entityType, 'officer'), eq(auditLogs.entityId, col.id)));
  await db.delete(officers).where(eq(officers.id, col.id));
}
await pool.end();
"@
  Push-Location $apiDir
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try { $cleanScript | & npx.cmd tsx - *> $null } finally { $ErrorActionPreference = $prevPref; Pop-Location }

  if (Test-Path $tmpDir) {
    Remove-Item -Path $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Write-Output ""
Write-Output ("SUMMARY: " + $script:Passed + " passed, " + $script:Failed + " failed")
if ($script:Failed -gt 0) {
  foreach ($f in $script:Failures) { Write-Output $f }
  exit 1
}
exit 0
