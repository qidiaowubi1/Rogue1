#!/usr/bin/env python3
"""
零依赖一键部署到 Vercel（使用 Vercel 官方 REST API v13）。
用法：
  VERCEL_TOKEN=你的Token python3 scripts/deploy_vercel.py
可选环境变量：
  VERCEL_PROJECT=neon-spire-overclock   # 自定义项目名
  VERCEL_TEAM_ID=team_xxx               # 如部署到 Team 空间
Dry-run 检查打包清单：
  python3 scripts/deploy_vercel.py --dry-run
"""

import base64
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
INCLUDE_PATHS = [
    "index.html",
    "vercel.json",
    "styles",
    "src",
    "assets",
]


def collect_files():
    files = []
    for entry in INCLUDE_PATHS:
        target = ROOT / entry
        if target.is_file():
            files.append(target)
        elif target.is_dir():
            for p in sorted(target.rglob("*")):
                if p.is_file() and not p.name.startswith("."):
                    files.append(p)
    payload_files = []
    for p in files:
        rel = p.relative_to(ROOT).as_posix()
        raw = p.read_bytes()
        payload_files.append(
            {
                "file": rel,
                "data": base64.b64encode(raw).decode("ascii"),
                "encoding": "base64",
            }
        )
    return payload_files


def main():
    dry_run = "--dry-run" in sys.argv
    files = collect_files()
    project_name = os.environ.get("VERCEL_PROJECT", "neon-spire-overclock")

    if dry_run:
        print(f"[DRY-RUN] Project: {project_name}")
        print(f"[DRY-RUN] Files to upload ({len(files)}):")
        for f in files:
            print(f"  - {f['file']} ({len(f['data'])} b64 chars)")
        return

    token = os.environ.get("VERCEL_TOKEN", "").strip()
    if not token:
        print("错误：未设置 VERCEL_TOKEN 环境变量。", file=sys.stderr)
        print("请先在 https://vercel.com/account/tokens 创建 Token，然后运行：", file=sys.stderr)
        print("  VERCEL_TOKEN=你的Token python3 scripts/deploy_vercel.py", file=sys.stderr)
        sys.exit(1)

    team_id = os.environ.get("VERCEL_TEAM_ID", "").strip()
    query = f"?teamId={urllib.parse.quote(team_id)}" if team_id else ""
    url = f"https://api.vercel.com/v13/deployments{query}"

    payload = {
        "name": project_name,
        "target": "production",
        "files": files,
        "projectSettings": {
            "framework": None,
            "buildCommand": None,
            "outputDirectory": ".",
        },
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    print(f"正在上传 {len(files)} 个静态文件到 Vercel（项目：{project_name}）...")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        print(f"部署失败 (HTTP {e.code}): {err_body}", file=sys.stderr)
        sys.exit(1)

    deploy_url = data.get("url")
    inspector_url = data.get("inspectorUrl")
    aliases = data.get("alias") or []
    print("\n部署请求已提交成功！")
    if aliases:
        print(f"正式访问地址：https://{aliases[0]}")
    if deploy_url:
        print(f"本次部署地址：https://{deploy_url}")
    if inspector_url:
        print(f"Vercel 控制台：{inspector_url}")


if __name__ == "__main__":
    main()
