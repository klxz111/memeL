# Start the local Dolt SQL server with its built-in MCP endpoint.
# Data lives in ./memdb (gitignored). MCP endpoint is loopback-only and unauthenticated.
param(
  [int]$SqlPort = 3306,
  [int]$McpPort = 7007
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
$datadir = Join-Path $repo 'memdb'

# One-time init: create the repository and a memories table if not present.
if (-not (Test-Path -LiteralPath (Join-Path $datadir '.dolt'))) {
  New-Item -ItemType Directory -Path $datadir -Force | Out-Null
  Push-Location $datadir
  try {
    # 坑：无全局 user.name/user.email 时 dolt init 直接失败，后面建表报 "no database selected"（2026-12-07）
    # why：dolt init 要求提交身份，新环境没配就 exit 1；--name/--email 显式给就不依赖全局配置
    # how：init 一律显式带身份参数
    # → 再次出现则升级为 lint 规则
    dolt init --name 'DSH memeL' --email 'memel@dsh.local'
    dolt sql -q "create table memories (id int primary key auto_increment, content varchar(2000) not null, tags varchar(500), created_at datetime default current_timestamp)"
    dolt add memories
    dolt commit -m 'init memories schema'
  } finally { Pop-Location }
}

$log = Join-Path $repo 'dolt-sql.log'
$err = Join-Path $repo 'dolt-sql.err'
Write-Output "Starting Dolt: SQL :$SqlPort, MCP :$McpPort, data=$datadir"
$proc = Start-Process -FilePath (Get-Command dolt).Source `
  -ArgumentList @('sql-server','--host','127.0.0.1','--port',"$SqlPort",'--mcp-port',"$McpPort",'--mcp-host','127.0.0.1','--mcp-user','root') `
  -WorkingDirectory $datadir -RedirectStandardOutput $log -RedirectStandardError $err -PassThru -WindowStyle Hidden
Write-Output "Dolt sql-server PID=$($proc.Id)"
Start-Sleep -Seconds 3
if (Get-NetTCPConnection -LocalPort $McpPort -State Listen -ErrorAction SilentlyContinue) {
  Write-Output "MCP ready at http://127.0.0.1:$McpPort/mcp"
} else {
  Write-Output "MCP NOT listening — check $err"
}
